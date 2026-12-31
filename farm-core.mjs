/* Pure endless farming encounter schedule; deterministic, bounded per tick. */
import {ENEMIES,clamp} from "./shooter-core.mjs";
import {enemyHp,bossHp} from "./hangar-core.mjs";
export const FARM_MAP={name:"HA • VÀNH ĐAI VÔ TẬN",subtitle:"HA Mining Rift",color:"#7ffce0"};
export const MAX_FARM_FOES=28,MAX_FARM_BULLETS=190,MAX_FARM_DROPS=34;
export const DROP_TYPES=["ha","health","laser","triple","lightning","weapon","shield","ring","nova","rapid"];
export const FARM_FOES=["scout","zig","diver","turret","armored","phantom"];
export function waveAt(seconds,kills){
 // Time is the main progression clock, kills reward proactive advancement.
 return Math.max(1,Math.floor(Math.max(0,Number(seconds)||0)/34)+1,
     Math.floor(Math.max(0,Number(kills)||0)/15)+1);
}
export const isBossWave=wave=>Number.isInteger(wave)&&wave>0&&wave%5===0;
export function foePlan(wave,random=Math.random){
 const n=clamp(Math.floor(Number(wave)||1),1,100000);
 const count=clamp(2+Math.floor(n/2),2,6);
 const kinds=FARM_FOES.slice(0,clamp(2+Math.floor(n/3),2,6));
 const kind=kinds[Math.min(kinds.length-1,Math.floor(Math.max(0,Math.min(.999999,random()))*kinds.length))];
 return {kind,hp:enemyHp(kind,n),speed:ENEMIES[kind].speed*(1+Math.min(1.6,(n-1)*.025)),spawnCount:count};
}
export function bossPlan(wave){
 const n=Math.max(1,Math.floor(Number(wave)||1));
 return {kind:"boss",hp:bossHp(n),speed:clamp(25+n*.4,25,65),
  pattern:n>=15?"spiral":n>=10?"cross":"fan",r:43+Math.min(18,Math.floor(n/10)*4)};
}
export function hurtAmount(wave,fromBoss=false){
 return clamp(Math.floor((fromBoss?12:7)+Math.max(0,Number(wave)-1)*.32),fromBoss?12:7,fromBoss?27:19);
}
export function dropPlan(wave,rng=Math.random){
 const roll=clamp(Number(rng()),0,.999999);
 const list=DROP_TYPES.slice(0,clamp(6+Math.floor(Number(wave)/3),6,DROP_TYPES.length));
 return list[Math.floor(roll*list.length)];
}
