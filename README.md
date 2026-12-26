# Neon Drift

A polished browser arcade game: steer a starship through a neon asteroid field, collect crystals, build chains and survive as the void gets faster.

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

