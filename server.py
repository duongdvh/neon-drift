"""Neon Drift HTTP server and score API."""
from __future__ import annotations
import json
import os
import re
import sqlite3
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import urlparse

ROOT = Path(__file__).resolve().parent
DB_PATH = ROOT / "neon_drift.sqlite3"
NAME_RE = re.compile(r"[^\w .-]", re.UNICODE)

def connect_db():
    db = sqlite3.connect(DB_PATH, timeout=10)
    db.execute("CREATE TABLE IF NOT EXISTS scores (id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL, score INTEGER NOT NULL CHECK(score >= 0), created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP)")
    return db

class Handler(BaseHTTPRequestHandler):
    server_version = "NeonDrift/1.0"
    def send_json(self, status, payload):
        body = json.dumps(payload, ensure_ascii=False).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        self.wfile.write(body)
    def do_GET(self):
        path = urlparse(self.path).path
        if path == "/api/scores":
            with connect_db() as db:
                data = db.execute("SELECT name, score FROM scores ORDER BY score DESC, id ASC LIMIT 10").fetchall()
            self.send_json(200, [{"name": n, "score": s} for n, s in data])
            return
        files = {"/": ("index.html", "text/html; charset=utf-8"), "/index.html": ("index.html", "text/html; charset=utf-8"), "/style.css": ("style.css", "text/css; charset=utf-8"), "/game.js": ("game.js", "text/javascript; charset=utf-8")}
        if path not in files:
            self.send_json(404, {"error": "Not found"})
            return
        filename, kind = files[path]
        body = (ROOT / filename).read_bytes()
        self.send_response(200)
        self.send_header("Content-Type", kind)
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)
    def do_POST(self):
        if urlparse(self.path).path != "/api/scores":
            self.send_json(404, {"error": "Not found"})
            return
        try:
            length = int(self.headers.get("Content-Length", "0"))
            if not 1 <= length <= 2048:
                raise ValueError("Invalid request size")
            data = json.loads(self.rfile.read(length))
            name = NAME_RE.sub("", str(data.get("name", "Pilot")).strip())[:16].strip() or "Pilot"
            score = data.get("score")
            if isinstance(score, bool) or not isinstance(score, int) or not 0 <= score <= 10_000_000:
                raise ValueError("Score must be a non-negative integer")
        except (ValueError, TypeError, json.JSONDecodeError, AttributeError) as exc:
            self.send_json(400, {"error": str(exc) or "Invalid request"})
            return
        with connect_db() as db:
            db.execute("INSERT INTO scores(name, score) VALUES (?, ?)", (name, score))
        self.send_json(201, {"name": name, "score": score})
    def log_message(self, fmt, *args):
        print(f"[{self.log_date_time_string()}] {fmt % args}")

if __name__ == "__main__":
    host, port = os.environ.get("HOST", "127.0.0.1"), int(os.environ.get("PORT", "8000"))
    with connect_db():
        pass
    print(f"Neon Drift is ready at http://{host}:{port}")
    ThreadingHTTPServer((host, port), Handler).serve_forever()

