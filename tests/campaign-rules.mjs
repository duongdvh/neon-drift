import assert from "node:assert/strict";
import {WORLDS, ENEMIES, POWERUPS, UPGRADES, LEVEL_COUNT, stageInfo, wavePlan, circleHit, upgradePrice, initialProgress, sanitizeProgress, WEAPONS, MAX_WEAPON_LEVEL, RING_DURATION, RING_COOLDOWN, FALLING_TYPES, validWeapon, weaponDamage, weaponCooldown} from "../shooter-core.mjs";
assert.equal(WORLDS.length,6);
assert.equal(LEVEL_COUNT,18);
assert.equal(Object.keys(ENEMIES).length,7);
assert.ok(Object.keys(POWERUPS).length>=6);
assert.equal(UPGRADES.length,4);
for(let level=1;level<=18;level++){
 const s=stageInfo(level);
 assert.equal(s.level,level);
 assert.equal(s.worldIndex,Math.floor((level-1)/3));
 assert.equal(s.boss,level%3===0);
 const waves=[wavePlan(level,1),wavePlan(level,2),wavePlan(level,3)];
 for(const wave of waves)for(const e of wave){
  assert.ok(ENEMIES[e.kind],"unknown enemy "+e.kind);
  assert.ok(e.hpScale>0);
 }
 if(level%3===0){assert.equal(waves[2].length,1);assert.equal(waves[2][0].kind,"boss");}
 else assert.ok(!waves[2].some(e=>e.kind==="boss"));
}
assert.equal(stageInfo(99).level,18);
assert.equal(stageInfo(0).level,1);
assert.ok(circleHit({x:0,y:0,r:5},{x:9,y:0,r:5}));
assert.ok(!circleHit({x:0,y:0,r:5},{x:20,y:0,r:5}));
assert.equal(upgradePrice("cannon",0),100);
assert.equal(upgradePrice("cannon",4),null);
assert.equal(upgradePrice("__proto__",0),null);
const sanitized=sanitizeProgress({unlocked:999,coins:-200,totalKills:Infinity,stars:{"1":100},upgrades:{cannon:500}});
assert.equal(sanitized.unlocked,18);
assert.equal(sanitized.coins,0);
assert.equal(sanitized.stars[1],3);
assert.equal(sanitized.upgrades.cannon,4);
assert.equal(sanitizeProgress(null).unlocked,1);
assert.equal(initialProgress().coins,0);
console.log("PASS campaign rules: 18 stages / 6 worlds / 6 bosses / 7 enemies / upgrades");

assert.deepEqual(Object.keys(WEAPONS),["laser","triple","lightning"]);
assert.equal(MAX_WEAPON_LEVEL,7);
assert.equal(RING_DURATION,5);
assert.equal(RING_COOLDOWN,25);
assert.deepEqual(Object.keys(FALLING_TYPES),["rock","crystal","crate"]);
assert.equal(validWeapon("lightning"),true);
assert.equal(validWeapon("hacked"),false);
assert.ok(weaponDamage("laser",7)>weaponDamage("laser",1));
assert.ok(weaponDamage("lightning",7)>weaponDamage("lightning",1));
assert.ok(weaponCooldown("triple",7)<weaponCooldown("triple",1));
assert.ok(weaponCooldown("lightning",2,true)<weaponCooldown("lightning",2,false));
console.log("PASS Armory 6.0: 3 weapons / 7 weapon tiers / 3 shootable debris types / shield balance");
