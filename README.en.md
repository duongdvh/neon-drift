<p align="right"><a href="./README.md"><img src="https://img.shields.io/badge/VN-Ti%E1%BA%BFng%20Vi%E1%BB%87t-138c78?style=for-the-badge" alt="Tiếng Việt"></a> <a href="./README.en.md"><img src="https://img.shields.io/badge/EN-English-355d91?style=for-the-badge" alt="English"></a></p>

# Neon Drift
<p align="center"><strong>A neon arcade ship game with asteroids, crystals, and scoring.</strong></p>

<p align="center">[GitHub](https://github.com/duongdvh/neon-drift)</p>

<p align="center"><img src="docs/images/overview.svg" alt="Neon Drift — illustrative concept" width="880"></p>

<p align="center"><sub>Illustration — not a real application screenshot.</sub></p>

| Highlight | Description |
|---|---|
| 01 | Canvas visual effects |
| 02 | Keyboard, mouse, and touch controls |
| 03 | Python/SQLite leaderboard |

---


A neon arcade ship game with asteroids, crystals, and scoring.

## Features

- Canvas visual effects
- Keyboard, mouse, and touch controls
- Python/SQLite leaderboard

## Run

```bash
python server.py
```

For project-specific architecture and guidance, see [the source README](README.md).


---

## Detailed English documentation

## Features

- Responsive canvas visuals with layered space haze, parallax stars, animated ship thrusters, glowing asteroids and crystal particles.
- Keyboard, mouse and touch controls.
- Crystal chains add bonus points; a rare shield power-up absorbs one collision.
- Difficulty rises over time; pause/resume with `P`.
- Optional synthesized sound effects, personal best saved in the browser, and a top 10 leaderboard saved by the backend.

## Run locally

Requires Python 3.10 or later. No third-party Python packages are required.

```powershell
cd livrables/neon-drift
python server.py
```

Open <http://127.0.0.1:8000>. Set `PORT` to change the port. The server listens on localhost by default. Leaderboard data is stored in `neon_drift.sqlite3` beside `server.py` and is excluded from Git.

## Controls

- Left/right arrows or `A`/`D` move the ship.
- Mouse or touch movement also steers the ship.
- `P` pauses or resumes; `Space` or `Enter` starts/restarts.
- Toggle sound from the header. Crystals grant points and chains; pink shields absorb one asteroid hit.

## Architecture

- `server.py`: standard-library HTTP server, JSON score API, input validation and SQLite persistence.
- `index.html`, `style.css`, `game.js`: responsive UI and canvas game loop.

The local version has no account system and the backend does not independently verify game scores. Do not expose the leaderboard server publicly without adding authentication, rate limiting and score validation.



## Naming and commit conventions

These notes describe the current structure and suggest a consistent approach for new changes; existing file names and history are not automatically renamed or rewritten.

### Naming

- Keep `index.html`, `style.css`, `game.js`, and `server.py`. Prefer Python `snake_case`, JavaScript `camelCase`, and kebab-case for new HTML IDs/CSS classes.
- Prefer descriptive names for new files and folders; use lowercase kebab-case where appropriate, without overriding framework conventions or existing Python/module names. Paths are case-sensitive; update references if a rename is necessary.
- New branch names may describe their purpose, e.g. `feat/short-description` or `fix/short-description`; keep the existing default branch.

### Commits

Recent history mainly uses direct English descriptions. Use a concise imperative subject for new commits, e.g. `Add image preview`, `Fix mobile layout`, `Update setup guide`; do not rewrite existing history.

- Keep each commit focused; inspect `git status`, `git diff`, and `git diff --cached`, then run the checks relevant to the change.
- Never commit secrets, real `.env` files, private data, or unnecessary generated files. Check third-party licenses and retain required notices and attribution.
- Add a `Co-authored-by: Name <email>` trailer only for a real consenting co-author; do not rewrite shared history. On GitHub use **Commit changes…**, or stage specific files and use `git commit -m "Describe the change"`.
