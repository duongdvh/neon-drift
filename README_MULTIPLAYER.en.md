# NEON DRIFT ONLINE · Fullstack Multiplayer 3.0

<p align="right"><a href="./README_MULTIPLAYER.md">🇻🇳 Vietnamese</a> · <a href="./README_MULTIPLAYER.en.md">🇬🇧 English</a></p>

Fullstack WebSocket multiplayer with **2–8 pilots per room**, **4 maps** (Nebula Run, Solar Inferno, Frozen Orbit, Black Void), and two modes: **Co-op Survival (120s)** and **Crystal Race (90s)**. The server is authoritative for movement, collisions, shields, scoring, lives, dash cooldowns, and match results. Players have three lives and a dash ability.

Features: invite links and six-character codes; lobby roster and ready checks; host-controlled map/mode; room chat; mobile/desktop controls; reconnecting in-progress sessions with a token; legacy solo game and SQLite scores. The lobby and multiplayer matches are **in-memory** and require a single server instance.

## Run locally

Requires Python 3.10+:

\`\`\`bash
git clone https://github.com/duongdvh/neon-drift.git
cd neon-drift
python -m pip install -r requirements.txt
python multiplayer_server.py
\`\`\`

Open **http://127.0.0.1:8000/multiplayer.html** for multiplayer and **http://127.0.0.1:8000/** for solo. To play across devices on a trusted LAN, use the host computer's private IPv4 instead of localhost (e.g. \`http://192.168.1.25:8000/multiplayer.html\`), and configure a limited Private firewall rule if needed.

## Docker

\`\`\`bash
docker compose up --build -d
\`\`\`

The \`neon-data\` Docker volume persists solo scores. Multiplayer rooms and session results are currently ephemeral.

## Internet hosting and security

Use **HTTPS/WSS** with a WebSocket-aware reverse proxy. Set \`PUBLIC_ORIGIN=https://game.example.com\` behind TLS termination and protect traffic with firewall, rate limiting and DDoS controls. Do not expose unencrypted HTTP publicly or run multiple workers/replicas; the room coordinator is per-process. Invite codes are not authentication. Never post secrets or sensitive data to room chat. Real-money/ranked competition requires further security and anti-cheat testing.

Limits: 8 players per room, 40 rooms per process, 2 KiB WebSocket message limit, and 20 Hz room simulation. Room state disappears on restart. New deployments should verify LAN firewall, router isolation and reverse-proxy WebSocket Upgrade settings.

## API and testing

- \`GET /api/health\` / \`GET /api/maps\`
- Legacy solo \`GET/POST /api/scores\`
- WebSocket \`/ws\` with create/join/ready/configure/start/input/dash/chat/leave
- \`GET /multiplayer.html\` — multiplayer UI, \`GET /\` — solo

\`\`\`bash
python -m unittest discover -s tests -p 'test_*.py' -v
node --check multiplayer.js
\`\`\`

CI tests eight real WebSocket connections and two Chromium clients at four viewport widths. This is simulated device testing, not a physical LAN hardware validation. For deployment and Windows Firewall commands, see [Vietnamese documentation](README_MULTIPLAYER.md).
