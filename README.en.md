<p align="right"><a href="./README.md"><img src="https://img.shields.io/badge/VN-Ti%E1%BA%BFng%20Vi%E1%BB%87t-138c78?style=for-the-badge" alt="Tiếng Việt"></a> <a href="./README.en.md"><img src="https://img.shields.io/badge/EN-English-355d91?style=for-the-badge" alt="English"></a></p>

## ◇ HA Infinite Farm 7.0 · Dedicated solo progression

**New:** [HA Farm guide](README_FARM.en.md) · [Tiếng Việt](README_FARM.md). A separate **endless solo map** with boss every five waves, a player HP bar, randomized falling ammo, HA currency earned from combat, 8 ships, 10 paints, 6 skills and permanent upgrades. HA wallet and ships are shared with the campaign **in the same browser**. Open **`/farm.html`**.


# NEON DRIFT · Arcade Edition 2.0

**A polished browser arcade space game: pilot a neon starship, dodge asteroids, collect crystals and chase your personal best.**

<p align="center"><img src="docs/images/overview.svg" alt="Neon Drift game features illustration" width="880"></p>
<p align="center"><sub>Feature concept illustration, not an actual gameplay screenshot. The game interface is available when running the app.</sub></p>

## 🚀 Galactic Assault 6.0 · Shooter Campaign

**New:** Single/triple/chain-lightning weapons, seven gun levels, a five-second safe ring, shootable falling loot and boss rage. [18-level shooter campaign / 6 worlds / 6 bosses](README_CAMPAIGN.en.md) · [Tiếng Việt](README_CAMPAIGN.md). Seven enemy classes, six powerups, permanent ship upgrades, mobile fire/NOVA buttons, optional auto-fire and authoritative multiplayer bullets/enemies. Play **`/campaign.html`** or co-op **`/multiplayer.html`**.

## 🌐 Multiplayer Online 5.0

Play with friends across devices: **up to 8 pilots per room**, **6 maps**, **3 game modes**, customizable ships, combo streaks, new powerups, co-op rescue missions, realtime events and sound/accessibility settings. [Fullstack Multiplayer Setup (English)](README_MULTIPLAYER.en.md) · [Tiếng Việt](README_MULTIPLAYER.md).

Run `python -m pip install -r requirements.txt` then `python multiplayer_server.py`; open `/multiplayer.html`.

## What's included

| Feature | Description |
|---|---|
| Three game modes | **Endless** (one life), **Sprint** (90 seconds, one life), **Training** (three lives, unranked) |
| Core gameplay | Responsive spaceship movement, progressive difficulty, crystal combos and single-use shields |
| Complete game flow | Main menu, HUD, pause/resume, quit, results, score entry and replay |
| Controls | Keyboard, mouse, drag/touch and dedicated mobile left/right buttons |
| Achievements | First Flight, Crystal Hunter, Void Survivor, Ace Pilot; persisted locally |
| Polish | Optional synthesized sound, reduced-motion toggle, auto-pause on blur and contextual instructions |
| High scores | Per-mode browser bests plus an optional SQLite server leaderboard for Endless/Sprint |
| Quality checks | Python API tests, JS syntax checks and Chromium browser tests across four viewports |

## Run locally

Requires **Python 3.10+**; no third-party Python runtime dependencies:

```bash
git clone https://github.com/duongdvh/neon-drift.git
cd neon-drift
python server.py
```

Open **http://127.0.0.1:8000**. Set `PORT` to change the port. Select a mode and press **Bắt đầu bay** (Launch).

The frontend can render on a static server, but community leaderboards require the Python backend. Personal high scores are saved in the browser even without the backend.

## Controls

- **Arrow Left / Right** or **A / D** to move the ship.
- **Mouse** to steer within the playfield.
- **Touch** drag in the arena or hold **◀ / ▶** on phones.
- **P / Esc** or the Pause button to pause/resume.
- **Space / Enter** on the menu or results screen to start/restart.
- Collect glowing teal crystals for score and combo; collect pink shields to absorb one hit.

## API & persistence

| Method | Endpoint | Purpose |
|---|---|---|
| GET | `/api/health` | Server health |
| GET | `/api/scores?mode=endless` | Endless top 10 |
| GET | `/api/scores?mode=sprint` | Sprint top 10 |
| POST | `/api/scores` | Submit JSON `name`, `score`, `mode`, `duration` (milliseconds) |

The Python server validates submitted JSON, constrains data sizes/ranges, applies per-client rate limits and stores scores in SQLite with parameterized queries. The database file `neon_drift.sqlite3` is gitignored. Override its location with `NEON_DB_PATH`. Each ranked mode retains up to 500 entries.

**Fair play limitation:** The server cannot independently verify gameplay and is **not cheat-proof**. The public leaderboard is for casual play, not prizes, tournaments or hostile Internet deployment.

The server binds to `127.0.0.1` by default. For trusted local devices, set `HOST=0.0.0.0` and allow the configured port through your Private network firewall. Do not expose the scores API publicly without HTTPS, trustworthy score verification and stronger abuse protection.

## Tests

```bash
python -m unittest discover -s tests -p 'test_*.py' -v
node --check game.js
```

GitHub Actions also runs Chromium browser smoke coverage at **1440, 800, 390 and 320px**. It checks the mode selector, gameplay start, pause/resume, quit flow, responsive layout and JavaScript errors. The CI workflow uploads a full-page screenshot when successful.

## Source layout

```text
index.html                 Game UI and menu
style.css                  Responsive neon design
game.js                    Game engine and browser progress
server.py                  Python HTTP and SQLite score API
favicon.svg                App icon
tests/test_server.py       Server/API integration tests
tests/browser-check.mjs    Chromium smoke tests
.github/workflows/ci.yml   CI configuration
```

## Privacy and license

No account is required to play. Achievements and personal highs are stored locally; only explicitly submitted scores and pilot names reach the server. See [LICENSE](LICENSE) for repository reuse terms.
