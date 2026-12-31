"""Server-authoritative original arcade-shooter waves for Neon Drift multiplayer.

Does not depend on browser claims for target IDs, scores, projectiles or hit points.
Room simulation is single-threaded inside the asyncio room loop at 20Hz.
"""
from __future__ import annotations
import math

TYPES = {
    "scout": {"hp": 3, "r": 15, "speed": 52, "fire": 3.5, "score": 55},
    "zig": {"hp": 4, "r": 17, "speed": 66, "fire": 3.0, "score": 75},
    "diver": {"hp": 3, "r": 14, "speed": 82, "fire": 3.7, "score": 85},
    "turret": {"hp": 8, "r": 21, "speed": 25, "fire": 2.15, "score": 120},
    "armored": {"hp": 13, "r": 24, "speed": 37, "fire": 2.6, "score": 165},
    "phantom": {"hp": 6, "r": 17, "speed": 71, "fire": 1.65, "score": 140},
    "boss": {"hp": 125, "r": 44, "speed": 22, "fire": 1.0, "score": 1500},
}
MAX_FOES, MAX_SHOTS = 28, 140
WEAPON_MODES = ("laser", "triple", "lightning")
MAX_WEAPON_LEVEL = 7
RING_DURATION, RING_COOLDOWN = 5, 25


def start_shooter(room):
    room.foes.clear()
    room.shots.clear()
    room.beams.clear()
    room.enemy_spawn_timer = 1.5
    room.boss_stages.clear()
    room.foe_counter = 0
    room.enemy_kills = 0
    for pilot in room.players.values():
        pilot.firing = False
        pilot.shoot_cooldown = 0
        pilot.weapon_level = 1
        pilot.weapon_mode = "laser"
        pilot.ring_until = 0
        pilot.ring_ready_at = 0
        pilot.kills = 0
        pilot.nova = 2
        pilot.rapid_until = 0
        pilot.boss_kills = 0


