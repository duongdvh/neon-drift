"""Neon Drift Arcade Edition: local HTTP server and per-mode SQLite leaderboard.

Python 3.10+; no third-party runtime dependencies. Community scores are unverified
client claims and must not be presented as competitive/anti-cheat protected.
"""
from __future__ import annotations

import json
import os
import re
import sqlite3
import threading
import time
from collections import defaultdict, deque
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import parse_qs, urlsplit

ROOT = Path(__file__).resolve().parent
DB_PATH = Path(os.environ.get("NEON_DB_PATH", str(ROOT / "neon_drift.sqlite3")))
MODES = {"endless", "sprint"}
NAME_RE = re.compile(r"[^\w .-]", re.UNICODE)
ASSETS = {
    "/": ("index.html", "text/html; charset=utf-8"),
    "/index.html": ("index.html", "text/html; charset=utf-8"),
    "/game.js": ("game.js", "text/javascript; charset=utf-8"),
    "/style.css": ("style.css", "text/css; charset=utf-8"),
    "/favicon.svg": ("favicon.svg", "image/svg+xml"),
    "/multiplayer.html": ("multiplayer.html", "text/html; charset=utf-8"),
    "/multiplayer.css": ("multiplayer.css", "text/css; charset=utf-8"),
    "/multiplayer.js": ("multiplayer.js", "text/javascript; charset=utf-8"),
    "/farm.html": ("farm.html", "text/html; charset=utf-8"),
    "/farm.css": ("farm.css", "text/css; charset=utf-8"),
    "/farm.js": ("farm.js", "text/javascript; charset=utf-8"),
    "/farm-core.mjs": ("farm-core.mjs", "text/javascript; charset=utf-8"),
    "/hangar-core.mjs": ("hangar-core.mjs", "text/javascript; charset=utf-8"),
    "/campaign.html": ("campaign.html", "text/html; charset=utf-8"),
    "/campaign.css": ("campaign.css", "text/css; charset=utf-8"),
    "/campaign.js": ("campaign.js", "text/javascript; charset=utf-8"),
    "/shooter-core.mjs": ("shooter-core.mjs", "text/javascript; charset=utf-8"),
}
SCORE_LOCK = threading.Lock()
RECENT_SUBMISSIONS: dict[str, deque[float]] = defaultdict(deque)
MAX_BODY = 2048


def connect_db():
    DB_PATH.parent.mkdir(parents=True, exist_ok=True)
    db = sqlite3.connect(DB_PATH, timeout=10)
    db.execute("PRAGMA busy_timeout=10000")
    db.execute(
        "CREATE TABLE IF NOT EXISTS scores ("
        "id INTEGER PRIMARY KEY AUTOINCREMENT, "
        "name TEXT NOT NULL, "
        "score INTEGER NOT NULL CHECK(score BETWEEN 0 AND 2000000), "
        "mode TEXT NOT NULL DEFAULT 'endless', "
        "duration INTEGER NOT NULL DEFAULT 0, "
        "created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP)"
    )
    cols = {row[1] for row in db.execute("PRAGMA table_info(scores)")}
    if "mode" not in cols:
        db.execute("ALTER TABLE scores ADD COLUMN mode TEXT NOT NULL DEFAULT 'endless'")
    if "duration" not in cols:
        db.execute("ALTER TABLE scores ADD COLUMN duration INTEGER NOT NULL DEFAULT 0")
    db.execute("CREATE INDEX IF NOT EXISTS scores_ranking ON scores(mode, score DESC, id ASC)")
    db.commit()
    return db


