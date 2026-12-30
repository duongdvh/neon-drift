# NEON DRIFT — Galactic Assault 5.0

<p align="right"><a href="./README_CAMPAIGN.md">🇻🇳 Vietnamese</a> · <a href="./README_CAMPAIGN.en.md">🇬🇧 English</a></p>

**An original browser arcade space shooter** with classic formation-shooter gameplay inspiration, original geometric Canvas assets and no third-party copyrighted game sprites.

## What's new

- **18 campaign levels** across six worlds, three waves per level.
- **Six bosses** on levels 3, 6, 9, 12, 15 and 18, with segmented health and fan-pattern shots.
- **Seven enemy types:** Scout, Zig, Diver, Turret, Armored, Phantom and Sector Boss.
- **Six items:** Rapid, Spread, Shield, Repair, Overdrive and Nova. Laser guns and NOVA area attacks.
- **Permanent campaign upgrades** using earned local credits: cannon damage, armor, engine speed and item magnet.
- **Local level unlocks, per-level best scores and star ratings**, stored in each browser's localStorage.
- **Mobile-first controls:** drag/touch steering, large left/right/fire/NOVA buttons, auto-fire enabled by default and pause on window blur.
- **Existing multiplayer shooter mode:** real server-authoritative bullets, collisions, enemy health, scores and boss waves; solo, rooms and other modes remain available.

## Termux quick start

On an Android phone with the repository already cloned and dependencies installed:

\`\`\`bash
cd ~/neon-drift
git pull origin main
source .venv/bin/activate
python -m pip install -r requirements.txt
termux-wake-lock
HOST=0.0.0.0 PORT=8000 python multiplayer_server.py
\`\`\`

Open \`http://127.0.0.1:8000/campaign.html\` for solo shooter or \`http://127.0.0.1:8000/multiplayer.html\` for multiplayer.

On trusted local Wi-Fi, other devices can replace localhost with the Termux phone's current IPv4, e.g. \`http://192.168.1.187:8000/campaign.html\`. The example address may change. Stop any previous server with Ctrl+C before restarting on the same port.

## Controls

| Action | Desktop | Touchscreen |
|---|---|---|
| Steering | A/D, left/right arrows | Drag on battlefield or left/right buttons |
| Fire | Space or auto-fire | Hold FIRE or use auto-fire toggle |
| Special | B (solo), N (multiplayer) | NOVA button |
| Pause | P/Escape (solo) | Pause button |
| Dash | E (multiplayer) | DASH button |

## Technical considerations

Solo campaign progression is **local to a browser**, not cross-device synced or validated for competitive rankings. Multiplayer uses one Python aiohttp/WebSocket process with up to eight connected pilots per room, and the server independently simulates shooting, projectiles, enemy hitpoints, kills and rewards. Rooms are transient and disappear when the server restarts. Running this service on the public Internet requires HTTPS/WSS, proper abuse controls, and further real-device/load testing. No external copyrighted character assets are used.

Tests:

\`\`\`bash
node tests/campaign-rules.mjs
python -m unittest discover -s tests -p 'test_*.py' -v
\`\`\`

GitHub Actions also runs Chromium at four desktop/tablet/phone viewports for both campaign and multiplayer flows.