def spawn_foe(room, kind=None, x=None):
    if len(room.foes) >= MAX_FOES:
        return None
    if kind is None:
        pool = ["scout", "zig", "diver", "turret", "armored", "phantom"]
        # New enemies become available in later waves.
        max_kind = min(len(pool), 2 + int(room.elapsed // 16))
        kind = room.rng.choice(pool[:max_kind])
    info = TYPES[kind]
    scale = 1 + min(1.4, room.elapsed * .008)
    if kind == "boss":
        scale = 1 + (len(room.boss_stages) - 1) * .65
    room.foe_counter += 1
    enemy = {
        "id": room.foe_counter, "kind": kind,
        "x": float(x if x is not None else room.rng.uniform(45, 595)),
        "y": -50., "home": float(x if x is not None else room.rng.uniform(45, 595)),
        "target": 102. if kind == "boss" else room.rng.uniform(100, 220),
        "r": info["r"], "hp": round(info["hp"] * scale),
        "maxhp": round(info["hp"] * scale),
        "fire": info["fire"] * room.rng.uniform(.8, 1.25),
        "phase": room.rng.uniform(0, 6), "age": 0.,
        "speed": info["speed"] * room.rng.uniform(.85, 1.10)
    }
    enemy["home"] = enemy["x"]
    room.foes.append(enemy)
    return enemy


def destroy_foe(room, enemy, pilot):
    if enemy not in room.foes:
        return
    room.foes.remove(enemy)
    pilot.kills += 1
    pilot.score += TYPES[enemy["kind"]]["score"]
    room.enemy_kills += 1
    room.emit("kill", pilot, enemy=enemy["kind"], kills=pilot.kills)
    if pilot.kills % 7 == 0 and pilot.weapon_level < MAX_WEAPON_LEVEL:
        pilot.weapon_level += 1
        room.emit("weapon_up", pilot, level=pilot.weapon_level)
    if enemy["kind"] == "boss":
        pilot.boss_kills += 1
        room.emit("boss", pilot, label="Enemy flagship defeated")
        # Server-generated loot; existing collector handles shield/repair/overdrive etc.
        for index, kind in enumerate(("shield", "overdrive", "laser", "nova", "ring")):
            room.next_id += 1
            room.entities.append({"id": room.next_id, "type": kind,
                                  "x": max(24, min(616, enemy["x"]+(index-2)*26)),
                                  "y": enemy["y"], "r": 13, "speed": 105})
    elif room.rng.random() < .24:
        room.next_id += 1
        kind = room.rng.choice(["crystal", "shield", "laser", "rapid", "nova", "ring"])
        room.entities.append({"id": room.next_id, "type": kind,
                              "x": enemy["x"], "y": enemy["y"], "r": 13, "speed": 125})


def nova(room, pilot):
    """Validates charge server-side; damages all foes and clears hostile shots."""
    if room.state != "running" or not pilot.connected or pilot.lives <= 0 or pilot.nova <= 0:
        return False
    pilot.nova -= 1
    room.shots[:] = [s for s in room.shots if s["side"] == "ally"]
    room.beams.clear()
    for enemy in list(room.foes):
        enemy["hp"] -= 21 if enemy["kind"] == "boss" else 99
        if enemy["hp"] <= 0:
            destroy_foe(room, enemy, pilot)
    room.emit("nova", pilot, charges=pilot.nova)
    return True


def ring(room, pilot):
    """Five-second safe perimeter, server-validated 25-second cooldown."""
    if (room.state != "running" or not pilot.connected or pilot.lives <= 0
            or pilot.ring_ready_at > room.elapsed or pilot.ring_until > room.elapsed):
        return False
    pilot.ring_until = room.elapsed + RING_DURATION
    pilot.ring_ready_at = room.elapsed + RING_COOLDOWN
    room.shots[:] = [
        s for s in room.shots
        if s["side"] == "ally" or (s["x"] - pilot.x) ** 2 + (s["y"] - pilot.y) ** 2 > 115 ** 2
    ]
    room.emit("ring", pilot, duration=RING_DURATION)
    return True


def collect_falling(room, pilot, entity):
    """Shooting a falling item gives the same gameplay benefit as catching it."""
    if entity not in room.entities or not pilot.connected or pilot.lives <= 0:
        return False
    kind = entity["type"]
    room.entities.remove(entity)
    if kind == "rock":
        pilot.score += 30
        room.emit("meteor", pilot, points=30)
        if room.rng.random() < .19 and len(room.entities) < 120:
            room.next_id += 1
            room.entities.append({"id": room.next_id, "type": "crystal",
                                  "x": entity["x"], "y": entity["y"], "r": 13, "speed": 110})
        return True
    if kind == "crystal":
        pilot.crystals += 1
        pilot.score += 20 if room.mode == "race" else 15
        room.mission_crystals += 1
        if room.mode == "coop" and not room.mission_completed and room.mission_crystals >= room.mission_target:
            room.mission_completed = True
            for teammate in room.players.values():
                if teammate.connected and teammate.lives > 0:
                    teammate.score += 100
                    teammate.mission_bonus += 100
            room.emit("mission", pilot, bonus=100)
        else:
            room.emit("crystal_shot", pilot)
        return True
    pilot.powerups += 1
    if kind == "shield":
        pilot.shield = True
        pilot.score += 5
    elif kind == "repair":
        pilot.lives = min(3, pilot.lives + 1)
    elif kind == "overdrive":
        pilot.overdrive_until = room.elapsed + 7
    elif kind == "magnet":
        pilot.magnet_until = room.elapsed + 9
    elif kind == "laser":
        pilot.weapon_level = min(MAX_WEAPON_LEVEL, pilot.weapon_level + 1)
    elif kind == "rapid":
        pilot.rapid_until = room.elapsed + 9
    elif kind == "nova":
        pilot.nova = min(4, pilot.nova + 1)
    elif kind == "ring":
        pilot.ring_until = max(pilot.ring_until, room.elapsed + RING_DURATION)
        pilot.ring_ready_at = max(pilot.ring_ready_at, room.elapsed + RING_COOLDOWN)
    elif kind == "revive":
        teammate = next((p for p in room.players.values()
                         if p.id != pilot.id and p.connected and p.lives <= 0), None)
        if teammate:
            teammate.lives = 1
            teammate.invulnerable = 2.5
            teammate.x = max(18, min(622, pilot.x + 40))
            teammate.direction = 0
            pilot.rescues += 1
            pilot.score += 35
            room.emit("rescue", pilot, teammate=teammate.name)
        else:
            pilot.shield = True
    room.emit("powerup", pilot, item=kind)
    return True


def _collides(x, y, r, xx, yy, rr):
    return (x - xx) ** 2 + (y - yy) ** 2 <= (r + rr) ** 2


def _fire_player(room, pilot):
    """Server creates all bullets; client may only toggle firing or switch mode."""
    mode = pilot.weapon_mode if pilot.weapon_mode in WEAPON_MODES else "laser"
    level = max(1, min(MAX_WEAPON_LEVEL, pilot.weapon_level))
    boosted = pilot.overdrive_until > room.elapsed
    damage = (2 + (level - 1) // 2 if mode == "lightning" else
              1 + (level - 1) // 3 if mode == "triple" else
              1 + (level - 1) // 2) + int(boosted)
    if mode == "lightning":
        origin = (pilot.x, pilot.y - 22)
        candidates = (
            [("foe", foe) for foe in room.foes]
            + [("falling", item) for item in room.entities]
            + [("bullet", shot) for shot in room.shots if shot["side"] == "foe"]
        )
        for chain in range(1 + level // 3):
            nearest, distance = None, (540 if chain == 0 else 195)
            for item in candidates:
                target = item[1]
                d = math.hypot(origin[0] - target["x"], origin[1] - target["y"])
                if d < distance:
                    nearest, distance = item, d
            if nearest is None:
                break
            candidates.remove(nearest)
            kind, target = nearest
            room.beams.append({"x": origin[0], "y": origin[1],
                               "tx": target["x"], "ty": target["y"], "life": .19,
                               "owner": pilot.id})
            if kind == "foe" and target in room.foes:
                target["hp"] -= damage + 1
                if target["hp"] <= 0:
                    destroy_foe(room, target, pilot)
            elif kind == "falling" and target in room.entities:
                collect_falling(room, pilot, target)
            elif kind == "bullet" and target in room.shots:
                room.shots.remove(target)
            origin = (target["x"], target["y"])
        pilot.shoot_cooldown = max(.24, .62 - (level - 1) * .035)
    else:
        for vx in ([-160, 0, 160] if mode == "triple" else [0]):
            if len(room.shots) >= MAX_SHOTS:
                break
            room.shots.append({"side": "ally", "owner": pilot.id, "mode": mode,
                               "x": pilot.x, "y": pilot.y - 22,
                               "vx": vx, "vy": -(495 + level * 12),
                               "r": 4.5, "damage": damage})
        pilot.shoot_cooldown = max(.09, (.29 if mode == "triple" else .23)
                                   - (level - 1) * .012)
    if pilot.rapid_until > room.elapsed:
        pilot.shoot_cooldown = max(.07, pilot.shoot_cooldown * .58)


def _fire_enemy(room, enemy):
    if len(room.shots) >= MAX_SHOTS - 12:
        return
    kind = enemy["kind"]
    speed = 150 + min(120, room.elapsed * 1.5)
    if kind == "boss":
        for i in range(-5 if enemy["hp"] < enemy["maxhp"] * .5 else -3,
                       6 if enemy["hp"] < enemy["maxhp"] * .5 else 4):
            angle = math.pi/2 + i * (.14 if enemy["hp"] < enemy["maxhp"] * .5 else .19)
            room.shots.append({"side": "foe", "x": enemy["x"], "y": enemy["y"] + enemy["r"],
                               "vx": math.cos(angle) * speed, "vy": math.sin(angle) * speed, "r": 5.})
    else:
        target = next((p for p in room.players.values() if p.connected and p.lives > 0), None)
        if target is None:
            return
        dx, dy = target.x-enemy["x"], target.y-enemy["y"]
        mag = max(1, math.hypot(dx, dy))
        for offset in ([-38, 0, 38] if kind == "turret" else [0]):
            room.shots.append({"side": "foe", "x": enemy["x"], "y": enemy["y"] + enemy["r"],
                               "vx": dx / mag * speed + offset, "vy": dy / mag * speed, "r": 5.})


def advance_shooter(room, dt):
    """Called once each simulation tick after existing ship input has been applied."""
    if room.state != "running":
        return
    for beam in list(room.beams):
        beam["life"] -= dt
        if beam["life"] <= 0:
            room.beams.remove(beam)
    for p in room.players.values():
        p.shoot_cooldown = max(0, p.shoot_cooldown-dt)
        if p.firing and p.connected and p.lives > 0 and p.shoot_cooldown <= 0:
            _fire_player(room, p)

    room.enemy_spawn_timer -= dt
    if room.elapsed >= 3 and room.enemy_spawn_timer <= 0 and len(room.foes) < MAX_FOES:
        count = 2 if room.mode == "storm" and room.elapsed > 20 else 1
        for _ in range(count):
            spawn_foe(room)
        room.enemy_spawn_timer = max(.55, 1.7-room.elapsed*.008)/room.rng.uniform(1.0, 1.35)
    boss_times = (35, 80) if room.mode == "coop" else (42,) if room.mode == "storm" else (38, 72)
    for seconds in boss_times:
        if room.elapsed >= seconds and seconds not in room.boss_stages:
            room.boss_stages.add(seconds)
            spawn_foe(room, "boss", 320)
            room.emit("boss_spawn", label="Enemy flagship approaching!")

    for enemy in list(room.foes):
        enemy["age"] += dt
        enemy["fire"] -= dt
        if enemy["y"] < enemy["target"]:
            enemy["y"] = min(enemy["target"], enemy["y"] + enemy["speed"]*dt*2)
        else:
            amplitude = 120 if enemy["kind"] in ("boss", "phantom") else 75 if enemy["kind"] == "zig" else 25
            enemy["x"] = max(enemy["r"]+8, min(640-enemy["r"]-8,
                enemy["home"] + math.sin(enemy["age"]*(2 if enemy["kind"]=="phantom" else 1.2)+enemy["phase"])*amplitude))
            if enemy["kind"] == "diver":
                enemy["y"] += enemy["speed"] * dt * .75
            if enemy["fire"] <= 0:
                _fire_enemy(room, enemy)
                enemy["fire"] = TYPES[enemy["kind"]]["fire"] * room.rng.uniform(.8, 1.25)
        if enemy["y"] > 690:
            room.foes.remove(enemy)

    for shot in list(room.shots):
        if shot not in room.shots:
            continue
        shot["x"] += shot["vx"] * dt
        shot["y"] += shot["vy"] * dt
        if shot["y"] < -30 or shot["y"] > 690 or shot["x"] < -30 or shot["x"] > 670:
            room.shots.remove(shot)
            continue
        if shot["side"] == "ally":
            pilot = room.players.get(shot["owner"])
            if pilot is None:
                room.shots.remove(shot)
                continue
            for enemy in list(room.foes):
                if _collides(shot["x"], shot["y"], shot["r"], enemy["x"], enemy["y"], enemy["r"]):
                    room.shots.remove(shot)
                    enemy["hp"] -= shot["damage"]
                    if enemy["hp"] <= 0:
                        destroy_foe(room, enemy, pilot)
                    break
            if shot not in room.shots:
                continue
            # Lasers can destroy meteorites and activate every collectible before pickup.
            for entity in list(room.entities):
                if _collides(shot["x"], shot["y"], shot["r"], entity["x"], entity["y"], entity["r"]):
                    room.shots.remove(shot)
                    collect_falling(room, pilot, entity)
                    break
            if shot not in room.shots:
                continue
            # Friendly lasers can cancel hostile projectiles.
            for hostile in list(room.shots):
                if hostile["side"] != "foe":
                    continue
                if _collides(shot["x"], shot["y"], shot["r"], hostile["x"], hostile["y"], hostile["r"]):
                    room.shots.remove(shot)
                    room.shots.remove(hostile)
                    pilot.score += 3
                    break
        else:
            for pilot in room.players.values():
                if not pilot.connected or pilot.lives <= 0:
                    continue
                if pilot.ring_until > room.elapsed and _collides(shot["x"], shot["y"], shot["r"], pilot.x, pilot.y, 42):
                    room.shots.remove(shot)
                    break
                if pilot.invulnerable > 0:
                    continue
                if _collides(shot["x"], shot["y"], shot["r"], pilot.x, pilot.y, 12):
                    room.shots.remove(shot)
                    if pilot.shield:
                        pilot.shield = False
                    else:
                        pilot.lives -= 1
                        pilot.hits += 1
                        pilot.streak = 0
                        room.emit("damage", pilot, lives=pilot.lives)
                    pilot.invulnerable = 1.5
                    break


def public_shooter(room):
    return {
        "foes": [{"id": e["id"], "kind": e["kind"], "x": round(e["x"], 1),
                  "y": round(e["y"], 1), "r": e["r"], "hp": e["hp"], "maxhp": e["maxhp"]}
                 for e in room.foes],
        "shots": [{"x": round(s["x"], 1), "y": round(s["y"], 1),
                   "side": s["side"], "r": s["r"]} for s in room.shots],
        "beams": [{"x": round(b["x"], 1), "y": round(b["y"], 1),
                   "tx": round(b["tx"], 1), "ty": round(b["ty"], 1), "owner": b["owner"]}
                  for b in room.beams],
        "enemyKills": room.enemy_kills,
        "bossActive": any(e["kind"] == "boss" for e in room.foes)
    }
