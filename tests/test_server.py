"""Integration tests for Neon Drift's standard-library HTTP server."""
import json
import os
import sqlite3
import tempfile
import threading
import time
import unittest
from http.server import ThreadingHTTPServer
from pathlib import Path
from urllib.error import HTTPError
from urllib.request import Request, urlopen

import sys
sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import server


class GameServerTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.directory = tempfile.TemporaryDirectory()
        server.DB_PATH = Path(cls.directory.name) / "test-scores.sqlite3"
        with server.SCORE_LOCK:
            server.RECENT_SUBMISSIONS.clear()
        with server.connect_db():
            pass
        cls.http = ThreadingHTTPServer(("127.0.0.1", 0), server.Handler)
        cls.thread = threading.Thread(target=cls.http.serve_forever, daemon=True)
        cls.thread.start()
        cls.base = f"http://127.0.0.1:{cls.http.server_port}"

    @classmethod
    def tearDownClass(cls):
        cls.http.shutdown()
        cls.http.server_close()
        cls.thread.join(timeout=5)
        cls.directory.cleanup()

    @classmethod
    def request(cls, path, method="GET", data=None, headers=None):
        content = None if data is None else json.dumps(data).encode()
        req = Request(cls.base + path, data=content, method=method, headers=headers or ({"Content-Type": "application/json"} if content else {}))
        try:
            with urlopen(req, timeout=5) as response:
                return response.status, response.headers, response.read()
        except HTTPError as response:
            return response.code, response.headers, response.read()

    def test_static_assets_and_health(self):
        for path, content_type in [("/", "text/html"), ("/game.js", "text/javascript"), ("/style.css", "text/css"), ("/favicon.svg", "image/svg+xml")]:
            code, headers, content = self.request(path)
            self.assertEqual(code, 200, path)
            self.assertTrue(headers["Content-Type"].startswith(content_type))
            self.assertGreater(len(content), 10)
            self.assertEqual(headers["X-Content-Type-Options"], "nosniff")
        self.assertEqual(json.loads(self.request("/api/health")[2])["version"], "2.0")
        self.assertEqual(self.request("/secret.env")[0], 404)
        self.assertEqual(self.request("/../server.py")[0], 404)

    def test_invalid_modes_and_payloads(self):
        self.assertEqual(self.request("/api/scores?mode=training")[0], 400)
        bad = [
            {"name": "A", "score": 1, "mode": "training", "duration": 12000},
            {"name": "A", "score": True, "mode": "endless", "duration": 12000},
            {"name": "A", "score": -100, "mode": "sprint", "duration": 12000},
            {"name": "A", "score": 3, "mode": "sprint", "duration": 99000},
            {"name": "A", "score": 4, "mode": "endless", "duration": -10},
            {"name": "A", "score": 4, "mode": "endless", "duration": False},
        ]
        for value in bad:
            self.assertEqual(self.request("/api/scores", "POST", value)[0], 400, str(value))
        self.assertEqual(self.request("/api/scores", "POST", {"mode":"endless","score":1,"duration":10000}, {"Content-Type":"text/plain"})[0], 415)
        self.assertEqual(self.request("/api/scores", "POST", {"mode":"endless","score":1,"duration":10000}, {"Content-Type":"application/json","Origin":"https://evil.example"})[0], 403)

    def test_saved_scores_migrate_and_sort(self):
        # Valid submissions are separated to avoid anti-spam lockout.
        for score, mode in [(112, "endless"), (57, "sprint")]:
            with server.SCORE_LOCK:
                server.RECENT_SUBMISSIONS.clear()
            code, _, body = self.request("/api/scores", "POST", {
                "name": "<Pilot>&", "score": score, "mode": mode, "duration": 12000
            })
            self.assertEqual(code, 201, body.decode())
        endless = json.loads(self.request("/api/scores?mode=endless")[2])
        sprint = json.loads(self.request("/api/scores?mode=sprint")[2])
        self.assertEqual(endless[0]["score"], 112)
        self.assertEqual(sprint[0]["score"], 57)
        self.assertNotIn("<", endless[0]["name"])
        self.assertEqual(self.request("/api/scores", "POST", {
            "name":"B", "score":12,"mode":"endless","duration":12000
        })[0], 429)

    def test_legacy_score_schema(self):
        path=Path(self.directory.name) / "legacy.sqlite3"
        with sqlite3.connect(path) as db:
            db.execute("CREATE TABLE scores (id INTEGER PRIMARY KEY, name TEXT, score INTEGER, created_at TEXT)")
            db.execute("INSERT INTO scores VALUES (1, 'Legacy', 100, CURRENT_TIMESTAMP)")
        original=server.DB_PATH
        try:
            server.DB_PATH=path
            with server.connect_db() as db:
                row=db.execute("SELECT mode,duration FROM scores WHERE id=1").fetchone()
                self.assertEqual(row,("endless",0))
        finally:
            server.DB_PATH=original


if __name__ == "__main__":
    unittest.main()