class Handler(BaseHTTPRequestHandler):
    server_version = "NeonDrift/2.0"

    def send_headers(self, status, content_type, length, cache="no-store"):
        self.send_response(status)
        self.send_header("Content-Type", content_type)
        self.send_header("Content-Length", str(length))
        self.send_header("Cache-Control", cache)
        self.send_header("X-Content-Type-Options", "nosniff")
        self.send_header("X-Frame-Options", "DENY")
        self.send_header("Referrer-Policy", "no-referrer")
        self.send_header("Permissions-Policy", "camera=(), microphone=(), geolocation=()")
        self.end_headers()

    def send_json(self, status, payload):
        body = json.dumps(payload, ensure_ascii=False).encode("utf-8")
        self.send_headers(status, "application/json; charset=utf-8", len(body))
        self.wfile.write(body)

    def do_GET(self):
        parsed = urlsplit(self.path)
        path = parsed.path
        if path == "/api/health":
            self.send_json(200, {"status": "ok", "game": "neon-drift", "version": "2.0"})
            return
        if path == "/api/scores":
            mode = parse_qs(parsed.query).get("mode", ["endless"])[0]
            if mode not in MODES:
                self.send_json(400, {"error": "Invalid game mode"})
                return
            with connect_db() as db:
                records = db.execute(
                    "SELECT name, score FROM scores WHERE mode=? "
                    "ORDER BY score DESC, id ASC LIMIT 10", (mode,)
                ).fetchall()
            self.send_json(200, [{"name": n, "score": s} for n, s in records])
            return
        if path not in ASSETS:
            self.send_json(404, {"error": "Not found"})
            return
        filename, mime = ASSETS[path]
        try:
            body = (ROOT / filename).read_bytes()
        except OSError:
            self.send_json(500, {"error": "Asset unavailable"})
            return
        self.send_headers(200, mime, len(body), "public, max-age=60")
        self.wfile.write(body)

    def do_POST(self):
        if urlsplit(self.path).path != "/api/scores":
            self.send_json(404, {"error": "Not found"})
            return
        if self.headers.get("Content-Type", "").split(";")[0].strip().lower() != "application/json":
            self.send_json(415, {"error": "JSON required"})
            return
        origin = self.headers.get("Origin")
        if origin:
            host = self.headers.get("Host", "")
            if origin not in {"http://" + host, "https://" + host}:
                self.send_json(403, {"error": "Cross-origin submission refused"})
                return
        try:
            length = int(self.headers.get("Content-Length", "0"))
            if not 1 <= length <= MAX_BODY:
                raise ValueError("Invalid request size")
            data = json.loads(self.rfile.read(length))
            if not isinstance(data, dict):
                raise ValueError("JSON object required")
            raw_name = data.get("name", "Pilot")
            if not isinstance(raw_name, str):
                raise ValueError("Invalid pilot name")
            name = NAME_RE.sub("", raw_name).strip()[:16] or "Pilot"
            score, mode, duration = data.get("score"), data.get("mode"), data.get("duration")
            if mode not in MODES:
                raise ValueError("Invalid ranked mode")
            if isinstance(score, bool) or not isinstance(score, int) or not 1 <= score <= 2_000_000:
                raise ValueError("Score must be a positive integer")
            if isinstance(duration, bool) or not isinstance(duration, int) or not 0 <= duration <= 3_600_000:
                raise ValueError("Invalid duration")
            if mode == "sprint" and duration > 91_000:
                raise ValueError("Sprint duration exceeds 90 seconds")
        except (ValueError, TypeError, json.JSONDecodeError, AttributeError) as exc:
            self.send_json(400, {"error": str(exc) or "Invalid request"})
            return
        remote = self.client_address[0]
        now = time.monotonic()
        with SCORE_LOCK:
            entries = RECENT_SUBMISSIONS[remote]
            while entries and now - entries[0] > 60:
                entries.popleft()
            if len(entries) >= 6 or (entries and now - entries[-1] < 2):
                self.send_json(429, {"error": "Please wait before submitting another score"})
                return
            entries.append(now)
        try:
            with connect_db() as db:
                db.execute(
                    "INSERT INTO scores(name,score,mode,duration) VALUES (?,?,?,?)",
                    (name, score, mode, duration)
                )
                # Bound storage without disturbing the top scores per mode.
                for ranked_mode in MODES:
                    db.execute(
                        "DELETE FROM scores WHERE mode=? AND id NOT IN "
                        "(SELECT id FROM scores WHERE mode=? ORDER BY score DESC, id ASC LIMIT 500)",
                        (ranked_mode, ranked_mode)
                    )
        except sqlite3.Error:
            self.send_json(503, {"error": "Score storage temporarily unavailable"})
            return
        self.send_json(201, {"name": name, "score": score, "mode": mode})

    def log_message(self, fmt, *args):
        print(f"[{self.log_date_time_string()}] {fmt % args}")


def main():
    host = os.environ.get("HOST", "127.0.0.1")
    port = int(os.environ.get("PORT", "8000"))
    with connect_db():
        pass
    server = ThreadingHTTPServer((host, port), Handler)
    print(f"Neon Drift solo at http://{host}:{server.server_port}. For real multiplayer run: python multiplayer_server.py", flush=True)
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        print("\nShutting down Neon Drift...")
    finally:
        server.server_close()


if __name__ == "__main__":
    main()
