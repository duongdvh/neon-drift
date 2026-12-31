"""Neon Drift Online: one-process, authoritative realtime multiplayer arena.

Start with: pip install -r requirements.txt && python multiplayer_server.py
Rooms are held in memory (single instance). SQLite powers legacy solo highscores.
"""
from __future__ import annotations

import asyncio
import json
import math
import os
import random
import re
import secrets
import time
from collections import Counter, defaultdict, deque
from dataclasses import dataclass, field
from pathlib import Path

from aiohttp import WSMsgType, web
from server import ROOT, connect_db
from shooter_multiplayer import (start_shooter, advance_shooter, spawn_foe,
                                nova as trigger_nova, ring as trigger_ring, public_shooter)

MAPS = {
    "nebula": {"title": "Nebula Run", "accent": "#73f8e5", "hazard": 1.0, "pace": 1.0, "description": "Vành đai tinh vân xanh, cân bằng."},
    "inferno": {"title": "Solar Inferno", "accent": "#ff9b69", "hazard": 1.35, "pace": 1.18, "description": "Bão mặt trời nóng bỏng, thiên thạch nhanh."},
    "frost": {"title": "Frozen Orbit", "accent": "#a5c8ff", "hazard": 0.85, "pace": 0.84, "description": "Quỹ đạo băng lạnh, vật phẩm nhiều hơn."},
    "void": {"title": "Black Void", "accent": "#b499ff", "hazard": 1.55, "pace": 1.35, "description": "Vùng tối khắc nghiệt cho phi công kỳ cựu."},
    "canyon": {"title": "Crystal Canyon", "accent": "#f8be7a", "hazard": 1.12, "pace": 1.05, "description": "Hẻm núi pha lê với nhiều kho báu."},
    "cyber": {"title": "Cyber City", "accent": "#65d7ff", "hazard": 1.25, "pace": 1.12, "description": "Thành phố cyber rực sáng và tốc độ cao."},
}
MODES = {"coop": {"title": "Co-op Survival", "duration": 120}, "race": {"title": "Crystal Race", "duration": 90},
         "storm": {"title": "Meteor Storm", "duration": 75}}
HULLS = {"swift", "interceptor", "guardian"}
SHIP_COLORS = {"#73f8e5", "#b49aff", "#ffbb78", "#ff77ba", "#8fb9ff", "#c3ff88", "#fa8a88", "#94e9ff"}
EMOTES = {"nice": "✨ Đẹp lắm!", "danger": "⚠️ Coi chừng!", "help": "💚 Cần hỗ trợ!", "go": "🚀 Tiến lên!"}
MAX_PLAYERS = 8
MAX_ROOMS = 40
SCORE_RATE: dict[str, deque[float]] = defaultdict(deque)
SCORE_RATE_LOCK = asyncio.Lock()
WIDTH, HEIGHT = 640, 640
TICK = 1 / 20
CODES = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"
CLEAN = re.compile(r"[^\w .-]", re.UNICODE)


def sanitize_name(value):
    if not isinstance(value, str):
        return "Pilot"
    return CLEAN.sub("", value).strip()[:16] or "Pilot"


def sanitize_chat(value):
    if not isinstance(value, str):
        return ""
    return "".join(c for c in value if c.isprintable() and c not in "<>").strip()[:100]


def valid_code(value):
    return isinstance(value, str) and bool(re.fullmatch(r"[A-Z2-9]{6}", value.upper()))


@dataclass
class Pilot:
    id: str
    token: str
    name: str
    color: str
    hull: str = "swift"
    ws: web.WebSocketResponse | None = None
    connected: bool = True
    ready: bool = False
    x: float = 320
    y: float = 570
    direction: float = 0
    lives: int = 3
    score: int = 0
    shield: bool = False
    invulnerable: float = 0
    dash_cooldown: float = 0
    crystals: int = 0
    hits: int = 0
    powerups: int = 0
    dashes: int = 0
    streak: int = 0
    best_streak: int = 0
    last_crystal: float = -100
    overdrive_until: float = 0
    magnet_until: float = 0
    rescues: int = 0
    mission_bonus: int = 0
    firing: bool = False
    shoot_cooldown: float = 0
    weapon_level: int = 1
    weapon_mode: str = "laser"
    ring_until: float = 0
    ring_ready_at: float = 0
    rapid_until: float = 0
    nova: int = 2
    kills: int = 0
    boss_kills: int = 0
    last_emote: float = 0
    last_chat: float = 0
    last_seen: float = field(default_factory=time.monotonic)
    input_count: int = 0
    input_window: float = field(default_factory=time.monotonic)


