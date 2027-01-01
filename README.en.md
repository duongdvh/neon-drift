<div align="right">
  <a href="README.md"><img src="https://img.shields.io/badge/Tiếng_Việt-red" alt="Tiếng Việt"></a>
  <a href="README.en.md"><img src="https://img.shields.io/badge/English-blue" alt="English"></a>
</div>

# NEON DRIFT

Browser space arcade with solo, campaign, farming and multiplayer modes.


## Demo

<p align="center"><img src="docs/images/overview.svg" width="880" alt="NEON DRIFT"></p>

Feature concept illustration, not a gameplay screenshot.

Public demo URL: **[CẦN BỔ SUNG]**. Run locally using the instructions below.

## Table of contents

- [Introduction](#introduction)
- [Features](#features)
- [Technology](#technology)
- [System requirements and installation](#system-requirements-and-installation)
- [Usage](#usage)
- [Configuration](#configuration)
- [Directory structure](#directory-structure)
- [Testing](#testing)
- [Roadmap](#roadmap)
- [Contributing](#contributing)
- [FAQ](#faq)
- [License and contact](#license-and-contact)

## Introduction

For browser arcade players using keyboard, mouse or touch.

## Features

- Endless, Sprint, Training; combos, shields, achievements and scores.
- [Galactic Assault campaign](README_CAMPAIGN.en.md), [HA Farm](README_FARM.en.md).
- Real-time [Multiplayer](README_MULTIPLAYER.en.md) server and solo SQLite leaderboard.

## Technology

HTML, CSS, JavaScript/Canvas, Python 3.10+, SQLite, aiohttp, Docker.

## System requirements and installation

Python 3.10+, Git. Local solo:

```bash
git clone https://github.com/duongdvh/neon-drift.git
cd neon-drift
python server.py
```

Multiplayer: from repo, stop solo server then run:

```bash
python -m pip install -r requirements.txt
python multiplayer_server.py
```

Open http://localhost:8000/. Docker: `docker compose up --build` (Docker Compose required).

## Usage

Choose mode, move with A/D or arrow keys, mouse/touch; P/Esc to pause. See separate shooter controls guide.

## Configuration

`.env.example`: `HOST`, `PORT`, `NEON_DB_PATH`, `PUBLIC_ORIGIN` for reverse proxy. Solo SQLite scores, online rooms in RAM; HA wallet shared within browser. Solo leaderboard is client-reported, not anti-cheat protected.

## Directory structure

- `index.html`
- `game.js`
- `server.py`
- `multiplayer_server.py`
- `campaign.html`
- `farm.html`
- `multiplayer.html`
- `tests/`
- `Dockerfile`
- `compose.yaml`

## Testing

```sh
python -m unittest discover -s tests -p 'test_*.py' -v
node --check game.js
```

## Roadmap

[CẦN BỔ SUNG] — official roadmap not confirmed.

## Contributing

Dedicated `CONTRIBUTING.md`: [CẦN BỔ SUNG]. Open an issue or PR, keep the scope focused, verify changes and do not commit tokens or private data.

## FAQ

**Is an app required to play online?** No, but the multiplayer server must run. Room state is lost on restart.

## License and contact

See the terms and scope in the [existing LICENSE](LICENSE). This documentation does not modify licensing or asset rights.

Repository owner / contact: [@duongdvh](https://github.com/duongdvh). Report issues via [Issues](https://github.com/duongdvh/neon-drift/issues).

**Detailed documentation before standardization:** [README.en.md](https://github.com/duongdvh/neon-drift/blob/8a978f24c462fdf75557ccb12c2a9e5ab4dd324a/README.en.md). Retained for advanced instructions and prior conventions; recheck against current source.
