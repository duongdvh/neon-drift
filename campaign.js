import {WORLDS,ENEMIES,POWERUPS,UPGRADES,LEVEL_COUNT,WEAPONS,MAX_WEAPON_LEVEL,RING_DURATION,RING_COOLDOWN,validWeapon,weaponDamage,weaponCooldown,clamp,stageInfo,wavePlan,circleHit,upgradePrice} from "./shooter-core.mjs";
import {loadHangar,saveHangar,selectedShip,selectedColor,pilotSpecs,hasSkill,haForKill,awardHa} from "./hangar-core.mjs";
"use strict";
/* Neon Drift Galactic Assault. Original Canvas sprites; offline solo play after assets load. */
const $=id=>document.getElementById(id),W=420,H=700;
const canvas=$("game-canvas"),ctx=canvas.getContext("2d");if(!ctx)throw Error("Canvas 2D unavailable");
const ui={
 score:$("score-label"),lives:$("lives-label"),wave:$("wave-label"),enemies:$("enemy-label"),combo:$("combo-label"),stage:$("stage-heading"),
 world:$("world-label"),status:$("game-status"),boss:$("boss-hud"),bossName:$("boss-name"),bossFill:$("boss-fill"),bossHP:$("boss-health"),
 banner:$("banner"),toast:$("toast"),start:$("start-panel"),pause:$("pause-panel"),results:$("result-panel"),
 launch:$("launch-button"),startTitle:$("start-title"),startDesc:$("start-description"),startEyebrow:$("start-eyebrow"),details:$("start-details"),
 next:$("next-button"),resultTitle:$("result-title"),resultCopy:$("result-copy"),resultIcon:$("result-icon"),
 resultStats:$("result-stats"),resultStars:$("result-stars"),progress:$("progress-label"),coins:$("coins-label"),
 worlds:$("world-tabs"),worldInfo:$("world-info"),stages:$("stage-grid"),upgrades:$("upgrade-list"),
 auto:$("auto-fire"),nova:$("nova-count"),field:$("playfield"),sound:$("sound-toggle"),weaponLevel:$("weapon-level"),ring:$("ring-button"),ringStatus:$("ring-status"),health:$("health-label"),healthFill:$("health-fill"),healthTrack:$("health-track")
};
const settingsKey="neon-assault-settings";
let progress=loadHangar(localStorage);
let settings={sound:false,auto:true,weapon:"laser"};
try{const x=JSON.parse(localStorage.getItem(settingsKey)||"{}");if(typeof x.sound==="boolean")settings.sound=x.sound;if(typeof x.auto==="boolean")settings.auto=x.auto;if(validWeapon(x.weapon))settings.weapon=x.weapon;}catch{}
let reduced=matchMedia("(prefers-reduced-motion: reduce)").matches, audioCtx=null,noticeTimeout=0,bannerTimeout=0;
const rand=(a,b)=>a+Math.random()*(b-a),clock=n=>String(Math.floor(n/60)).padStart(2,"0")+":"+String(Math.floor(n%60)).padStart(2,"0");
const write=()=>saveHangar(localStorage,progress);
const writeSettings=()=>{try{localStorage.setItem(settingsKey,JSON.stringify(settings));}catch{}};
const state={
 phase:"menu",level:progress.unlocked,world:0,selectedWorld:Math.floor((progress.unlocked-1)/3),wave:0,
 t:0,score:0,earned:0,kills:0,shots:0,damageTaken:0,combo:0,lastKill:-100,
 player:{x:210,y:615,r:16,lives:3,shield:0,invuln:0,hp:100,maxHp:100},shipSpecs:pilotSpecs(progress),
 enemies:[],bullets:[],hostile:[],drops:[],hazards:[],beams:[],particles:[],texts:[],stars:Array.from({length:100},()=>({x:rand(0,W),y:rand(0,H),r:rand(.5,2),speed:rand(8,34)})),
 queue:[],spawnWait:0,waveDelay:-1,fireCooldown:0,rapid:0,spread:0,overdrive:0,nova:2,flash:0,weapon:settings.weapon,weaponLevel:1,ringActive:0,ringCooldown:0,hazardClock:3,fallenHits:0,
 keys:new Set(),buttons:{left:false,right:false,fire:false},pointer:null,last:0,lastHUD:0
};
let frame=0;
function sound(freq=400,secs=.08,type="triangle"){
 if(!settings.sound)return;
 try{
   const AC=window.AudioContext||window.webkitAudioContext;if(!AC)return;
   audioCtx??=new AC();if(audioCtx.state==="suspended")audioCtx.resume();
   const osc=audioCtx.createOscillator(),gain=audioCtx.createGain(),now=audioCtx.currentTime;
   osc.type=type;osc.frequency.setValueAtTime(freq,now);
   osc.frequency.exponentialRampToValueAtTime(Math.max(65,freq*.72),now+secs);
   gain.gain.setValueAtTime(.025,now);gain.gain.exponentialRampToValueAtTime(.001,now+secs);
   osc.connect(gain).connect(audioCtx.destination);osc.start(now);osc.stop(now+secs);
 }catch{}
}
function toast(msg){ui.toast.textContent=msg;ui.toast.classList.remove("hidden");clearTimeout(noticeTimeout);noticeTimeout=setTimeout(()=>ui.toast.classList.add("hidden"),2300);}
function banner(msg){ui.banner.textContent=msg;ui.banner.classList.remove("hidden");clearTimeout(bannerTimeout);bannerTimeout=setTimeout(()=>ui.banner.classList.add("hidden"),1300);}
function burst(x,y,color,count=14){
 if(reduced)return;
 for(let i=0;i<count;i++){const a=rand(0,Math.PI*2),v=rand(20,130);state.particles.push({x,y,vx:Math.cos(a)*v,vy:Math.sin(a)*v,l:rand(.2,.75),r:rand(1,3),color});}
 if(state.particles.length>160)state.particles.splice(0,state.particles.length-160);
}
function floating(x,y,text,color="#89ffe0"){if(!reduced)state.texts.push({x,y,text,color,life:1.1});}
function setPanels(which){
 for(const id of ["start","pause","results"])ui[id].classList.toggle("hidden",id!==which);
}
function selectStage(level){
 if(state.phase==="playing"||state.phase==="paused"){toast("Hãy kết thúc hoặc thoát trận trước khi đổi màn.");return;}
 const n=clamp(Number(level)||1,1,LEVEL_COUNT);
 if(n>progress.unlocked)return;
 state.level=n;state.selectedWorld=stageInfo(n).worldIndex;
 const info=stageInfo(n);
 ui.world.textContent="SECTOR "+String(n).padStart(2,"0")+" / "+info.world.name.toUpperCase();
 ui.stage.textContent=info.world.name+" · Màn "+n;
 ui.startEyebrow.textContent="CAMPAIGN "+String(n).padStart(2,"0")+" / 18";
 ui.startTitle.textContent=info.boss?"⚠ BOSS SECTOR":"NHIỆM VỤ "+String(n).padStart(2,"0");
 ui.startDesc.textContent=info.boss?"Đối mặt với trùm khu vực. Hãy nâng cấp pháo, giữ NOVA để xử lý đạn dày và tránh đòn tỏa.":"Chiến đấu qua ba đợt địch. Hạ nhiều quái, xây combo và nhặt vật phẩm để hoàn thành.";
 ui.details.replaceChildren();
 for(const item of ["☄ "+info.world.name,"WAVE 1–3",info.boss?"👑 BOSS FIGHT":"✓ SURVIVAL"]){
  const span=document.createElement("span");span.textContent=item;ui.details.append(span);
 }
 renderStages();if(state.phase==="menu"){setPanels("start");ui.status.textContent="CHỌN MÀN";}
}
function renderStages(){
 ui.progress.textContent=String(progress.unlocked).padStart(2,"0")+" / 18";ui.coins.textContent="◇ "+progress.coins.toLocaleString("vi-VN")+" HA";
 ui.worlds.replaceChildren();
 WORLDS.forEach((world,index)=>{
  const first=index*3+1;const btn=document.createElement("button");btn.type="button";btn.textContent=String(index+1).padStart(2,"0");
  btn.title=world.name;btn.className=(index===state.selectedWorld?"selected ":"")+(progress.unlocked<first?"locked":"");
  btn.setAttribute("aria-label","Thiên hà "+(index+1)+": "+world.name);btn.addEventListener("click",()=>{state.selectedWorld=index;renderStages();});
  ui.worlds.append(btn);
 });
 const world=WORLDS[state.selectedWorld];ui.worldInfo.replaceChildren();
 const label=document.createElement("strong");label.textContent=world.name;
 const sub=document.createElement("span");sub.textContent=world.subtitle;
 ui.worldInfo.append(label,sub);
 ui.stages.replaceChildren();
 for(let offset=0;offset<3;offset++){
  const number=state.selectedWorld*3+offset+1,locked=number>progress.unlocked;
  const btn=document.createElement("button");btn.type="button";btn.disabled=locked;
  btn.className="stage"+(state.level===number?" selected":"")+(number%3===0?" boss":"");
  const tag=document.createElement("small");tag.textContent=number%3===0?"BOSS STAGE":"STAGE";
  const num=document.createElement("strong");num.textContent=locked?"🔒":String(number).padStart(2,"0");
  const stars=document.createElement("em");stars.textContent=locked?"—":"★".repeat(progress.stars[number]||0)+"☆".repeat(3-(progress.stars[number]||0));
  btn.append(tag,num,stars);btn.addEventListener("click",()=>{selectStage(number);ui.field.scrollIntoView({behavior:reduced?"instant":"smooth",block:"center"});});
  ui.stages.append(btn);
 }
}
function upgradeView(){
 ui.coins.textContent="◇ "+progress.coins.toLocaleString("vi-VN")+" HA";ui.upgrades.replaceChildren();
 const icons={cannon:"⚡",armor:"♥",engine:"➤",magnet:"◇"};
 for(const up of UPGRADES){
  const level=progress.upgrades[up.id]||0,price=upgradePrice(up.id,level);
  const card=document.createElement("div");card.className="upgrade-card";
  const icon=document.createElement("div");icon.className="upgrade-icon";icon.textContent=icons[up.id];
  const copy=document.createElement("div");copy.className="upgrade-copy";
  const name=document.createElement("strong");name.textContent=up.name;
  const desc=document.createElement("p");desc.textContent=up.desc;
  const tier=document.createElement("small");tier.textContent="CẤP "+level+" / "+up.max;
  copy.append(name,desc,tier);
  const buy=document.createElement("button");buy.type="button";buy.disabled=price===null||progress.coins<price||state.phase==="playing"||state.phase==="paused";
  buy.textContent=price===null?"MAX":"◇ "+price;buy.setAttribute("aria-label","Nâng cấp "+up.name);
  buy.addEventListener("click",()=>{
   if(state.phase==="playing"||state.phase==="paused"||price===null||progress.coins<price)return;
   progress.coins-=price;progress.upgrades[up.id]++;write();sound(680,.15);upgradeView();toast("Đã nâng cấp "+up.name+"!");
  });
  card.append(icon,copy,buy);ui.upgrades.append(card);
 }
}
function resetGame(){
 state.t=state.score=state.earned=state.kills=state.shots=state.damageTaken=state.combo=0;
 state.lastKill=-100;state.wave=0;state.queue=[];state.spawnWait=0;state.waveDelay=-1;state.fireCooldown=0;
 state.rapid=state.spread=state.overdrive=0;state.nova=2;state.flash=0;state.lastHUD=0;
 state.weapon=settings.weapon;state.weaponLevel=Math.min(MAX_WEAPON_LEVEL,1+progress.upgrades.cannon);
 state.shipSpecs=pilotSpecs(progress);
 state.ringActive=state.ringCooldown=0;state.hazardClock=2.5;state.fallenHits=0;
 state.enemies=[];state.bullets=[];state.hostile=[];state.drops=[];state.hazards=[];state.beams=[];state.particles=[];state.texts=[];
 state.keys.clear();state.pointer=null;
 state.player={x:W/2,y:H-85,r:16,lives:3+progress.upgrades.armor,shield:0,invuln:2,hp:state.shipSpecs.maxHp,maxHp:state.shipSpecs.maxHp};
 const info=stageInfo(state.level);state.world=info.worldIndex;
 updateHud();ui.boss.classList.add("hidden");ui.banner.classList.add("hidden");ui.toast.classList.add("hidden");
}
function start(){
 resetGame();state.phase="playing";setPanels(null);ui.status.textContent="● ĐANG CHIẾN ĐẤU";
 state.waveDelay=.45;sound(710,.18);banner("SECTOR "+String(state.level).padStart(2,"0")+" · BẮT ĐẦU");
 upgradeView();
}
function pause(force=false){
 if(state.phase==="playing"){state.phase="paused";setPanels("pause");ui.status.textContent="Ⅱ TẠM DỪNG";}
 else if(state.phase==="paused"&&!force){state.phase="playing";setPanels(null);ui.status.textContent="● ĐANG CHIẾN ĐẤU";state.last=performance.now();}
}
function quit(){
 state.phase="menu";state.keys.clear();state.pointer=null;state.buttons={left:false,right:false,fire:false};
 setPanels("start");ui.status.textContent="CHỌN MÀN";ui.boss.classList.add("hidden");renderStages();upgradeView();
}
function spawnWave(){
 state.wave++;if(state.wave>3){finish(true);return;}
 const specs=wavePlan(state.level,state.wave);state.queue=specs.map((o,i)=>({...o,index:i}));
 state.spawnWait=.2;state.waveDelay=-1;banner(state.wave===3&&stageInfo(state.level).boss?"⚠ BOSS INCOMING":"WAVE "+state.wave+" / 3");
 sound(state.wave===3?260:530,.16);
}
function spawnEnemy(spec){
 const template=ENEMIES[spec.kind],boss=spec.kind==="boss";
 const hp=Math.round(template.hp*spec.hpScale*(boss?(1+stageInfo(state.level).worldIndex*.36):1));const x=boss?W/2:rand(35,W-35);
 state.enemies.push({
  kind:spec.kind,x,y:boss?-65:rand(-75,-35),spawnX:x,targetY:boss?100:rand(75,200),
  r:template.r,hp,maxhp:hp,t:rand(0,3),fire:rand(.8,template.fire+1),
  speed:template.speed*stageInfo(state.level).world.pace,points:template.points,phase:rand(0,6),id:Math.random()
 });
}
function firePlayer(){
 const p=state.player,mode=state.weapon,level=state.weaponLevel;
 const damage=weaponDamage(mode,level,state.overdrive>0)+state.shipSpecs.damage;
 if(mode==="lightning"){
  const targets=[...state.enemies.map(value=>({type:"enemy",value})),
   ...state.hazards.map(value=>({type:"hazard",value})),
   ...state.drops.map(value=>({type:"drop",value})),
   ...state.hostile.map(value=>({type:"hostile",value}))];
  let from={x:p.x,y:p.y-22};
  const maxChains=1+Math.floor(level/3);
  for(let chain=0;chain<maxChains;chain++){
   let nearest=null,distance=chain===0?550:205;
   for(const target of targets){
    const d=Math.hypot(target.value.x-from.x,target.value.y-from.y);
    if(d<distance){nearest=target;distance=d;}
   }
   if(!nearest)break;
   targets.splice(targets.indexOf(nearest),1);
   const target=nearest.value;
   state.beams.push({x:from.x,y:from.y,tx:target.x,ty:target.y,life:.17});
   if(nearest.type==="enemy")damageEnemy(target,damage+1);
   else if(nearest.type==="hazard")destroyHazard(target,damage+1);
   else if(nearest.type==="drop"){if(state.drops.includes(target)){state.drops.splice(state.drops.indexOf(target),1);collect(target);}}
   else{const i=state.hostile.indexOf(target);if(i>=0)state.hostile.splice(i,1);}
   from={x:target.x,y:target.y};
  }
  if(!state.beams.length)state.beams.push({x:p.x,y:p.y-22,tx:p.x,ty:0,life:.12});
 }else{
  const triple=mode==="triple"||state.spread>0;
  for(const vx of triple?[-160,0,160]:[0]){
   state.bullets.push({x:p.x,y:p.y-22,r:level>=5?5:4,vx,vy:-(540+level*9),damage,mode});
  }
 }
 if(state.bullets.length>145)state.bullets.splice(0,state.bullets.length-145);
 state.shots++;state.fireCooldown=weaponCooldown(mode,level,state.rapid>0)*state.shipSpecs.shotCooldownMultiplier;
 if(state.shots%3===0)sound(mode==="lightning"?390:820,.05);
}
function selectWeapon(mode){
 if(!validWeapon(mode))return;
 state.weapon=mode;settings.weapon=mode;writeSettings();
 for(const name of Object.keys(WEAPONS)){
  const button=$("weapon-"+name);button.classList.toggle("selected",name===mode);button.setAttribute("aria-pressed",String(name===mode));
 }
 updateHud();if(state.phase==="playing")toast("Đã chọn "+WEAPONS[mode].name+" · LEVEL "+state.weaponLevel);
}
function activateRing(){
 if(state.phase!=="playing"||state.ringActive>0||state.ringCooldown>0)return false;
 state.ringActive=RING_DURATION;state.ringCooldown=RING_COOLDOWN*state.shipSpecs.ringCooldownMultiplier;
 state.hostile=state.hostile.filter(shot=>Math.hypot(shot.x-state.player.x,shot.y-state.player.y)>115);
 burst(state.player.x,state.player.y,"#88c9ff",28);sound(570,.22);
 toast("◯ VÒNG AN TOÀN · "+RING_DURATION+" GIÂY");updateHud();
 return true;
}
function spawnHazard(){
 if(state.hazards.length>=12)return;
 const kinds=["rock","rock","crystal","crate"],kind=kinds[Math.floor(Math.random()*kinds.length)];
 const r=kind==="rock"?rand(17,27):kind==="crate"?16:13;
 state.hazards.push({kind,x:rand(r+12,W-r-12),y:-r,r,hp:kind==="rock"?Math.max(1,Math.round(2+state.level*.19)):kind==="crate"?2:1,
  speed:rand(60,110)*stageInfo(state.level).world.pace,angle:rand(0,7)});
}
function destroyHazard(hazard,damage=99){
 if(!state.hazards.includes(hazard))return;
 hazard.hp-=damage;
 if(hazard.hp>0){burst(hazard.x,hazard.y,"#d2b5ff",3);return;}
 state.hazards.splice(state.hazards.indexOf(hazard),1);
 state.fallenHits++;
 const points=hazard.kind==="rock"?45:hazard.kind==="crystal"?80:70;
 state.score+=points;state.earned+=hazard.kind==="crystal"?12:5;
 burst(hazard.x,hazard.y,hazard.kind==="crystal"?"#a7ffe5":"#c2a3ff",13);
 floating(hazard.x,hazard.y,"+"+points);
 if(hazard.kind==="crate"){
  const pool=["rapid","spread","shield","heal","overdrive","bomb","weapon","ring"];
  pickup(hazard.x,hazard.y,pool[Math.floor(Math.random()*pool.length)]);
 }else if(hazard.kind==="rock"&&Math.random()<.2)pickup(hazard.x,hazard.y,"weapon");
}
function bomb(){
 if(state.phase!=="playing"||state.nova<=0)return;
 state.nova--;state.hostile=[];state.flash=.45;
 for(const enemy of [...state.enemies])damageEnemy(enemy,enemy.kind==="boss"?17:99);
 for(const hazard of [...state.hazards])destroyHazard(hazard,99);
 burst(state.player.x,state.player.y,"#d4abff",55);banner("✷ NOVA BURST");sound(150,.4,"sawtooth");updateHud();
}
function enemyFire(enemy){
 const speed=stageInfo(state.level).difficulty*35+110;
 if(enemy.kind==="boss"){
  const phase=Math.floor(enemy.t/3)%3,count=enemy.rage?11:phase===0?7:5;
  for(let i=0;i<count;i++){
   const angle=(i-(count-1)/2)*.21+Math.PI/2;
   state.hostile.push({x:enemy.x,y:enemy.y+enemy.r,r:5,vx:Math.cos(angle)*speed,vy:Math.sin(angle)*speed,kind:"boss"});
  }
 }else{
  const dx=state.player.x-enemy.x,dy=state.player.y-enemy.y,mag=Math.max(1,Math.hypot(dx,dy));
  const count=enemy.kind==="turret"?3:1;
  for(let i=0;i<count;i++){
   state.hostile.push({x:enemy.x,y:enemy.y+enemy.r,r:enemy.kind==="armored"?6:4.5,
    vx:dx/mag*speed+(i-(count-1)/2)*48,vy:dy/mag*speed,kind:enemy.kind});
  }
 }
 if(state.hostile.length>180)state.hostile.splice(0,state.hostile.length-180);
}
function pickup(x,y,kind){
 state.drops.push({x,y,r:14,kind,vy:84,t:0});
}
function damageEnemy(enemy,amount){
 enemy.hp-=Math.max(1,Math.round(amount*(enemy.kind==="boss"?state.shipSpecs.bossMultiplier:1)));burst(enemy.x,enemy.y,ENEMIES[enemy.kind].color,3);
 if(enemy.hp>0)return;
 const pos=state.enemies.indexOf(enemy);if(pos>=0)state.enemies.splice(pos,1);
 const value=Math.round(enemy.points*(1+Math.min(state.combo,10)*.08));
 state.score+=value;state.earned+=Math.max(2,Math.ceil(enemy.points/12));state.kills++;state.combo=state.t-state.lastKill<3?state.combo+1:1;state.lastKill=state.t;
 const reward=haForKill(enemy.kind,state.level,progress);progress=awardHa(progress,reward);write();
 if(hasSkill(progress,"regenerator")&&state.kills%10===0)state.player.hp=Math.min(state.player.maxHp,state.player.hp+6);
 if(state.kills%8===0&&state.weaponLevel<MAX_WEAPON_LEVEL){state.weaponLevel++;toast("⚡ VŨ KHÍ ĐẠT CẤP "+state.weaponLevel);sound(900,.2);}
 burst(enemy.x,enemy.y,ENEMIES[enemy.kind].color,enemy.kind==="boss"?52:13);
 floating(enemy.x,enemy.y,"+"+value);
 if(enemy.kind==="boss"){pickup(enemy.x,enemy.y,"heal");pickup(enemy.x-30,enemy.y,"bomb");banner("BOSS DESTROYED!");sound(640,.28);}
 else if(Math.random()<.26){const choices=Object.keys(POWERUPS);pickup(enemy.x,enemy.y,choices[Math.floor(Math.random()*choices.length)]);}
}
function collect(drop){
 const p=state.player;
 switch(drop.kind){
  case "rapid":state.rapid=POWERUPS.rapid.duration;break;
  case "spread":state.spread=POWERUPS.spread.duration;break;
  case "overdrive":state.overdrive=POWERUPS.overdrive.duration;break;
  case "shield":p.shield++;break;
  case "heal":p.hp=Math.min(p.maxHp,p.hp+35);break;
  case "bomb":state.nova=Math.min(5,state.nova+1);break;
  case "weapon":state.weaponLevel=Math.min(MAX_WEAPON_LEVEL,state.weaponLevel+1);break;
  case "ring":state.ringCooldown=0;state.ringActive=Math.max(state.ringActive,RING_DURATION);break;
 }
 state.earned+=8;state.score+=50;sound(630,.12);floating(drop.x,drop.y,POWERUPS[drop.kind].name,POWERUPS[drop.kind].color);burst(drop.x,drop.y,POWERUPS[drop.kind].color);
 updateHud();
}
function hurt(fromBoss=false){
 const p=state.player;if(p.invuln>0||state.ringActive>0)return;
 if(p.shield>0){p.shield--;p.invuln=.85;toast("⬡ SHIELD ĐÃ ĐỠ ĐÒN");return;}
 const damage=clamp(Math.round((fromBoss?13:8)+state.level*.6),fromBoss?13:8,fromBoss?26:19);
 p.hp=Math.max(0,p.hp-damage);
 state.damageTaken++;state.combo=0;p.invuln=.93;state.flash=.2;burst(p.x,p.y,"#ff798f",17);
 sound(155,.16,"sawtooth");
 if(p.hp<=0){p.lives--;if(p.lives<=0){updateHud();finish(false);return;}p.hp=p.maxHp;p.invuln=2;toast("♥ MẤT 1 MẠNG · HỒI ĐẦY HP");}
 else toast("-"+damage+" HP");
 updateHud();
}
function update(dt){
 state.t+=dt;state.player.invuln=Math.max(0,state.player.invuln-dt);
 state.rapid=Math.max(0,state.rapid-dt);state.spread=Math.max(0,state.spread-dt);state.overdrive=Math.max(0,state.overdrive-dt);
 state.ringActive=Math.max(0,state.ringActive-dt);state.ringCooldown=Math.max(0,state.ringCooldown-dt);
 state.hazardClock-=dt;if(state.hazardClock<=0){spawnHazard();state.hazardClock=rand(2.4,4.3)/stageInfo(state.level).difficulty;}
 state.flash=Math.max(0,state.flash-dt);state.fireCooldown=Math.max(0,state.fireCooldown-dt);
 const p=state.player,keys=state.keys;
 const left=keys.has("arrowleft")||keys.has("a")||state.buttons.left,right=keys.has("arrowright")||keys.has("d")||state.buttons.right;
 if(left!==right)p.x+=((left?-1:1)*state.shipSpecs.speed)*dt;
 else if(state.pointer!==null)p.x+=(state.pointer-p.x)*Math.min(1,dt*17);
 p.x=clamp(p.x,p.r+8,W-p.r-8);
 if((settings.auto||keys.has(" ")||state.buttons.fire)&&state.fireCooldown<=0)firePlayer();
 if(state.waveDelay>=0){state.waveDelay-=dt;if(state.waveDelay<=0)spawnWave();}
 if(state.queue.length){
  state.spawnWait-=dt;
  if(state.spawnWait<=0){spawnEnemy(state.queue.shift());state.spawnWait=state.wave===3&&stageInfo(state.level).boss?.3:.22;}
 }
 for(const e of [...state.enemies]){
  e.t+=dt;e.fire-=dt;
  if(e.y<e.targetY)e.y+=Math.min(e.targetY-e.y,e.speed*dt*2.3);
  else{
   e.y+=e.kind==="diver"?e.speed*dt*.95:Math.sin(e.t*.7+e.phase)*3*dt;
   const oscillate=e.kind==="zig"?85:e.kind==="phantom"?130:e.kind==="boss"?115:45;
   e.x=clamp(e.spawnX+Math.sin(e.t*(e.kind==="phantom"?2.2:1.2)+e.phase)*oscillate,e.r+8,W-e.r-8);
   if(e.kind==="boss"&&e.hp<e.maxhp*.5&&!e.rage){e.rage=true;banner("⚠ BOSS BƯỚC VÀO PHA CUỒNG NỘ!");spawnEnemy({kind:"scout",hpScale:1+state.level*.06,index:-1});spawnEnemy({kind:"zig",hpScale:1+state.level*.06,index:-1});}
    if(e.fire<=0){enemyFire(e);e.fire=ENEMIES[e.kind].fire/(1+(state.level-1)*.045)*(e.rage?.65:1)*rand(.8,1.25);}
  }
  if(e.y>H+e.r){state.enemies.splice(state.enemies.indexOf(e),1);continue;}
  if(circleHit(e,p,-4)){hurt(e.kind==="boss");e.y+=30;if(e.kind!=="boss")damageEnemy(e,99);}
 }
 for(const hazard of [...state.hazards]){
  hazard.y+=hazard.speed*dt;hazard.angle+=dt*1.2;
  if(hazard.y>H+hazard.r){state.hazards.splice(state.hazards.indexOf(hazard),1);continue;}
  if(circleHit(hazard,p,-3)){
   if(hazard.kind==="rock"){hurt();destroyHazard(hazard,99);}
   else if(hazard.kind==="crystal")destroyHazard(hazard,99);
   else destroyHazard(hazard,99);
  }
 }
 for(const shot of [...state.bullets]){
  shot.x+=shot.vx*dt;shot.y+=shot.vy*dt;
  if(shot.y<-15||shot.x<-15||shot.x>W+15){state.bullets.splice(state.bullets.indexOf(shot),1);continue;}
  for(const foe of [...state.enemies])if(circleHit(shot,foe,-2)){
   const idx=state.bullets.indexOf(shot);if(idx>=0)state.bullets.splice(idx,1);
   damageEnemy(foe,shot.damage);break;
  }
  if(!state.bullets.includes(shot))continue;
  for(const hazard of [...state.hazards])if(circleHit(shot,hazard,-1)){
   state.bullets.splice(state.bullets.indexOf(shot),1);destroyHazard(hazard,shot.damage);break;
  }
  if(!state.bullets.includes(shot))continue;
  for(const drop of [...state.drops])if(circleHit(shot,drop,0)){
   state.bullets.splice(state.bullets.indexOf(shot),1);
   state.drops.splice(state.drops.indexOf(drop),1);collect(drop);break;
  }
  if(!state.bullets.includes(shot))continue;
  for(const hostile of [...state.hostile])if(circleHit(shot,hostile,3)){
   state.bullets.splice(state.bullets.indexOf(shot),1);
   state.hostile.splice(state.hostile.indexOf(hostile),1);state.score+=5;break;
  }
 }
 for(const shot of [...state.hostile]){
  shot.x+=shot.vx*dt;shot.y+=shot.vy*dt;
  if(shot.y>H+20||shot.x<-20||shot.x>W+20){state.hostile.splice(state.hostile.indexOf(shot),1);continue;}
  if((state.ringActive>0&&Math.hypot(shot.x-p.x,shot.y-p.y)<45)||circleHit(shot,p,-2)){state.hostile.splice(state.hostile.indexOf(shot),1);if(state.ringActive<=0)hurt(shot.kind==="boss");}
 }
 for(const d of [...state.drops]){
  d.t+=dt;d.y+=d.vy*dt;d.x+=Math.sin(d.t*3)*12*dt;
  const magnet=state.shipSpecs.magnet-30;
  if(Math.hypot(d.x-p.x,d.y-p.y)<30+magnet){state.drops.splice(state.drops.indexOf(d),1);collect(d);}
  else if(d.y>H+20)state.drops.splice(state.drops.indexOf(d),1);
 }
 if(state.queue.length===0&&state.enemies.length===0&&state.waveDelay<0&&state.phase==="playing"){
  state.waveDelay=1.7;
 }
 if(performance.now()-state.lastHUD>80){state.lastHUD=performance.now();updateHud();}
}
function finish(won){
 if(state.phase!=="playing")return;
 state.phase=won?"victory":"defeat";state.keys.clear();state.pointer=null;setPanels("results");
 const maxLives=3+progress.upgrades.armor;const stars=won?(state.player.lives>=maxLives?3:state.player.lives>=2?2:1):0;
 const payout=won?Math.floor(state.earned+state.score/60+stars*70):Math.floor(state.earned*.35);
 progress=awardHa(progress,payout);progress.totalKills+=state.kills;
 if(won){progress.unlocked=Math.min(LEVEL_COUNT,Math.max(progress.unlocked,state.level+1));progress.stars[state.level]=Math.max(progress.stars[state.level]||0,stars);progress.best[state.level]=Math.max(progress.best[state.level]||0,state.score);}
 write();upgradeView();renderStages();
 ui.status.textContent=won?"✓ HOÀN THÀNH":"✕ THẤT BẠI";ui.resultIcon.textContent=won?"★":"✕";
 ui.resultTitle.textContent=won?"SECTOR CLEARED!":"NHIỆM VỤ THẤT BẠI";
 ui.resultCopy.textContent=won?"Bạn đã chiến thắng và mở khóa màn kế tiếp. Nâng cấp pháo/giáp để chuẩn bị cho quái mạnh hơn.":"Hãy thử lại, dùng NOVA lúc đông địch và nâng cấp tàu để sống sót lâu hơn.";
 ui.resultStats.replaceChildren();
 for(const [v,label] of [[state.score.toLocaleString("vi-VN"),"ĐIỂM"],[state.kills,"QUÁI ĐÃ HẠ"],["◇ "+payout+" HA","THƯỞNG HOÀN MÀN"]]){
  const box=document.createElement("div"),strong=document.createElement("strong"),small=document.createElement("span");
  strong.textContent=String(v);small.textContent=label;box.append(strong,small);ui.resultStats.append(box);
 }
 ui.resultStars.textContent=won?"★".repeat(stars)+"☆".repeat(3-stars):"☆☆☆";
 ui.next.classList.toggle("hidden",!won||state.level===LEVEL_COUNT);
 ui.boss.classList.add("hidden");
 banner(won?"VICTORY!":"MISSION FAILED");sound(won?900:160,.3);
}
function updateHud(){
 ui.score.textContent=String(Math.floor(state.score)).padStart(6,"0");
 ui.lives.textContent="♥ ".repeat(Math.max(0,state.player.lives)).trim()||"—";
 ui.wave.textContent=String(Math.max(1,state.wave)).padStart(2,"0")+" / 03";
 ui.enemies.textContent=String(state.enemies.length+state.queue.length).padStart(2,"0");
 ui.combo.textContent="× "+Math.max(1,state.combo);
 ui.nova.textContent="×"+state.nova;
 ui.health.textContent=Math.ceil(state.player.hp)+" / "+state.player.maxHp+" HP";
 ui.healthFill.style.width=clamp(state.player.hp/state.player.maxHp*100,0,100)+"%";
 ui.healthTrack.setAttribute("aria-valuemax",String(state.player.maxHp));
 ui.healthTrack.setAttribute("aria-valuenow",String(Math.ceil(state.player.hp)));
 ui.healthFill.style.background=state.player.hp/state.player.maxHp<=.3?"linear-gradient(90deg,#cb4a75,#ff8e8a)":"linear-gradient(90deg,#42d68b,#a6ffb9)";
 ui.weaponLevel.textContent=WEAPONS[state.weapon].name+" · LEVEL "+state.weaponLevel+" / "+MAX_WEAPON_LEVEL;
 ui.ring.disabled=state.phase==="playing"&&(state.ringActive>0||state.ringCooldown>0);
 ui.ringStatus.textContent=state.ringActive>0?"BẢO VỆ "+Math.ceil(state.ringActive)+"s":state.ringCooldown>0?"HỒI "+Math.ceil(state.ringCooldown)+"s":"SẴN SÀNG";
 const boss=state.enemies.find(x=>x.kind==="boss");ui.boss.classList.toggle("hidden",!boss);
 if(boss){ui.bossFill.style.width=Math.max(0,boss.hp/boss.maxhp*100)+"%";ui.bossHP.textContent=Math.round(boss.hp/boss.maxhp*100)+"%";ui.bossName.textContent="👑 "+stageInfo(state.level).world.name.toUpperCase()+" GUARDIAN";}
}
function resizeCanvas(){
 const r=canvas.getBoundingClientRect(),dpr=Math.min(devicePixelRatio||1,2);
 canvas.width=Math.max(1,Math.round(r.width*dpr));canvas.height=Math.max(1,Math.round(r.height*dpr));
 const scale=Math.min(canvas.width/W,canvas.height/H);
 ctx.setTransform(scale,0,0,scale,(canvas.width-W*scale)/2,(canvas.height-H*scale)/2);
}
function pointerX(event){
 const rect=canvas.getBoundingClientRect();
 const scale=Math.min(rect.width/W,rect.height/H),leftPad=(rect.width-W*scale)/2;
 return clamp((event.clientX-rect.left-leftPad)/scale,0,W);
}
if("ResizeObserver" in window)new ResizeObserver(resizeCanvas).observe(canvas);else window.addEventListener("resize",resizeCanvas);resizeCanvas();
function drawShip(x,y,inv=0){
 ctx.save();ctx.translate(x,y);if(inv>0&&Math.floor(state.t*12)%2===0)ctx.globalAlpha=.56;
 const color=selectedColor(progress).hex,shape=selectedShip(progress).shape;
 ctx.fillStyle=color;ctx.shadowBlur=reduced?0:16;ctx.shadowColor=color;
 ctx.beginPath();
 if(shape==="shield"){for(let i=0;i<6;i++){const a=i*Math.PI/3-Math.PI/2;i?ctx.lineTo(Math.cos(a)*20,Math.sin(a)*20):ctx.moveTo(Math.cos(a)*20,Math.sin(a)*20);}}
 else if(shape==="needle"){ctx.moveTo(0,-27);ctx.lineTo(13,16);ctx.lineTo(0,8);ctx.lineTo(-13,16);}
 else if(shape==="swept"){ctx.moveTo(0,-24);ctx.lineTo(22,15);ctx.lineTo(0,8);ctx.lineTo(-22,15);}
 else{ctx.moveTo(0,-23);ctx.lineTo(17,17);ctx.lineTo(5,11);ctx.lineTo(0,15);ctx.lineTo(-5,11);ctx.lineTo(-17,17);}
 ctx.closePath();ctx.fill();
 ctx.fillStyle="#a996ff";ctx.fillRect(-6,3,12,10);
 if(!reduced){ctx.fillStyle="#ffa95b";ctx.beginPath();ctx.moveTo(-5,15);ctx.lineTo(0,27+Math.sin(state.t*23)*5);ctx.lineTo(5,15);ctx.fill();}
 if(state.player.shield>0||state.ringActive>0){
  ctx.strokeStyle=state.ringActive>0?"#9bc8ff":"#cc9cff";ctx.lineWidth=state.ringActive>0?4:2;
  ctx.shadowColor=ctx.strokeStyle;ctx.shadowBlur=reduced?0:18;
  ctx.beginPath();ctx.arc(0,0,state.ringActive>0?38+Math.sin(state.t*5)*2:29,0,Math.PI*2);ctx.stroke();
 }
 ctx.restore();
}
function drawEnemy(e){
 ctx.save();ctx.translate(e.x,e.y);
 const col=ENEMIES[e.kind].color;ctx.shadowColor=col;ctx.shadowBlur=reduced?0:13;ctx.fillStyle=col;
 if(e.kind==="boss"){
  ctx.rotate(Math.sin(e.t*1.1)*.06);ctx.beginPath();ctx.moveTo(0,37);ctx.lineTo(-24,15);ctx.lineTo(-52,-12);ctx.lineTo(-40,-32);ctx.lineTo(-18,-22);ctx.lineTo(0,-43);ctx.lineTo(18,-22);ctx.lineTo(40,-32);ctx.lineTo(52,-12);ctx.lineTo(24,15);ctx.closePath();ctx.fill();
  ctx.fillStyle="#261232";ctx.fillRect(-16,-12,32,23);ctx.fillStyle="#ffeead";ctx.beginPath();ctx.arc(0,-5,10,0,Math.PI*2);ctx.fill();
 }else{
  ctx.beginPath();
  if(e.kind==="turret"||e.kind==="armored"){for(let n=0;n<8;n++){const a=n*Math.PI/4;e.kind==="turret"?null:null;n?ctx.lineTo(Math.cos(a)*e.r,Math.sin(a)*e.r):ctx.moveTo(Math.cos(a)*e.r,Math.sin(a)*e.r);}}
  else if(e.kind==="diver"){ctx.moveTo(0,e.r);ctx.lineTo(-e.r,-e.r);ctx.lineTo(e.r,-e.r);}
  else{ctx.moveTo(0,e.r);ctx.lineTo(-e.r,-e.r*.35);ctx.lineTo(0,-e.r*.7);ctx.lineTo(e.r,-e.r*.35);}
  ctx.closePath();ctx.fill();ctx.fillStyle="#142035";ctx.fillRect(-5,-4,10,8);
 }
 if(e.kind!=="boss"&&e.hp<e.maxhp){ctx.shadowBlur=0;ctx.fillStyle="#3b3b5a";ctx.fillRect(-e.r,-e.r-12,e.r*2,3);ctx.fillStyle="#88f8e5";ctx.fillRect(-e.r,-e.r-12,e.r*2*e.hp/e.maxhp,3);}
 ctx.restore();
}
function render(dt){
 const info=stageInfo(state.level),world=info.world;
 const grd=ctx.createLinearGradient(0,0,W,H);grd.addColorStop(0,world.dark);grd.addColorStop(.6,"#0a1633");grd.addColorStop(1,"#080c1c");
 ctx.fillStyle="#050b19";ctx.fillRect(-W,-H,W*3,H*3);
 ctx.fillStyle=grd;ctx.fillRect(0,0,W,H);
 const neb=ctx.createRadialGradient(230,200,8,220,200,320);neb.addColorStop(0,world.color+"33");neb.addColorStop(1,"#00000000");ctx.fillStyle=neb;ctx.fillRect(0,0,W,H);
 for(const star of state.stars){
  if(state.phase==="playing")star.y=(star.y+star.speed*dt)%H;
  ctx.globalAlpha=clamp(star.r*.4,.12,.95);ctx.fillStyle="#ffffff";ctx.fillRect(star.x,star.y,star.r,star.r);
 }
 ctx.globalAlpha=1;
 ctx.strokeStyle=world.color+"23";ctx.lineWidth=.8;
 for(let col=-6;col<=6;col++){ctx.beginPath();ctx.moveTo(210+col*8,120);ctx.lineTo(210+col*100,H);ctx.stroke();}
 for(let y=H-90;y>100;y-=95){ctx.beginPath();ctx.moveTo(0,y);ctx.lineTo(W,y);ctx.stroke();}
 for(const hazard of state.hazards){
  ctx.save();ctx.translate(hazard.x,hazard.y);ctx.rotate(hazard.angle);
  const color=hazard.kind==="crystal"?"#88ffe7":hazard.kind==="crate"?"#ffd08b":"#a9adcb";
  ctx.fillStyle=hazard.kind==="rock"?"#585c7f":color;ctx.strokeStyle=color;ctx.lineWidth=2;
  ctx.shadowColor=color;ctx.shadowBlur=reduced?0:12;ctx.beginPath();
  const sides=hazard.kind==="crystal"?4:hazard.kind==="crate"?4:8;
  for(let i=0;i<sides;i++){const a=i*2*Math.PI/sides,rr=hazard.r*(hazard.kind==="rock"?1+.12*Math.sin(i*4):1);
   i?ctx.lineTo(Math.cos(a)*rr,Math.sin(a)*rr):ctx.moveTo(Math.cos(a)*rr,Math.sin(a)*rr);}
  ctx.closePath();ctx.fill();ctx.stroke();
  if(hazard.kind==="crate"){ctx.rotate(-hazard.angle);ctx.textAlign="center";ctx.fillStyle="#192039";ctx.font="bold 16px sans-serif";ctx.fillText("?",0,5);}
  ctx.restore();
 }
 for(const d of state.drops){
  ctx.save();ctx.translate(d.x,d.y);ctx.rotate(state.t*1.1);ctx.shadowBlur=reduced?0:16;ctx.shadowColor=POWERUPS[d.kind].color;
  ctx.fillStyle=POWERUPS[d.kind].color;ctx.beginPath();for(let i=0;i<6;i++){let a=i*Math.PI/3;i?ctx.lineTo(Math.cos(a)*d.r,Math.sin(a)*d.r):ctx.moveTo(Math.cos(a)*d.r,Math.sin(a)*d.r);}ctx.closePath();ctx.fill();
  ctx.fillStyle="#111c2c";ctx.rotate(-state.t*1.1);ctx.textAlign="center";ctx.textBaseline="middle";ctx.font="bold 11px sans-serif";ctx.fillText(POWERUPS[d.kind].icon,0,1);ctx.restore();
 }
 for(const e of state.enemies)drawEnemy(e);
 for(const s of state.bullets){
  ctx.fillStyle=s.mode==="triple"?"#ffe8a2":"#8ffff0";ctx.shadowColor=ctx.fillStyle;ctx.shadowBlur=reduced?0:9;
  ctx.save();ctx.translate(s.x,s.y);ctx.rotate(Math.atan2(s.vx,-s.vy));
  ctx.fillRect(-2,-11,4,state.weaponLevel>=5?19:15);ctx.restore();
 }
 for(const beam of state.beams){
  ctx.save();ctx.globalAlpha=Math.min(1,beam.life*8);ctx.strokeStyle="#af98ff";ctx.lineWidth=2.3;
  ctx.shadowColor="#e0b2ff";ctx.shadowBlur=reduced?0:17;ctx.beginPath();ctx.moveTo(beam.x,beam.y);
  const segments=7;
  for(let i=1;i<segments;i++){const t=i/segments;ctx.lineTo(beam.x+(beam.tx-beam.x)*t+(reduced?0:Math.sin(t*65+state.t*40)*10),beam.y+(beam.ty-beam.y)*t);}
  ctx.lineTo(beam.tx,beam.ty);ctx.stroke();ctx.restore();
 }
 if(state.phase==="playing")state.beams=state.beams.filter(beam=>(beam.life-=dt)>0);
 ctx.shadowBlur=0;
 for(const b of state.hostile){ctx.fillStyle=b.kind==="boss"?"#ff7fae":"#ffa46f";ctx.beginPath();ctx.arc(b.x,b.y,b.r,0,Math.PI*2);ctx.fill();}
 drawShip(state.player.x,state.player.y,state.player.invuln);
 for(const p of state.particles){p.x+=p.vx*dt;p.y+=p.vy*dt;p.l-=dt;ctx.globalAlpha=clamp(p.l*1.7,0,1);ctx.fillStyle=p.color;ctx.beginPath();ctx.arc(p.x,p.y,p.r,0,Math.PI*2);ctx.fill();}
 ctx.globalAlpha=1;state.particles=state.particles.filter(p=>p.l>0);
 for(const txt of state.texts){txt.y-=23*dt;txt.life-=dt;ctx.globalAlpha=clamp(txt.life,0,1);ctx.fillStyle=txt.color;ctx.textAlign="center";ctx.font="bold 16px sans-serif";ctx.fillText(txt.text,txt.x,txt.y);}
 ctx.globalAlpha=1;state.texts=state.texts.filter(t=>t.life>0);
 if(state.flash>0){ctx.fillStyle="#ff538a"+(state.flash>.22?"44":"1c");ctx.fillRect(0,0,W,H);}
 if(state.phase!=="playing"&&state.phase!=="paused"){ctx.fillStyle="#060f2266";ctx.fillRect(0,0,W,H);}
}
function loop(now){
 const dt=clamp((now-(state.last||now))/1000,0,.04);state.last=now;
 if(state.phase==="playing")update(dt);
 render(state.phase==="playing"?dt:.011);
 frame=requestAnimationFrame(loop);
}
function controls(){
 function held(id,key){
  const el=$(id);el.addEventListener("pointerdown",e=>{e.preventDefault();el.setPointerCapture(e.pointerId);state.buttons[key]=true;});
  for(const type of ["pointerup","pointercancel","lostpointercapture"])el.addEventListener(type,()=>state.buttons[key]=false);
 }
 held("move-left","left");held("move-right","right");held("fire-button","fire");
 $("nova-button").addEventListener("click",bomb);
 ui.ring.addEventListener("click",activateRing);
 for(const mode of Object.keys(WEAPONS))$("weapon-"+mode).addEventListener("click",()=>selectWeapon(mode));
 canvas.addEventListener("pointerdown",e=>{
  if(state.phase!=="playing")return;
  canvas.setPointerCapture(e.pointerId);
  state.pointer=pointerX(e);
 });
 canvas.addEventListener("pointermove",e=>{
  if(state.phase!=="playing")return;
  if(e.pointerType==="mouse"||canvas.hasPointerCapture(e.pointerId)){
   state.pointer=pointerX(e);
  }
 });
 canvas.addEventListener("pointerup",()=>state.pointer=null);
 canvas.addEventListener("pointercancel",()=>state.pointer=null);
 canvas.addEventListener("pointerleave",e=>{if(e.pointerType==="mouse")state.pointer=null;});
 window.addEventListener("keydown",e=>{
  if(["INPUT","TEXTAREA"].includes(document.activeElement?.tagName))return;
  const k=e.key.toLowerCase();
  if(["arrowleft","arrowright"," ","b","r","1","2","3"].includes(k))e.preventDefault();
  if(k==="b"&&!e.repeat)bomb();
   if(k==="r"&&!e.repeat)activateRing();
   if(["1","2","3"].includes(k)&&!e.repeat)selectWeapon(({1:"laser",2:"triple",3:"lightning"})[k]);
  if((k==="p"||k==="escape")&&!e.repeat)pause();
  state.keys.add(k);
 });
 window.addEventListener("keyup",e=>state.keys.delete(e.key.toLowerCase()));
 window.addEventListener("blur",()=>{state.keys.clear();state.buttons={left:false,right:false,fire:false};if(state.phase==="playing")pause(true);});
 document.addEventListener("visibilitychange",()=>{if(document.hidden&&state.phase==="playing")pause(true);});
 ui.launch.addEventListener("click",start);$("choose-stage-button").addEventListener("click",()=>{$("levels").scrollIntoView({behavior:reduced?"instant":"smooth"});});
 $("resume-button").addEventListener("click",()=>pause());$("restart-button").addEventListener("click",start);$("retry-button").addEventListener("click",start);
 $("exit-button").addEventListener("click",quit);$("result-map-button").addEventListener("click",()=>{quit();$("levels").scrollIntoView({behavior:reduced?"instant":"smooth"});});
 ui.next.addEventListener("click",()=>{selectStage(Math.min(LEVEL_COUNT,state.level+1));start();});
 $("pause-button").addEventListener("click",()=>pause());
 $("fullscreen-button").addEventListener("click",async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else await ui.field.requestFullscreen();}catch{toast("Trình duyệt không hỗ trợ toàn màn hình.");}});
 ui.auto.checked=settings.auto;ui.auto.addEventListener("change",()=>{settings.auto=ui.auto.checked;writeSettings();});
 ui.sound.setAttribute("aria-pressed",String(settings.sound));ui.sound.textContent=settings.sound?"♫ Âm thanh: BẬT":"♫ Âm thanh: TẮT";
 ui.sound.addEventListener("click",()=>{settings.sound=!settings.sound;ui.sound.setAttribute("aria-pressed",String(settings.sound));ui.sound.textContent=settings.sound?"♫ Âm thanh: BẬT":"♫ Âm thanh: TẮT";writeSettings();if(settings.sound)sound(590,.1);});
 const dialog=$("help-dialog");$("help-button").addEventListener("click",()=>dialog.showModal());$("help-close").addEventListener("click",()=>dialog.close());$("help-done").addEventListener("click",()=>dialog.close());
}
controls();selectStage(progress.unlocked);selectWeapon(settings.weapon);upgradeView();frame=requestAnimationFrame(loop);
// Read-only snapshot for automated black-box browser QA, never a ranked scoreboard API.
window.neonCampaignDebug=()=>({phase:state.phase,level:state.level,wave:state.wave,shots:state.shots,kills:state.kills,
 enemyCount:state.enemies.length,bulletCount:state.bullets.length,coins:progress.coins,lives:state.player.lives,
 hp:state.player.hp,maxHp:state.player.maxHp,ship:progress.selectedShip,color:progress.selectedColor,
 weapon:state.weapon,weaponLevel:state.weaponLevel,ringActive:state.ringActive,ringCooldown:state.ringCooldown,
 hazardCount:state.hazards.length,fallingDestroyed:state.fallenHits,lightningCount:state.beams.length});
