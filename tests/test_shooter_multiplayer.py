"""Server-authoritative shooting mechanics unit + genuine WebSocket integration tests."""
import asyncio
import unittest
from aiohttp.test_utils import TestClient, TestServer
import multiplayer_server as mp
from shooter_multiplayer import TYPES, spawn_foe, nova, public_shooter

class ShooterLogicTests(unittest.TestCase):
    def room(self):
        room=mp.Room("LAS234","a",mode="coop")
        a=mp.Pilot("a","private-a","Captain","#73f8e5")
        b=mp.Pilot("b","private-b","Wing","#b49aff")
        room.players={"a":a,"b":b};room.start()
        room.spawn_clock=-1000;room.enemy_spawn_timer=100
        return room,a,b

    def test_authoritative_firing_and_kill(self):
        room,a,b=self.room()
        self.assertFalse(a.firing)
        a.firing=True;room.advance(.05)
        self.assertTrue(any(s["side"]=="ally" and s["owner"]==a.id for s in room.shots))
        foe=spawn_foe(room,"scout",a.x)
        foe.update(y=a.y-76,target=a.y-76,home=a.x,fire=200,r=50)  # deterministic wide collision target to isolate fire cadence
        for _ in range(28):room.advance(.05)
        self.assertGreater(a.kills,0)
        self.assertGreater(a.score,0)
        self.assertEqual(room.enemy_kills,a.kills)
        self.assertTrue(any(e["kind"]=="kill" for e in room.events))
        self.assertNotIn("private-a",str(room.snapshot()))

    def test_nova_charge_bounds_boss_and_loot(self):
        room,a,b=self.room()
        boss=spawn_foe(room,"boss",320)
        initial_hp=boss["hp"]
        room.shots=[{"side":"foe","x":40.,"y":40.,"vx":0.,"vy":0.,"r":5.}]
        self.assertTrue(nova(room,a))
        self.assertEqual(a.nova,1)
        self.assertEqual(boss["hp"],initial_hp-21)
        self.assertFalse(any(x["side"]=="foe" for x in room.shots))
        self.assertTrue(nova(room,a))
        self.assertFalse(nova(room,a))
        self.assertEqual(a.nova,0)
        self.assertTrue(any(e["kind"]=="nova" for e in room.events))
        room.reset_to_lobby()
        self.assertEqual(room.foes,[])
        self.assertEqual(room.shots,[])

    def test_hostile_bullets_damage_and_shields(self):
        room,a,b=self.room()
        a.invulnerable=0
        room.shots=[{"side":"foe","x":a.x,"y":a.y,"vx":0,"vy":0,"r":4}]
        room.advance(.05)
        self.assertEqual((a.lives,a.hits),(2,1))
        a.shield=True;a.invulnerable=0
        room.shots=[{"side":"foe","x":a.x,"y":a.y,"vx":0,"vy":0,"r":4}]
        room.advance(.05)
        self.assertEqual(a.lives,2)
        self.assertFalse(a.shield)

    def test_boss_spawn_enemy_cap_and_no_tokens(self):
        room,a,b=self.room()
        room.elapsed=35.1;room.advance(.05)
        self.assertTrue(room.snapshot()["bossActive"])
        for _ in range(150):spawn_foe(room)
        self.assertLessEqual(len(room.foes),28)
        self.assertEqual(len(TYPES),7)
        self.assertNotIn("token",str(public_shooter(room)))

class ShooterWebSocketTests(unittest.IsolatedAsyncioTestCase):
    async def asyncSetUp(self):
        self.app=mp.make_app();self.client=TestClient(TestServer(self.app))
        await self.client.start_server();self.sockets=[]
    async def asyncTearDown(self):
        for ws in self.sockets:await ws.close()
        await self.client.close()
    async def connect(self):
        ws=await self.client.ws_connect("/ws");self.sockets.append(ws);return ws
    async def until(self,ws,kind):
        for _ in range(120):
            message=await asyncio.wait_for(ws.receive_json(),timeout=5)
            if message.get("type")==kind:return message
        self.fail("missing "+kind)
    async def test_two_clients_shoot_without_trusting_forged_score(self):
        host=await self.connect();await host.send_json({"action":"create","name":"Host"})
        welcome=await self.until(host,"welcome")
        guest=await self.connect();await guest.send_json({"action":"join","code":welcome["room"]["code"],"name":"Guest"})
        await self.until(guest,"welcome")
        await host.send_json({"action":"ready","value":True})
        await guest.send_json({"action":"ready","value":True})
        await asyncio.sleep(.1);await host.send_json({"action":"start"})
        await self.until(host,"snapshot")
        await host.send_json({"action":"shoot","active":True})
        await guest.send_json({"action":"shoot","active":True})
        await asyncio.sleep(.32)
        room=self.app["hub"].rooms[welcome["room"]["code"]]
        self.assertTrue(room.players[welcome["id"]].firing)
        self.assertTrue(any(x["side"]=="ally" for x in room.shots))
        before=room.players[welcome["id"]].score
        await host.send_json({"action":"score","score":9999999,"kills":1000})
        await asyncio.sleep(.1)
        self.assertLess(room.players[welcome["id"]].score-before,300)
        await host.send_json({"action":"nova"});await asyncio.sleep(.12)
        self.assertEqual(room.players[welcome["id"]].nova,1)
        await guest.send_json({"action":"shoot","active":False})
        await asyncio.sleep(.1)
        self.assertFalse(next(p for p in room.players.values() if p.name=="Guest").firing)

if __name__=="__main__":unittest.main()
