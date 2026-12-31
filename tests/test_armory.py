"""Armory 6.0: server authority, shootable loot, ring cooldown, 3 modes, boss rage."""
import unittest
import multiplayer_server as mp
from shooter_multiplayer import (
    _fire_player, _fire_enemy, advance_shooter, collect_falling, ring, spawn_foe
)

class ArmoryTests(unittest.TestCase):
    def room(self):
        room=mp.Room("GUN234","a",mode="coop")
        a=mp.Pilot("a","secret-a","Ace","#73f8e5")
        b=mp.Pilot("b","secret-b","Wing","#b49aff")
        room.players={"a":a,"b":b}
        room.start()
        room.spawn_clock=-1000
        room.enemy_spawn_timer=100
        return room,a,b

    def test_single_triple_and_lightning_chain_server_controls(self):
        room,a,b=self.room()
        a.weapon_mode="laser"
        _fire_player(room,a)
        self.assertEqual(len(room.shots),1)
        self.assertEqual(room.shots[0]["owner"],a.id)
        room.shots.clear()
        a.weapon_mode="triple"
        _fire_player(room,a)
        self.assertEqual(len(room.shots),3)
        self.assertEqual(sorted(s["vx"] for s in room.shots),[-160,0,160])
        room.shots.clear()
        a.weapon_mode="lightning"
        a.weapon_level=7
        foe=spawn_foe(room,"scout",a.x)
        foe.update(x=a.x,home=a.x,y=a.y-68,target=a.y-68,fire=200)
        _fire_player(room,a)
        self.assertGreater(a.kills,0)
        self.assertGreater(len(room.beams),0)
        self.assertFalse(room.shots)
        snapshot=room.snapshot()
        self.assertTrue(snapshot["beams"])
        self.assertNotIn("secret-a",str(snapshot))
        self.assertEqual(snapshot["players"][0]["weaponMode"],"lightning")

    def test_shoot_every_falling_object_and_intercept_hostile_bullets(self):
        room,a,b=self.room()
        a.x=230
        kinds=["rock","crystal","shield","repair","overdrive","magnet","laser",
               "rapid","nova","revive","ring"]
        b.lives=0
        for idx,kind in enumerate(kinds):
            room.entities.clear()  # ignore random meteor loot, isolate each falling type
            room.next_id+=1
            entity={"id":room.next_id,"type":kind,"x":a.x,"y":a.y-80,
                    "r":13,"speed":0}
            room.entities.append(entity)
            room.shots=[{"side":"ally","owner":a.id,"x":a.x,"y":entity["y"]+4,
                        "vx":0.,"vy":-100.,"r":4.,"damage":1}]
            advance_shooter(room,.05)
            self.assertNotIn(entity,room.entities,"not destroyed: "+kind)
        self.assertGreater(a.score,0)
        self.assertGreater(a.powerups,0)
        self.assertEqual(b.lives,1)
        self.assertGreaterEqual(a.weapon_level,2)
        self.assertGreater(a.ring_until,0)
        a.weapon_mode="laser"
        room.shots=[{"side":"ally","owner":a.id,"x":a.x,"y":310.,"vx":0.,"vy":0.,"r":5.,"damage":1},
                    {"side":"foe","x":a.x,"y":310.,"vx":0.,"vy":0.,"r":5.}]
        advance_shooter(room,.05)
        self.assertFalse(room.shots,"friendly bullet must cancel hostile one")

    def test_ring_protects_and_server_enforces_cooldown(self):
        room,a,b=self.room()
        a.invulnerable=0
        self.assertTrue(ring(room,a))
        self.assertFalse(ring(room,a))
        self.assertEqual(a.ring_until,5)
        self.assertEqual(a.ring_ready_at,25)
        room.shots=[{"side":"foe","x":a.x,"y":a.y,"vx":0.,"vy":0.,"r":6.}]
        advance_shooter(room,.05)
        self.assertEqual(a.lives,3)
        self.assertFalse(room.shots)
        room.elapsed=5.5
        self.assertFalse(ring(room,a))
        room.elapsed=25.1
        self.assertTrue(ring(room,a))
        self.assertEqual(a.ring_until,30.1)
        self.assertTrue(any(e["kind"]=="ring" for e in room.events))

    def test_boss_rage_and_caps(self):
        room,a,b=self.room()
        foe=spawn_foe(room,"boss",a.x)
        _fire_enemy(room,foe)
        self.assertEqual(len(room.shots),7)
        room.shots.clear()
        foe["hp"]=foe["maxhp"]*.4
        _fire_enemy(room,foe)
        self.assertEqual(len(room.shots),11)
        a.weapon_level=7
        for _ in range(9):
            room.next_id+=1
            entity={"id":room.next_id,"type":"laser","x":300,"y":120,"r":13,"speed":0}
            room.entities.append(entity)
            self.assertTrue(collect_falling(room,a,entity))
        self.assertEqual(a.weapon_level,7)

if __name__=="__main__":unittest.main()
