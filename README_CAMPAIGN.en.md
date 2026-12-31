# NEON DRIFT — Galactic Assault 6.0

<p align="right"><a href="./README_CAMPAIGN.md">🇻🇳 Vietnamese</a> · <a href="./README_CAMPAIGN.en.md">🇬🇧 English</a></p>

**An original browser arcade space shooter** with classic formation-shooter gameplay inspiration, original geometric Canvas assets and no third-party copyrighted game sprites.

## ◇ HA Farm 7.0 · Shared HA credits and player HP

A separate [endless HA farming map](README_FARM.en.md) now lives at `/farm.html`, with permanent ships, paints and skills shared with the campaign **in the same browser**. The 18-stage campaign has a visible player HP bar with incremental damage; later bosses have increased HP.

## 🔫 Armory 6.0 — all falling objects are shootable

Campaign and multiplayer now support firing at **enemies, bosses, meteors, crystals, supply crates, dropped powerups, and hostile projectiles**. Shooting collectibles applies their benefits without requiring a ship collision; friendly bullets can intercept hostile shots. Lightning chains between eligible targets.

| Weapon / mechanic | Behavior |
|---|---|
| **LASER** | Single straight beam with focused damage. |
| **TRIPLE** | Three diverging laser lanes to clear larger formations. |
| **THUNDER** | Auto-targeting lightning with jumps to nearby enemies, collectibles and enemy shots. |
| **7 weapon tiers** | Earn upgrades through kills / Weapon Up chips, or start stronger through permanent cannon upgrades in solo campaign. |
| **Safety ring** | Activated by R or the touch button; protects for **5 seconds** with a **25-second cooldown from activation**. |
| **Boss rage** | Six campaign bosses on stages 3, 6, 9, 12, 15, 18 gain a stronger low-health phase; multiplayer bosses fire denser patterns when wounded. |
| **Additional drops** | Destructible meteors, crystals, prize crates, weapon chips and safety-ring items. |

Desktop: keys **1/2/3** switch weapons, **R** activates the ring, **Space** fires, **B** uses NOVA solo (**N** in multiplayer). On Android, use the weapon selector, drag steering, FIRE/auto-fire, RING and NOVA touch controls.

In multiplayer, the Python server authoritatively simulates projectile impacts, collectible effects, lightning damage, upgrades and safety-ring timing. The browser cannot assign hits, loot or score.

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
