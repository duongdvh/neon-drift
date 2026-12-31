# Neon Drift · HA Infinite Farm 7.0

<p align="right"><a href="./README_FARM.md">🇻🇳 Vietnamese</a> · <a href="./README_FARM.en.md">🇬🇧 English</a></p>

## Dedicated single-player endless HA farming

Open **`/farm.html`** for **HA Mining Rift**, a separate endless solo map. Enemies continually spawn and every **fifth wave** features a boss with increasing HP. A visible health bar takes partial damage, scaling slowly in later waves.

**HA coins** are awarded for killing enemies, bosses, debris and achievement milestones; rewards are persisted immediately. Losing a run does not remove coins.

**Hangar shop:** eight ships (Swift, Falcon, Atlas, Viper, Orion, Phantom, Titan, Phoenix) with distinct HP/speed/damage, ten permanent paint colors, six functional skills (HA bonus, HP regeneration, damage, ring cooldown, attack speed, boss damage), and four permanent upgrades.

**Combat:** single Laser, triple spread, chain Lightning with seven tiers. Random falling pickups grant HA, health, weapons, shields, Nova and safety rings. Bullets can destroy falling hazards and collect powerups.

The HA wallet and equipped purchases are **shared with the 18-stage campaign in the same browser**. Legacy v6 campaign records migrate into the new `neon-ha-hangar-v7` profile.

## Android Termux

```bash
cd ~/neon-drift
git pull origin main
source .venv/bin/activate
python -m pip install -r requirements.txt
termux-wake-lock
HOST=0.0.0.0 PORT=8000 python multiplayer_server.py
```

Open `http://127.0.0.1:8000/farm.html`. Stop an old server with Ctrl+C before restarting.

Desktop controls: A/D or arrows, Space fire, 1/2/3 select weapons, R safety ring, B Nova, P/Escape pause. Android has drag steering and large touch controls.

Verify with `node tests/farm-rules.mjs` and `python -m unittest discover -s tests -p 'test_*.py' -v`. GitHub Actions also tests four Chromium viewport widths.

**Limitations:** HA currency uses local browser storage, not verified multi-device online accounts or real money. Clearing site storage may erase purchases and progress.

## Patch 7.1 — Reliable endless boss waves

- Rapid progression across multiple waves now queues every fifth-wave boss (5/10/15/...), including when the enemy field is temporarily full.
- Bosses fire fan volleys from wave 5, cross patterns from wave 10 and rotating spiral patterns from wave 15. Enraged bosses fire denser volleys, and HP still scales with wave.
- Regression checks for skipped waves and weapon patterns run in `node tests/farm-rules.mjs`.