@dataclass
class Room:
    code: str
    host: str
    map_id: str = "nebula"
    mode: str = "coop"
    state: str = "lobby"
    players: dict[str, Pilot] = field(default_factory=dict)
    entities: list = field(default_factory=list)
    started_at: float = 0
    elapsed: float = 0
    spawn_clock: float = 0
    next_id: int = 0
    last_activity: float = field(default_factory=time.monotonic)
    completed: dict = field(default_factory=dict)
    task: asyncio.Task | None = None
    rng: random.Random = field(default_factory=random.Random)
    match_id: str = ""
    mission_crystals: int = 0
    mission_target: int = 0
    mission_completed: bool = False
    rescue_last_spawn: float = 0
    event_sequence: int = 0
    events: list = field(default_factory=list)
    foes: list = field(default_factory=list)
    shots: list = field(default_factory=list)
    beams: list = field(default_factory=list)
    enemy_spawn_timer: float = 0
    boss_stages: set = field(default_factory=set)
    foe_counter: int = 0
    enemy_kills: int = 0

    def public(self):
        return {
            "type": "room", "code": self.code, "host": self.host,
            "map": self.map_id, "mode": self.mode, "state": self.state,
            "maxPlayers": MAX_PLAYERS, "matchId": self.match_id,
            "players": [self.player_public(p) for p in self.players.values()],
        }

    @staticmethod
    def player_public(p):
        return {"id": p.id, "name": p.name, "color": p.color, "hull": p.hull, "ready": p.ready,
                "connected": p.connected, "lives": p.lives, "score": p.score,
                "shield": p.shield, "crystals": p.crystals, "dashes": p.dashes,
                "powerups": p.powerups, "hits": p.hits, "bestStreak": p.best_streak,
                "rescues": p.rescues, "missionBonus": p.mission_bonus,
                "kills": p.kills, "weapon": p.weapon_level, "weaponMode": p.weapon_mode,
                "nova": p.nova, "rapid": max(0, p.rapid_until)}

    def emit(self, kind, player=None, **fields):
        """Server-originated, bounded gameplay events sent with snapshots."""
        self.event_sequence += 1
        event = {"id": self.event_sequence, "kind": kind}
        if player is not None:
            event["player"] = player.id
            event["name"] = player.name
        event.update(fields)
        self.events.append(event)
        if len(self.events) > 20:
            del self.events[:-20]

    async def broadcast(self, payload):
        data = json.dumps(payload, separators=(",", ":"), ensure_ascii=False)
        dead = []
        for p in list(self.players.values()):
            if p.ws is not None and not p.ws.closed:
                try:
                    await p.ws.send_str(data)
                except (ConnectionError, RuntimeError):
                    dead.append(p)
        for p in dead:
            p.connected = False
            p.ws = None

    def snapshot(self):
        return {
            "type": "snapshot", "state": self.state, "matchId": self.match_id, "elapsed": round(self.elapsed, 2),
            "remaining": max(0, round(MODES[self.mode]["duration"] - self.elapsed, 1)),
            "wave": 1 + int(self.elapsed // 30),
            "teamScore": sum(p.score for p in self.players.values()),
            **public_shooter(self),
            "objective": {"current": self.mission_crystals, "target": self.mission_target,
                          "completed": self.mission_completed, "bonus": 100} if self.mode == "coop" else None,
            "events": list(self.events),
            "players": [{**self.player_public(p), "x": round(p.x, 1), "y": p.y,
                         "invulnerable": p.invulnerable > 0, "dash": round(p.dash_cooldown, 1),
                         "overdrive": round(max(0, p.overdrive_until - self.elapsed), 1),
                         "magnet": round(max(0, p.magnet_until - self.elapsed), 1),
                         "streak": p.streak,
                         "rapid": round(max(0,p.rapid_until-self.elapsed),1),
                         "ring": round(max(0,p.ring_until-self.elapsed),1),
                         "ringReady": round(max(0,p.ring_ready_at-self.elapsed),1)}
                        for p in self.players.values()],
            "entities": [{k: v for k, v in e.items() if k in ("id", "type", "x", "y", "r")}
                         for e in self.entities],
        }

    def start(self):
        self.state = "running"
        self.elapsed = self.spawn_clock = 0
        self.next_id = 0
        self.match_id = secrets.token_hex(6)
        self.event_sequence = self.mission_crystals = 0
        self.rescue_last_spawn = 0
        self.mission_completed = False
        self.mission_target = 6 + 2 * len(self.players) if self.mode == "coop" else 0
        self.events.clear()
        self.entities.clear()
        self.completed = {}
        self.rng.seed(secrets.randbits(64))
        for index, p in enumerate(self.players.values()):
            p.x = WIDTH * (index + 1) / (len(self.players) + 1)
            p.y = 570
            p.direction = 0
            p.lives = 3
            p.score = 0
            p.shield = False
            p.invulnerable = 2
            p.dash_cooldown = 0
            p.crystals = p.hits = p.powerups = p.dashes = p.rescues = p.mission_bonus = 0
            p.streak = p.best_streak = 0
            p.last_crystal = -100
            p.overdrive_until = p.magnet_until = 0
            p.ready = False
        start_shooter(self)
        self.started_at = time.monotonic()
        self.last_activity = self.started_at
        self.emit("launch", label=MODES[self.mode]["title"])

    def spawn(self):
        config = MAPS[self.map_id]
        roll = self.rng.random()
        crystal_chance = (0.35 if self.map_id in ("frost", "canyon") else 0.24) + (0.06 if self.mode == "coop" else 0)
        if roll < crystal_chance:
            kind = "crystal"
        elif roll < crystal_chance + 0.045 and self.elapsed > 10:
            kind = "shield"
        elif roll < crystal_chance + 0.073 and self.elapsed > 12:
            kind = "overdrive"
        elif roll < crystal_chance + 0.100 and self.elapsed > 12:
            kind = "magnet"
        elif roll < crystal_chance + 0.119 and self.elapsed > 18:
            kind = "repair"
        elif (self.mode == "coop" and roll > .91 and
              any(p.connected and p.lives == 0 for p in self.players.values())):
            kind = "revive"
        else:
            kind = "rock"
        radius = 13 if kind != "rock" else self.rng.uniform(16, 28)
        self.next_id += 1
        speed = self.rng.uniform(115, 175) * config["pace"] + min(130, self.elapsed * 1.15)
        if self.mode == "storm":
            speed *= 1.17
        self.entities.append({"id": self.next_id, "type": kind, "x": self.rng.uniform(radius + 10, WIDTH - radius - 10),
                              "y": -radius, "r": radius, "speed": speed})

    def advance(self, dt):
        """Only this server changes scores, HP, positions, entity collisions and match outcome."""
        if self.state != "running":
            return False
        self.elapsed += dt
        self.spawn_clock += dt
        self.last_activity = time.monotonic()
        config = MAPS[self.map_id]
        difficulty = config["hazard"] * (1.45 if self.mode == "storm" else 1)
        interval = max(0.25, (0.86 - self.elapsed * .0035) / difficulty)
        while self.spawn_clock >= interval:
            self.spawn_clock -= interval
            self.spawn()
        for p in self.players.values():
            if p.connected and p.lives > 0:
                p.x = max(18, min(WIDTH - 18, p.x + p.direction * 325 * dt))
                p.score += 1 if self.elapsed % .75 < dt else 0
            p.invulnerable = max(0, p.invulnerable - dt)
            p.dash_cooldown = max(0, p.dash_cooldown - dt)
        # Ensure a fallen co-op teammate has repeated, collectible rescue chances.
        if (self.mode == "coop" and self.elapsed > 4 and
                self.elapsed - self.rescue_last_spawn >= 8 and
                any(p.connected and p.lives == 0 for p in self.players.values()) and
                any(p.connected and p.lives > 0 for p in self.players.values()) and
                not any(e["type"] == "revive" for e in self.entities)):
            survivor = next(p for p in self.players.values() if p.connected and p.lives > 0)
            self.next_id += 1
            self.entities.append({"id": self.next_id, "type": "revive", "x": survivor.x,
                                  "y": -14, "r": 14, "speed": 160})
            self.rescue_last_spawn = self.elapsed
            self.emit("beacon", label="Rescue beacon incoming")
        for entity in self.entities[:]:
            entity["y"] += entity["speed"] * dt
            if entity["y"] > HEIGHT + entity["r"]:
                self.entities.remove(entity)
                continue
            for p in self.players.values():
                if not p.connected or p.lives <= 0:
                    continue
                distance_sq = (entity["x"] - p.x) ** 2 + (entity["y"] - p.y) ** 2
                magnet_range = 85 if entity["type"] == "crystal" and p.magnet_until > self.elapsed else 0
                radius = max(entity["r"] + 12, magnet_range)
                if distance_sq > radius ** 2:
                    continue
                kind = entity["type"]
                if kind == "crystal":
                    p.streak = p.streak + 1 if self.elapsed - p.last_crystal < 3 else 1
                    p.best_streak = max(p.best_streak, p.streak)
                    p.last_crystal = self.elapsed
                    p.crystals += 1
                    value = (20 if self.mode == "race" else 15) + min(10, p.streak - 1) * 2
                    if p.overdrive_until > self.elapsed:
                        value *= 2
                    p.score += value
                    self.mission_crystals += 1
                    if (self.mode == "coop" and not self.mission_completed and
                            self.mission_crystals >= self.mission_target):
                        self.mission_completed = True
                        for teammate in self.players.values():
                            if teammate.connected and teammate.lives > 0:
                                teammate.score += 100
                                teammate.mission_bonus += 100
                        self.emit("mission", p, label="Crystal objective complete", bonus=100)
                    elif p.streak in (3, 6, 10):
                        self.emit("combo", p, streak=p.streak)
                elif kind == "shield":
                    p.shield = True
                    p.powerups += 1
                    p.score += 5
                    self.emit("powerup", p, item="shield")
                elif kind == "repair":
                    p.lives = min(3, p.lives + 1)
                    p.powerups += 1
                    self.emit("powerup", p, item="repair")
                elif kind == "overdrive":
                    p.overdrive_until = self.elapsed + 7
                    p.powerups += 1
                    self.emit("powerup", p, item="overdrive")
                elif kind == "magnet":
                    p.magnet_until = self.elapsed + 9
                    p.powerups += 1
                    self.emit("powerup", p, item="magnet")
                elif kind == "laser":
                    p.weapon_level = min(7, p.weapon_level+1)
                    p.powerups += 1
                    self.emit("powerup", p, item="laser")
                elif kind == "rapid":
                    p.rapid_until = self.elapsed + 9
                    p.powerups += 1
                    self.emit("powerup", p, item="rapid")
                elif kind == "nova":
                    p.nova = min(4, p.nova+1)
                    p.powerups += 1
                    self.emit("powerup", p, item="nova")
                elif kind == "ring":
                    p.ring_until = max(p.ring_until, self.elapsed + 5)
                    p.ring_ready_at = max(p.ring_ready_at, self.elapsed + 25)
                    p.powerups += 1
                    self.emit("powerup", p, item="ring")
                elif kind == "revive":
                    teammate = next((q for q in self.players.values()
                                     if q.id != p.id and q.connected and q.lives <= 0), None)
                    if teammate is not None:
                        teammate.lives = 1
                        teammate.invulnerable = 2.5
                        teammate.x = max(18, min(WIDTH - 18, p.x + 40))
                        teammate.direction = 0
                        p.rescues += 1
                        p.score += 35
                        self.emit("rescue", p, teammate=teammate.name)
                    elif p.lives < 3:
                        p.lives += 1
                        self.emit("powerup", p, item="repair")
                    else:
                        p.shield = True
                        self.emit("powerup", p, item="shield")
                elif p.invulnerable <= 0 and p.ring_until <= self.elapsed:
                    if p.shield:
                        p.shield = False
                    else:
                        p.lives -= 1
                        p.hits += 1
                        p.streak = 0
                        self.emit("damage", p, lives=p.lives)
                    p.invulnerable = 1.5
                self.entities.remove(entity)
                break
        advance_shooter(self, dt)
        if self.elapsed >= MODES[self.mode]["duration"] or not any(p.connected and p.lives > 0 for p in self.players.values()):
            self.finish()
            return True
        return False

    def reset_to_lobby(self):
        self.state = "lobby"
        self.elapsed = 0
        self.spawn_clock = 0
        self.entities.clear()
        self.foes.clear()
        self.shots.clear()
        self.beams.clear()
        self.completed = {}
        self.events.clear()
        self.mission_crystals = self.mission_target = 0
        self.rescue_last_spawn = 0
        self.mission_completed = False
        for pilot in self.players.values():
            pilot.ready = False
            pilot.direction = 0
            pilot.lives = 3
            pilot.shield = False
            pilot.score = 0
            pilot.crystals = pilot.hits = pilot.powerups = pilot.dashes = 0
            pilot.rescues = pilot.mission_bonus = 0
            pilot.kills = pilot.boss_kills = 0
            pilot.weapon_level = 1
            pilot.weapon_mode = "laser"
            pilot.ring_until = pilot.ring_ready_at = 0
            pilot.nova = 2
            pilot.firing = False
            pilot.rapid_until = 0
            pilot.overdrive_until = pilot.magnet_until = 0
            pilot.streak = pilot.best_streak = 0
        self.last_activity = time.monotonic()

    def finish(self):
        self.state = "results"
        ranking = sorted(self.players.values(), key=lambda p: (-p.lives, -p.score, p.name) if self.mode == "storm" else (-p.score, -p.lives, p.name))
        # In co-op a win belongs to all connected survivors if the team lasts the full round.
        # Other modes award first place by the mode-specific ranking.
        winners = ([p.id for p in ranking if p.connected and p.lives > 0]
                   if self.mode == "coop" and self.elapsed >= MODES["coop"]["duration"]
                   else [ranking[0].id] if self.mode != "coop" and ranking else [])
        self.completed = {
            "type": "results", "mode": self.mode, "map": self.map_id, "matchId": self.match_id,
            "teamScore": sum(p.score for p in self.players.values()), "elapsed": round(self.elapsed, 2),
            "objectiveComplete": self.mission_completed,
            "rescues": sum(p.rescues for p in self.players.values()),
            "enemyKills": self.enemy_kills,
            "bossKills": sum(p.boss_kills for p in self.players.values()),
            "winners": winners,
            "ranking": [{**self.player_public(p)} for p in ranking],
        }


class GameHub:
    def __init__(self):
        self.rooms: dict[str, Room] = {}
        self.lock = asyncio.Lock()

    async def room_tick(self, room):
        last = time.monotonic()
        try:
            while room.state == "running":
                await asyncio.sleep(TICK)
                now = time.monotonic()
                dt = min(now - last, .09)
                last = now
                finished = room.advance(dt)
                await room.broadcast(room.snapshot())
                room.events.clear()
                if finished:
                    await room.broadcast(room.completed)
                    await room.broadcast(room.public())
        except asyncio.CancelledError:
            raise

    async def connection(self, request):
        origin = request.headers.get("Origin")
        expected_origin = os.environ.get("PUBLIC_ORIGIN", "").rstrip("/") or f"{request.scheme}://{request.host}"
        if origin and origin.rstrip("/") != expected_origin:
            raise web.HTTPForbidden(text="Cross-origin WebSocket refused")
        ws = web.WebSocketResponse(heartbeat=25, max_msg_size=2048, receive_timeout=600)
        await ws.prepare(request)
        room: Room | None = None
        player: Pilot | None = None

        async def error(message):
            await ws.send_json({"type": "error", "message": message})

        async def detach():
            nonlocal room, player
            if room is None or player is None or player.ws is not ws:
                return
            player.connected = False
            player.ws = None
            player.direction = 0
            player.firing = False
            player.last_seen = time.monotonic()
            room.last_activity = time.monotonic()
            if room.state == "lobby":
                room.players.pop(player.id, None)
                if room.host == player.id:
                    room.host = next(iter(room.players), "")
                if not room.players:
                    self.rooms.pop(room.code, None)
            await room.broadcast(room.public())

        try:
            async for event in ws:
                if event.type != WSMsgType.TEXT:
                    if event.type in (WSMsgType.ERROR, WSMsgType.CLOSE):
                        break
                    continue
                try:
                    data = json.loads(event.data)
                    if not isinstance(data, dict):
                        raise ValueError()
                except (ValueError, TypeError):
                    await error("Thông điệp JSON không hợp lệ")
                    continue
                action = str(data.get("action", ""))[:24]
                if action in ("create", "join"):
                    if room:
                        await error("Bạn đã ở trong một phòng")
                        continue
                    code = str(data.get("code", "")).upper()
                    async with self.lock:
                        if action == "create":
                            if len(self.rooms) >= MAX_ROOMS:
                                await error("Server đã đủ phòng")
                                continue
                            code = "".join(secrets.choice(CODES) for _ in range(6))
                            while code in self.rooms:
                                code = "".join(secrets.choice(CODES) for _ in range(6))
                            room = Room(code=code, host="")
                            self.rooms[code] = room
                        else:
                            if not valid_code(code) or code not in self.rooms:
                                await error("Không tìm thấy phòng. Kiểm tra mã 6 ký tự.")
                                continue
                            room = self.rooms[code]
                            if room.state == "results":
                                token = data.get("token")
                                if not any(isinstance(token, str) and secrets.compare_digest(token, p.token) for p in room.players.values()):
                                    await error("Trận đã kết thúc. Chủ phòng cần chọn chơi lại.")
                                    room = None
                                    continue
                            token = data.get("token")
                            existing = next((p for p in room.players.values()
                                             if isinstance(token, str) and secrets.compare_digest(token, p.token)), None)
                            if existing:
                                player = existing
                                if player.ws and not player.ws.closed:
                                    await player.ws.close(code=1000, message=b"Reconnected")
                            else:
                                if room.state != "lobby" or len(room.players) >= MAX_PLAYERS:
                                    await error("Phòng đang chơi hoặc đã đủ 8 người")
                                    room = None
                                    continue
                                player = None
                        if player is None:
                            pid = secrets.token_hex(5)
                            player = Pilot(id=pid, token=secrets.token_urlsafe(24),
                                           name=sanitize_name(data.get("name")),
                                           color=data["color"] if isinstance(data.get("color"), str) and data["color"] in SHIP_COLORS else
                                             ["#73f8e5", "#b49aff", "#ffbb78", "#ff77ba", "#8fb9ff", "#c3ff88", "#fa8a88", "#94e9ff"][len(room.players) % 8],
                                           hull=data["hull"] if isinstance(data.get("hull"), str) and data["hull"] in HULLS else "swift")
                            room.players[pid] = player
                        player.connected = True
                        player.ws = ws
                        player.last_seen = time.monotonic()
                        if not room.host:
                            room.host = player.id
                    await ws.send_json({"type": "welcome", "id": player.id, "token": player.token,
                                        "room": room.public(), "maps": MAPS, "modes": MODES,
                                        "hulls": sorted(HULLS), "colors": sorted(SHIP_COLORS)})
                    await room.broadcast(room.public())
                    if room.state == "running":
                        await ws.send_json(room.snapshot())
                    if room.state == "results" and room.completed:
                        await ws.send_json(room.completed)
                    continue
                if room is None or player is None:
                    await error("Tạo hoặc tham gia phòng trước")
                    continue
                now = time.monotonic()
                if now - player.input_window > 1:
                    player.input_window = now
                    player.input_count = 0
                player.input_count += 1
                if player.input_count > 40:
                    await error("Gửi dữ liệu quá nhanh")
                    continue
                if action == "ping":
                    nonce = data.get("nonce")
                    if isinstance(nonce, str) and len(nonce) <= 48:
                        await ws.send_json({"type": "pong", "nonce": nonce})
                elif action == "ready" and room.state == "lobby":
                    player.ready = bool(data.get("value"))
                    await room.broadcast(room.public())
                elif action == "configure" and room.state == "lobby" and room.host == player.id:
                    if isinstance(data.get("map"), str) and data["map"] in MAPS:
                        room.map_id = data["map"]
                    if isinstance(data.get("mode"), str) and data["mode"] in MODES:
                        room.mode = data["mode"]
                    await room.broadcast(room.public())
                elif action == "start" and room.state == "lobby":
                    if room.host != player.id:
                        await error("Chỉ chủ phòng được bắt đầu")
                    elif len(room.players) < 2 or not all(p.ready for p in room.players.values()):
                        await error("Cần ít nhất 2 người và tất cả phải sẵn sàng")
                    else:
                        room.start()
                        await room.broadcast(room.public())
                        room.task = asyncio.create_task(self.room_tick(room))
                elif action == "reset" and room.state == "results":
                    if room.host != player.id:
                        await error("Chỉ chủ phòng được tạo trận mới")
                    else:
                        room.reset_to_lobby()
                        await room.broadcast(room.public())
                elif action == "cosmetic" and room.state == "lobby":
                    color = data.get("color")
                    hull = data.get("hull")
                    if isinstance(color, str) and color in SHIP_COLORS:
                        player.color = color
                    if isinstance(hull, str) and hull in HULLS:
                        player.hull = hull
                    await room.broadcast(room.public())
                elif action == "emote" and now - player.last_emote >= 2.5:
                    key = data.get("key")
                    if isinstance(key, str) and key in EMOTES:
                        player.last_emote = now
                        await room.broadcast({"type": "emote", "id": player.id, "player": player.name, "text": EMOTES[key]})
                elif action == "input" and room.state == "running":
                    direction = data.get("direction", 0)
                    if type(direction) not in (int, float) or not math.isfinite(direction):
                        continue
                    player.direction = max(-1, min(1, float(direction)))
                elif action == "shoot" and room.state == "running":
                    player.firing = data.get("active") is True and player.lives > 0
                elif action == "weapon" and room.state in ("lobby", "running"):
                    mode = data.get("mode")
                    if isinstance(mode, str) and mode in ("laser", "triple", "lightning"):
                        player.weapon_mode = mode
                elif action == "ring" and room.state == "running":
                    trigger_ring(room, player)
                elif action == "nova" and room.state == "running":
                    trigger_nova(room, player)
                elif action == "dash" and room.state == "running" and player.lives > 0:
                    if player.dash_cooldown <= 0:
                        direction = 1 if player.direction > 0 else -1 if player.direction < 0 else (1 if player.x < WIDTH / 2 else -1)
                        player.x = max(18, min(WIDTH - 18, player.x + direction * 95))
                        player.invulnerable = max(player.invulnerable, .5)
                        player.dash_cooldown = 8
                        player.dashes += 1
                        room.emit("dash", player)
                elif action == "chat" and now - player.last_chat >= 1.5:
                    message = sanitize_chat(data.get("text"))
                    if message:
                        player.last_chat = now
                        await room.broadcast({"type": "chat", "player": player.name, "id": player.id, "text": message})
                elif action == "leave":
                    await detach()
                    room = player = None
                    await ws.send_json({"type": "left"})
        finally:
            await detach()
        return ws

    async def cleanup(self):
        try:
            while True:
                await asyncio.sleep(30)
                now = time.monotonic()
                for code, room in list(self.rooms.items()):
                    for pid, p in list(room.players.items()):
                        if not p.connected and now - p.last_seen > 90:
                            room.players.pop(pid, None)
                    if room.host not in room.players:
                        room.host = next(iter(room.players), "")
                    if not room.players or now - room.last_activity > 900:
                        if room.task:
                            room.task.cancel()
                        self.rooms.pop(code, None)
        except asyncio.CancelledError:
            return


async def get_scores(request):
    mode = request.query.get("mode", "endless")
    if mode not in {"endless", "sprint"}:
        raise web.HTTPBadRequest(text="Invalid ranked mode")
    def read():
        with connect_db() as db:
            return [{"name": n, "score": s} for n, s in db.execute(
                "SELECT name, score FROM scores WHERE mode=? ORDER BY score DESC, id ASC LIMIT 10", (mode,))]
    return web.json_response(await asyncio.to_thread(read), headers={"Cache-Control": "no-store"})


async def post_scores(request):
    if request.content_type != "application/json" or request.content_length and request.content_length > 2048:
        raise web.HTTPBadRequest(text="JSON required (max 2048 bytes)")
    origin = request.headers.get("Origin")
    expected_origin = os.environ.get("PUBLIC_ORIGIN", "").rstrip("/") or f"{request.scheme}://{request.host}"
    if origin and origin.rstrip("/") != expected_origin:
        raise web.HTTPForbidden(text="Invalid origin")
    try:
        data = await request.json()
        name = sanitize_name(data.get("name"))
        score, mode, duration = data.get("score"), data.get("mode"), data.get("duration")
        if (type(score) is not int or not 1 <= score <= 2_000_000 or mode not in {"endless", "sprint"} or
                type(duration) is not int or not 0 <= duration <= 3_600_000 or (mode == "sprint" and duration > 91000)):
            raise ValueError()
    except (ValueError, TypeError, AttributeError):
        raise web.HTTPBadRequest(text="Invalid score details")
    ip = request.remote or "unknown"
    async with SCORE_RATE_LOCK:
        now = time.monotonic()
        recent = SCORE_RATE[ip]
        while recent and now - recent[0] > 60:
            recent.popleft()
        if len(recent) >= 6 or (recent and now - recent[-1] < 2):
            raise web.HTTPTooManyRequests(text="Please wait before sending another score")
        recent.append(now)
    def write():
        with connect_db() as db:
            db.execute("INSERT INTO scores(name,score,mode,duration) VALUES(?,?,?,?)", (name, score, mode, duration))
    await asyncio.to_thread(write)
    return web.json_response({"name": name, "score": score, "mode": mode}, status=201)


async def health(request):
    hub = request.app["hub"]
    return web.json_response({"status": "ok", "version": "5.0", "rooms": len(hub.rooms), "players": sum(len(r.players) for r in hub.rooms.values())})


async def maps(request):
    return web.json_response({"maps": MAPS, "modes": MODES, "hulls": sorted(HULLS),
                              "colors": sorted(SHIP_COLORS), "roomLimit": MAX_ROOMS, "playerLimit": MAX_PLAYERS})


async def static_multiplayer_redirect(request):
    raise web.HTTPFound("/multiplayer.html")


async def static(request):
    path = request.match_info.get("name", "index.html")
    if path not in {"index.html", "multiplayer.html", "farm.html", "farm.js", "farm.css", "farm-core.mjs", "hangar-core.mjs", "campaign.html", "campaign.js", "campaign.css",
                    "shooter-core.mjs", "game.js", "style.css", "multiplayer.js",
                    "multiplayer.css", "favicon.svg"}:
        raise web.HTTPNotFound()
    return web.FileResponse(ROOT / path, headers={"X-Content-Type-Options": "nosniff", "Cache-Control": "public, max-age=60"})


async def on_startup(app):
    with connect_db():
        pass
    app["cleanup_task"] = asyncio.create_task(app["hub"].cleanup())


async def on_cleanup(app):
    app["cleanup_task"].cancel()
    await asyncio.gather(app["cleanup_task"], return_exceptions=True)
    for room in list(app["hub"].rooms.values()):
        if room.task:
            room.task.cancel()
        for p in room.players.values():
            if p.ws is not None and not p.ws.closed:
                await p.ws.close(code=1001, message=b"Server restarting")


def make_app():
    app = web.Application(client_max_size=2048)
    app["hub"] = GameHub()
    app.router.add_get("/", static)
    app.router.add_get("/multiplayer", static_multiplayer_redirect)
    app.router.add_get("/api/health", health)
    app.router.add_get("/api/maps", maps)
    app.router.add_get("/api/scores", get_scores)
    app.router.add_post("/api/scores", post_scores)
    app.router.add_get("/ws", app["hub"].connection)
    app.router.add_get("/{name}", static)
    app.on_startup.append(on_startup)
    app.on_cleanup.append(on_cleanup)
    return app


if __name__ == "__main__":
    host = os.environ.get("HOST", "0.0.0.0")
    port = int(os.environ.get("PORT", "8000"))
    print(f"Neon Drift Online listening on {host}:{port}", flush=True)
    web.run_app(make_app(), host=host, port=port, print=None)
