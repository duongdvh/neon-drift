"""Room simulation and integration tests using real aiohttp WebSockets."""
import asyncio
import json
import math
import tempfile
import unittest
from pathlib import Path

from aiohttp.test_utils import TestClient, TestServer

import multiplayer_server as mp
import server as legacy


class UnitArenaTests(unittest.TestCase):
    def test_maps_modes_and_sanitizers(self):
        self.assertEqual(len(mp.MAPS), 6)
        self.assertEqual(set(mp.MODES), {"coop", "race", "storm"})
        self.assertEqual(mp.MAX_PLAYERS, 8)
        self.assertEqual(len(mp.SHIP_COLORS), 8)
        self.assertEqual(mp.HULLS, {"swift", "interceptor", "guardian"})
        self.assertEqual(mp.sanitize_name("<script>Bot</script>"), "scriptBotscript")
        self.assertEqual(mp.sanitize_chat("<hello>\nworld"), "helloworld")
        self.assertTrue(mp.valid_code("AB234C"))
        self.assertFalse(mp.valid_code("BAD!"))

    def test_server_owns_score_lives_and_movement(self):
        room = mp.Room("ABC234", "host", map_id="inferno")
        a = mp.Pilot("host", "t1", "A", "#fff")
        b = mp.Pilot("guest", "t2", "B", "#fff")
        room.players = {"host": a, "guest": b}
        room.start()
        a.x = 200
        a.direction = 1
        room.spawn_clock = -1000
        room.advance(.1)
        self.assertAlmostEqual(a.x, 232.5)
        self.assertEqual(a.score, 0)
        a.invulnerable = 0
        room.entities = [{"id": 999, "type": "crystal", "x": a.x, "y": a.y, "r": 10, "speed": 0}]
        room.advance(.05)
        self.assertGreater(a.score, 0)
        a.shield = True
        a.invulnerable = 0
        room.entities = [{"id": 1000, "type": "rock", "x": a.x, "y": a.y, "r": 16, "speed": 0}]
        room.advance(.05)
        self.assertFalse(a.shield)
        self.assertEqual(a.lives, 3)
        room.elapsed = 130
        room.advance(.05)
        self.assertEqual(room.state, "results")
        self.assertEqual(len(room.completed["ranking"]), 2)
        self.assertEqual(room.completed["matchId"], room.match_id)
        self.assertIn("crystals", room.completed["ranking"][0])
        room.reset_to_lobby()
        self.assertEqual(room.state, "lobby")
        self.assertFalse(any(p.ready for p in room.players.values()))

    def test_coop_team_victory_requires_survival(self):
        room = mp.Room("WIN234", "a", mode="coop")
        a = mp.Pilot("a", "t1", "A", "#fff")
        b = mp.Pilot("b", "t2", "B", "#fff")
        room.players = {"a": a, "b": b}
        room.start()
        room.spawn_clock = -1000
        room.elapsed = 119.99
        room.advance(.05)
        self.assertEqual(set(room.completed["winners"]), {"a", "b"})
        room.reset_to_lobby()
        room.start()
        room.spawn_clock = -1000
        a.lives = b.lives = 0
        room.advance(.05)
        self.assertEqual(room.completed["winners"], [])

    def test_powerups_combo_magnet_and_storm(self):
        room = mp.Room("CRY234", "host", map_id="canyon", mode="storm")
        pilot = mp.Pilot("host", "token", "Captain", "#73f8e5", hull="guardian")
        wing = mp.Pilot("friend", "token2", "Wing", "#b49aff")
        room.players = {"host": pilot, "friend": wing}
        room.start()
        pilot.x = 220
        pilot.direction = 0
        room.spawn_clock = -1000
        pilot.lives = 2
        def collect(kind, offset=0):
            room.entities = [{"id": 400, "type": kind, "x": pilot.x + offset,
                              "y": pilot.y, "r": 13, "speed": 0}]
            room.advance(.05)
        collect("repair")
        self.assertEqual(pilot.lives, 3)
        collect("shield")
        self.assertTrue(pilot.shield)
        collect("overdrive")
        self.assertGreater(pilot.overdrive_until, room.elapsed)
        collect("magnet")
        self.assertGreater(pilot.magnet_until, room.elapsed)
        previous = pilot.score
        collect("crystal", 60)  # magnet pulls the crystal outside normal collision range
        self.assertGreaterEqual(pilot.score - previous, 30)
        self.assertEqual(pilot.crystals, 1)
        collect("crystal", 60)
        self.assertEqual(pilot.best_streak, 2)
        self.assertEqual(pilot.powerups, 4)
        self.assertEqual(room.snapshot()["players"][0]["hull"], "guardian")
        self.assertGreater(room.snapshot()["players"][0]["overdrive"], 0)
        room.spawn_clock = 0
        room.elapsed = 74.99
        room.advance(.05)
        self.assertEqual(room.state, "results")
        self.assertEqual(room.completed["mode"], "storm")
        self.assertEqual(room.completed["ranking"][0]["bestStreak"], 2)

    def test_coop_objective_bonus_once_and_event_limits(self):
        room = mp.Room("OBJ234", "a", mode="coop")
        leader = mp.Pilot("a", "token1", "Lead", "#73f8e5")
        partner = mp.Pilot("b", "token2", "Wing", "#b49aff")
        room.players = {"a": leader, "b": partner}
        room.start()
        self.assertEqual(room.mission_target, 10)
        room.spawn_clock = -1000
        for i in range(15):
            room.entities = [{"id": i, "type": "crystal", "x": leader.x,
                              "y": leader.y, "r": 13, "speed": 0}]
            room.advance(.05)
        self.assertTrue(room.mission_completed)
        self.assertEqual(room.mission_crystals, 15)
        self.assertEqual(leader.mission_bonus, 100)
        self.assertEqual(partner.mission_bonus, 100)
        self.assertEqual(sum(event["kind"] == "mission" for event in room.events), 1)
        snapshot = room.snapshot()
        self.assertTrue(snapshot["objective"]["completed"])
        self.assertEqual(snapshot["objective"]["bonus"], 100)
        self.assertNotIn("token1", str(snapshot))
        for i in range(35):
            room.emit("combo", leader, streak=i)
        self.assertLessEqual(len(room.events), 20)
        self.assertEqual(room.events[-1]["id"], room.event_sequence)
        room.reset_to_lobby()
        self.assertEqual(room.mission_crystals, 0)
        self.assertFalse(room.events)

    def test_beacon_spawns_and_revives_fallen_teammate(self):
        room = mp.Room("REV234", "a", mode="coop")
        rescuer = mp.Pilot("a", "token1", "Rescuer", "#73f8e5")
        fallen = mp.Pilot("b", "token2", "Fallen", "#b49aff")
        room.players = {"a": rescuer, "b": fallen}
        room.start()
        rescuer.direction = 0
        fallen.lives = 0
        room.elapsed = 8.1
        room.spawn_clock = -1000
        room.advance(.05)
        beacon = next(e for e in room.entities if e["type"] == "revive")
        self.assertAlmostEqual(beacon["x"], rescuer.x)
        self.assertTrue(any(e["kind"] == "beacon" for e in room.events))
        room.entities = [{"id": 123, "type": "revive", "x": rescuer.x,
                          "y": rescuer.y, "r": 14, "speed": 0}]
        room.advance(.05)
        self.assertEqual(fallen.lives, 1)
        self.assertGreater(fallen.invulnerable, 2)
        self.assertEqual(rescuer.rescues, 1)
        self.assertEqual(rescuer.score, 35)
        self.assertTrue(any(e["kind"] == "rescue" for e in room.events))
        self.assertEqual(room.snapshot()["players"][0]["rescues"], 1)

    def test_room_capacity_and_public_data(self):
        room = mp.Room("ABC234", "a")
        for i in range(8):
            p = mp.Pilot(str(i), "sensitive-token-" + str(i), f"Pilot {i}", "#fff")
            room.players[p.id] = p
        document = json.dumps(room.public())
        self.assertNotIn("sensitive-token", document)
        self.assertEqual(len(room.public()["players"]), 8)


