# NEON DRIFT ONLINE · Fullstack Multiplayer 4.0

## 🚀 Arena 4.0 — Immersive Player Experience

An accessible, more communicative experience for the existing six maps, three modes and 2–8 player rooms.

| Feature | Behaviour |
|---|---|
| **Co-op objectives** | Target **6 + 2 × current number of pilots** crystals; live progress bar; each connected surviving teammate receives a server-authoritative **100-point bonus** once. |
| **Rescue beacon** | If a co-op pilot runs out of lives while teammates survive, a rescue beacon can appear; collecting it restores a teammate with one life, 2.5 seconds of immunity, and gives the rescuer 35 points. |
| **Server event feed** | Bounded authoritative events for mission completion, damage, pickups, combos, rescue and dash; deduplicated, contextual floating feedback. |
| **Opt-in audio** | Synthesized Web Audio sound effects, **off by default**, with no downloaded music files. |
| **Connection diagnostics** | Approximately 7-second WebSocket ping/pong roundtrip and current connection quality status. |
| **Spectator UX** | Eliminated pilots can keep watching and see that revival is possible. |
| **Pilot Academy** | Accessible dialog explaining controls, teamwork, weapons/powerups and round results. |
| **Player settings** | Persisted local choices for audio, motion and activity notices. Browser-permitted arena fullscreen button. |
| **Post-match report** | Team objective completion and rescue counts with expanded individual results. |

**Important limitations:** Rescuing teammates is only possible while at least one pilot is alive; an all-team wipe immediately ends the round. Roundtrip latency is to the single game server, not an end-to-end Internet quality guarantee. Global matchmaking, persistent cross-device accounts and voice chat are not implemented.

## ✨ Arena 3.1 — Pilot Hangar, More Maps and Powerups

- **Six maps:** Nebula Run, Solar Inferno, Frozen Orbit, Black Void, Crystal Canyon (more crystals), and Cyber City (faster hazards).
- **Three modes:** Co-op Survival (120s), Crystal Race (90s), and Meteor Storm (75s, dense hazards; ranked by surviving lives then score).
- **Ship customization:** Swift, Interceptor and Guardian cosmetic hull silhouettes in eight preset colors. Cosmetic only; there is no speed or damage advantage.
- **Powerups:** Shield absorbs one collision; Overdrive doubles crystal points for 7 seconds; Magnet collects crystals within an 85-unit radius for 9 seconds; Repair restores one life (maximum three).
- **Streaks:** Crystals collected less than 3 seconds apart build a combo, adding score bonuses before any Overdrive multiplier.
- **Improved player cockpit:** Personal score/lives/streak/Dash HUD, buff timers, live multiplayer ranking and end-of-round stats.
- **Team communication:** Four quick preset signals, limited to one per 2.5 seconds.
- **Personal achievements:** Matches played, first-place finishes, crystals, best combo and four badges are stored locally, not in authenticated accounts.
- **Testing:** Python authoritative gameplay tests and two-browser Playwright UI smoke at desktop/tablet/mobile sizes.

> Single-process, RAM-based rooms remain unchanged. Personal profile progress is local browser storage and can be edited by the player. Competitive account authentication, global leaderboards and multi-instance scaling are not included.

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