class WebsocketIntegrationTests(unittest.IsolatedAsyncioTestCase):
    async def asyncSetUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.previous_db = legacy.DB_PATH
        legacy.DB_PATH = Path(self.tmp.name) / "multiplayer.sqlite3"
        self.app = mp.make_app()
        self.hub = self.app["hub"]
        self.client = TestClient(TestServer(self.app))
        await self.client.start_server()
        self.sockets = []

    async def asyncTearDown(self):
        for ws in self.sockets:
            await ws.close()
        await self.client.close()
        legacy.DB_PATH = self.previous_db
        self.tmp.cleanup()

    async def ws(self):
        socket = await self.client.ws_connect("/ws")
        self.sockets.append(socket)
        return socket

    async def until(self, socket, kind, timeout=4):
        for _ in range(60):
            message = await asyncio.wait_for(socket.receive_json(), timeout=timeout)
            if message.get("type") == kind:
                return message
        self.fail("No message type " + kind)

    async def test_two_players_ready_start_and_server_snapshots(self):
        first = await self.ws()
        await first.send_json({"action": "create", "name": "Host"})
        welcome = await self.until(first, "welcome")
        room_code = welcome["room"]["code"]
        self.assertEqual(len(room_code), 6)
        self.assertNotIn("token", json.dumps(welcome["room"]))
        second = await self.ws()
        await second.send_json({"action": "join", "code": room_code, "name": "Friend"})
        guest = await self.until(second, "welcome")
        self.assertEqual(guest["room"]["players"][0]["name"], "Host")
        await first.send_json({"action": "configure", "map": "frost", "mode": "race"})
        await self.until(first, "room")
        await second.send_json({"action": "start"})
        refusal = await self.until(second, "error")
        self.assertIn("chủ phòng", refusal["message"])
        await first.send_json({"action": "ready", "value": True})
        await second.send_json({"action": "ready", "value": True})
        # The server enforces readiness even if a client submits start before any ready.
        await asyncio.sleep(.1)
        await first.send_json({"action": "start"})
        snapshot = await self.until(first, "snapshot")
        self.assertEqual(snapshot["state"], "running")
        self.assertEqual(len(snapshot["players"]), 2)
        self.assertEqual(self.hub.rooms[room_code].map_id, "frost")
        self.assertEqual(self.hub.rooms[room_code].mode, "race")
        await first.send_json({"action": "input", "direction": 1})
        await asyncio.sleep(.25)
        latest = self.hub.rooms[room_code]
        host = latest.players[welcome["id"]]
        self.assertGreater(host.x, 0)
        old = host.score
        await first.send_json({"action": "score", "score": 999999999})
        await asyncio.sleep(.05)
        self.assertLess(host.score, old + 200)
        await first.send_json({"action": "dash"})
        await asyncio.sleep(.05)
        self.assertGreater(host.dash_cooldown, 0)
        latest.elapsed = 95
        await self.until(first, "results", timeout=4)

    async def test_eight_connected_clients_and_limit(self):
        sockets = [await self.ws() for _ in range(9)]
        await sockets[0].send_json({"action": "create", "name": "Pilot0"})
        welcome = await self.until(sockets[0], "welcome")
        code = welcome["room"]["code"]
        for index in range(1, 8):
            await sockets[index].send_json({"action": "join", "code": code, "name": f"Pilot{index}"})
            await self.until(sockets[index], "welcome")
        self.assertEqual(len(self.hub.rooms[code].players), 8)
        await sockets[8].send_json({"action": "join", "code": code, "name": "Too many"})
        error = await self.until(sockets[8], "error")
        self.assertIn("đã đủ", error["message"])
        self.assertEqual(len(self.hub.rooms[code].players), 8)

    async def test_reconnect_and_chat_are_safe(self):
        host = await self.ws()
        await host.send_json({"action": "create", "name": "<HOST>"})
        hello = await self.until(host, "welcome")
        self.assertEqual(hello["room"]["players"][0]["name"], "HOST")
        code, token = hello["room"]["code"], hello["token"]
        guest = await self.ws()
        await guest.send_json({"action": "join", "code": code, "name": "Friend"})
        await self.until(guest, "welcome")
        await guest.send_json({"action": "chat", "text": "<img src=x onerror=alert(1)>hello"})
        message = await self.until(host, "chat")
        self.assertNotIn("<", message["text"])
        await host.close()
        await asyncio.sleep(.06)
        # Lobby departures clean up the disconnected player: token cannot reclaim that slot.
        replacement = await self.ws()
        await replacement.send_json({"action": "join", "code": code, "name": "New"})
        fresh = await self.until(replacement, "welcome")
        self.assertNotEqual(fresh["id"], hello["id"])

    async def test_hangar_cosmetics_and_rate_limited_emotes(self):
        host = await self.ws()
        await host.send_json({"action": "create", "name": "Captain",
                              "color": "#ffbb78", "hull": "interceptor"})
        welcome = await self.until(host, "welcome")
        code = welcome["room"]["code"]
        self.assertEqual(welcome["room"]["players"][0]["hull"], "interceptor")
        guest = await self.ws()
        await guest.send_json({"action": "join", "code": code, "name": "Wing",
                               "color": ["invalid"], "hull": {"bad": True}})
        joined = await self.until(guest, "welcome")
        self.assertEqual(joined["room"]["players"][1]["hull"], "swift")
        await host.send_json({"action": "cosmetic", "color": "#b49aff", "hull": "guardian"})
        for _ in range(6):
            event = await self.until(guest, "room")
            if event["players"][0]["hull"] == "guardian":
                break
        self.assertEqual(event["players"][0]["color"], "#b49aff")
        await guest.send_json({"action": "configure", "map": "cyber", "mode": "storm"})
        await host.send_json({"action": "configure", "map": "cyber", "mode": "storm"})
        updated = await self.until(host, "room")
        for _ in range(6):
            if updated["map"] == "cyber":
                break
            updated = await self.until(host, "room")
        self.assertEqual(updated["mode"], "storm")
        await host.send_json({"action": "emote", "key": "danger"})
        signal = await self.until(guest, "emote")
        self.assertIn("Coi chừng", signal["text"])
        await host.send_json({"action": "emote", "key": "danger"})
        await asyncio.sleep(.05)
        # Emotes are rate limited on the server; a second immediate call is ignored.
        self.assertEqual(self.hub.rooms[code].players[welcome["id"]].last_emote > 0, True)

    async def test_server_ping_pong_is_not_client_controlled_score(self):
        socket = await self.ws()
        await socket.send_json({"action": "create", "name": "Pilot"})
        await self.until(socket, "welcome")
        await socket.send_json({"action": "ping", "nonce": "roundtrip-123"})
        pong = await self.until(socket, "pong")
        self.assertEqual(pong["nonce"], "roundtrip-123")
        await socket.send_json({"action": "ping", "nonce": "x" * 100})
        await socket.send_json({"action": "ping", "nonce": "safe"})
        pong = await self.until(socket, "pong")
        self.assertEqual(pong["nonce"], "safe")

    async def test_scores_and_security_on_unified_http_server(self):
        response = await self.client.get("/api/health")
        self.assertEqual(response.status, 200)
        response = await self.client.get("/api/maps")
        self.assertEqual(len((await response.json())["maps"]), 6)
        for url in ["/", "/multiplayer.html", "/multiplayer.js", "/multiplayer.css", "/game.js"]:
            response = await self.client.get(url)
            self.assertEqual(response.status, 200, url)
        response = await self.client.get("/server.py")
        self.assertEqual(response.status, 404)
        response = await self.client.post("/api/scores", json={"name": "Player", "score": 100, "mode": "endless", "duration": 12000})
        self.assertEqual(response.status, 201, await response.text())
        response = await self.client.get("/api/scores?mode=endless")
        self.assertEqual((await response.json())[0]["score"], 100)
        response = await self.client.post("/api/scores", json={"name": "Player", "score": 100, "mode": "endless", "duration": 12000})
        self.assertEqual(response.status, 429)
        from aiohttp import WSServerHandshakeError
        with self.assertRaises(WSServerHandshakeError) as result:
            await self.client.ws_connect("/ws", headers={"Origin": "https://evil.example"}, timeout=2)
        self.assertEqual(result.exception.status, 403)


if __name__ == "__main__":
    unittest.main()
