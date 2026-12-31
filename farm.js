import {WORLDS,ENEMIES,WEAPONS,MAX_WEAPON_LEVEL,POWERUPS,clamp,weaponDamage,weaponCooldown,UPGRADES,circleHit} from "./shooter-core.mjs";
import {SHIPS,COLORS,SKILLS,HANGAR_KEY,loadHangar,saveHangar,transact,equip,owns,shopCost,selectedShip,selectedColor,pilotSpecs,hasSkill,haForKill,awardHa,recordFarm} from "./hangar-core.mjs";
import {FARM_MAP,MAX_FARM_FOES,MAX_FARM_BULLETS,MAX_FARM_DROPS,DROP_TYPES,FARM_FOES,waveAt,isBossWave,foePlan,bossPlan,bossWavesBetween,bossFiringAngles,hurtAmount,dropPlan} from "./farm-core.mjs";

const $=id=>document.getElementById(id),W=420,H=700,canvas=$("farm-canvas"),ctx=canvas.getContext("2d");
if(!ctx)throw Error("Canvas 2D is required");
const reduce=matchMedia("(prefers-reduced-motion: reduce)").matches;
const rand=(a,b)=>a+Math.random()*(b-a);
let profile=loadHangar(localStorage),noticeTimer=0;
const ui={balance:$("ha-balance"),shopBalance:$("shop-balance"),hp:$("hp-label"),hpFill:$("hp-fill"),hpTrack:$("hp-track"),
 wave:$("wave-label"),kills:$("kill-label"),score:$("score-label"),earned:$("earned-label"),gun:$("weapon-level"),
 boss:$("boss-hud"),bossFill:$("boss-fill"),bossHp:$("boss-hp"),bossName:$("boss-name"),
 notice:$("notice"),gameStatus:$("game-status"),start:$("start-overlay"),pause:$("pause-overlay"),result:$("result-overlay"),
 fire:$("fire-button"),ring:$("ring-button"),nova:$("nova-button"),autofire:$("autofire"),shopGrid:$("shop-grid")};
const state={
 phase:"menu",t:0,wave:1,kills:0,score:0,haEarned:0,bosses:0,combo:0,lastKill:-99,
 shipX:W/2,shipY:H-90,hp:100,maxHp:100,invuln:0,shield:0,ringUntil:0,ringReady:0,
 weapon:"laser",gunLevel:1,rapidUntil:0,spreadUntil:0,overdriveUntil:0,
 fireWait:0,nova:2,foes:[],shots:[],enemyShots:[],drops:[],hazards:[],beams:[],particles:[],stars:Array.from({length:100},()=>({x:rand(0,W),y:rand(0,H),r:rand(.5,2),speed:rand(10,48)})),
 spawnWait:0,lootWait:0,bossWaves:new Set(),pendingBossWaves:[],keys:new Set(),hold:{left:false,right:false,fire:false},
 touchX:null,lastFrame:0,hudWait:0,shopTab:"ship",shotsFired:0,shotsHit:0,shipSpecs:null
};
let audio=null;
function playTone(f=570){
 try{
  const raw=localStorage.getItem("neon-ha-sound");
  if(raw!=="true")return;
  const AC=window.AudioContext||window.webkitAudioContext;
  if(!AC)return;
  audio??=new AC();
  if(audio.state==="suspended")audio.resume();
  const now=audio.currentTime,osc=audio.createOscillator(),gain=audio.createGain();
  osc.type="triangle";osc.frequency.value=f;gain.gain.setValueAtTime(.026,now);gain.gain.exponentialRampToValueAtTime(.001,now+.1);
  osc.connect(gain).connect(audio.destination);osc.start(now);osc.stop(now+.1);
 }catch{}
}
function persist(){saveHangar(localStorage,profile);}
function notice(text){
 ui.notice.textContent=text;ui.notice.classList.remove("hidden");
 clearTimeout(noticeTimer);noticeTimer=setTimeout(()=>ui.notice.classList.add("hidden"),2400);
}
function sparks(x,y,color,n=12){
 if(reduce)return;
 for(let i=0;i<n;i++){
  const a=rand(0,Math.PI*2),sp=rand(20,145);
  state.particles.push({x,y,vx:Math.cos(a)*sp,vy:Math.sin(a)*sp,life:rand(.15,.8),r:rand(1,3),color});
 }
 if(state.particles.length>160)state.particles.splice(0,state.particles.length-160);
}
function credit(amount,reason=""){
 if(amount<=0)return;
 profile=awardHa(profile,amount);state.haEarned+=amount;persist();
 ui.balance.textContent="◇ "+profile.coins.toLocaleString("vi-VN")+" HA";
 ui.shopBalance.textContent=ui.balance.textContent;
 if(reason)notice("+"+amount+" HA · "+reason);
}
function renderRecords(){
 $("best-wave").textContent=profile.farm.bestWave;
 $("best-kills").textContent=profile.farm.bestKills;
 $("total-bosses").textContent=profile.farm.totalBosses;
 $("total-earned").textContent=profile.totalHaEarned.toLocaleString("vi-VN")+" HA";
}
function renderProfile(){
 const ship=selectedShip(profile),color=selectedColor(profile),spec=pilotSpecs(profile);
 $("selected-ship").textContent=ship.name;
 $("selected-paint").textContent="Sơn "+color.name;
 const preview=$("ship-preview");preview.style.color=color.hex;
 preview.textContent={dart:"▲",swept:"◆",shield:"⬡",needle:"➤"}[ship.shape]||"▲";
 $("spec-hp").textContent=spec.maxHp;
 $("spec-speed").textContent=spec.speed;
 $("spec-damage").textContent="+"+spec.damage;
 $("start-ship").textContent=ship.name.toUpperCase()+" · "+spec.maxHp+" HP";
 renderRecords();
 ui.balance.textContent="◇ "+profile.coins.toLocaleString("vi-VN")+" HA";
 ui.shopBalance.textContent=ui.balance.textContent;
}
function renderShop(){
 const cat=state.shopTab;
 for(const btn of document.querySelectorAll("#shop-tabs button")){
  const selected=btn.dataset.tab===cat;btn.classList.toggle("selected",selected);btn.setAttribute("aria-pressed",String(selected));
 }
 const items={ship:SHIPS,color:COLORS,skill:SKILLS,upgrade:UPGRADES}[cat];
 ui.shopGrid.replaceChildren();
 for(const item of items){
  const owned=cat==="upgrade"?(profile.upgrades[item.id]||0)>=item.max:owns(profile,cat,item.id);
  const selected=cat==="ship"?profile.selectedShip===item.id:cat==="color"?profile.selectedColor===item.id:false;
  const price=shopCost(profile,cat,item.id);
  const card=document.createElement("article");card.className="item-card";
  const icon=document.createElement("div");icon.className="item-badge";
  icon.style.setProperty("--color",cat==="color"?item.hex:cat==="skill"?"#bca6ff":cat==="upgrade"?"#ffd693":"#7ffce0");
  icon.textContent=cat==="ship"?({dart:"▲",swept:"◆",shield:"⬡",needle:"➤"}[item.shape]):cat==="color"?"◆":cat==="skill"?item.icon:({cannon:"⚡",armor:"♥",engine:"➤",magnet:"◇"}[item.id]);
  const title=document.createElement("h3");title.textContent=item.name;
  const desc=document.createElement("p");desc.textContent=item.desc|| (cat==="color"?"Màu sơn vĩnh viễn cho mọi tàu.":cat==="upgrade"?(["cannon","armor","engine","magnet"].includes(item.id)?{cannon:"Tăng sát thương và cấp đạn khởi đầu.",armor:"Tăng máu tối đa.",engine:"Tăng tốc độ phi thuyền.",magnet:"Tăng phạm vi nhặt vật phẩm."}[item.id]:"Nâng cấp vĩnh viễn."):"");
  const meta=document.createElement("div");meta.className="item-meta";
  meta.textContent=cat==="ship"?"HP "+item.hp+" · SPD "+item.speed+" · DMG +"+item.damage:
   cat==="upgrade"?"CẤP "+(profile.upgrades[item.id]||0)+" / "+item.max:
   cat==="color"?item.hex.toUpperCase():"KỸ NĂNG TỰ ĐỘNG";
  const button=document.createElement("button");button.type="button";button.dataset.shopKind=cat;button.dataset.shopId=item.id;
  if(selected){button.textContent="✓ ĐANG TRANG BỊ";button.disabled=true;button.classList.add("owned");}
  else if(owned){
   button.textContent=cat==="ship"||cat==="color"?"TRANG BỊ":"✓ ĐÃ SỞ HỮU";
   button.classList.add("owned");button.disabled=cat==="skill"||cat==="upgrade";
  }else{
   button.textContent="◇ "+price+" HA · MUA";
   button.disabled=profile.coins<price;
  }
  button.addEventListener("click",()=>buyShop(cat,item.id));
  card.append(icon,title,desc,meta,button);ui.shopGrid.append(card);
 }
}
function buyShop(kind,id){
 if(state.phase==="playing"||state.phase==="paused"){notice("Tạm thời không thể mua hoặc đổi tàu trong trận.");return;}
 const answer=owns(profile,kind,id)?equip(profile,kind,id):transact(profile,kind,id);
 if(!answer.ok){$("shop-feedback").textContent=answer.error;return;}
 profile=answer.profile;persist();
 const chosen={ship:SHIPS,color:COLORS,skill:SKILLS,upgrade:UPGRADES}[kind].find(x=>x.id===id);
 const message=answer.cost===undefined?"Đã trang bị ":"Đã mua ";
 $("shop-feedback").textContent=message+chosen.name+(answer.cost===undefined?"":" · -"+answer.cost+" HA");
 renderProfile();renderShop();playTone(800);
}
function setPanels(which){
 ui.start.classList.toggle("hidden",which!=="start");
 ui.pause.classList.toggle("hidden",which!=="pause");
 ui.result.classList.toggle("hidden",which!=="result");
}
function updateHud(){
 ui.wave.textContent=String(state.wave).padStart(2,"0");
 ui.kills.textContent=state.kills;
 ui.score.textContent=String(Math.floor(state.score)).padStart(6,"0");
 ui.earned.textContent="+"+state.haEarned.toLocaleString("vi-VN")+" HA";
 ui.gun.textContent=(state.weapon==="lightning"?"SÉT":state.weapon==="triple"?"3 TIA":"LASER")+" "+state.gunLevel+"/7";
 ui.hp.textContent=Math.max(0,Math.ceil(state.hp))+" / "+state.maxHp+" HP";
 ui.hpFill.style.width=clamp(state.hp/state.maxHp*100,0,100)+"%";
 ui.hpTrack.setAttribute("aria-valuemax",String(state.maxHp));
 ui.hpTrack.setAttribute("aria-valuenow",String(Math.ceil(state.hp)));
 ui.hpFill.style.background=state.hp/state.maxHp<=.3?"linear-gradient(90deg,#c43d65,#ff8b86)":"linear-gradient(90deg,#4acd8f,#a2ffbe)";
 ui.nova.textContent="✷ NOVA ×"+state.nova;
 ui.ring.disabled=state.phase!=="playing"||state.ringUntil>state.t||state.ringReady>state.t;
 ui.ring.textContent=state.ringUntil>state.t?"◯ "+Math.ceil(state.ringUntil-state.t)+"s":
  state.ringReady>state.t?"◯ HỒI "+Math.ceil(state.ringReady-state.t)+"s":"◯ VÒNG";
 const boss=state.foes.find(x=>x.kind==="boss");
 ui.boss.classList.toggle("hidden",!boss);
 if(boss){
  ui.bossFill.style.width=clamp(boss.hp/boss.maxHp*100,0,100)+"%";
  ui.bossHp.textContent=Math.ceil(boss.hp/boss.maxHp*100)+"%";
  ui.bossName.textContent="ĐẠI QUÁI · WAVE "+(boss.wave||state.wave);
 }
}
function changeGun(mode){
 if(!WEAPONS[mode])return;
 state.weapon=mode;
 for(const name of ["laser","triple","lightning"]){
  const btn=$("weapon-"+name);
  btn.classList.toggle("selected",name===mode);btn.setAttribute("aria-pressed",String(name===mode));
 }
 updateHud();
}
function reset(){
 const stats=pilotSpecs(profile);
 state.shipSpecs=stats;state.phase="playing";state.t=0;state.wave=1;state.kills=0;state.score=0;
 state.haEarned=0;state.bosses=0;state.combo=0;state.lastKill=-99;
 state.shipX=W/2;state.shipY=H-90;state.hp=stats.maxHp;state.maxHp=stats.maxHp;
 state.invuln=1.5;state.shield=0;state.ringUntil=0;state.ringReady=0;state.weapon="laser";
 state.gunLevel=Math.min(MAX_WEAPON_LEVEL,1+(profile.upgrades.cannon||0));state.nova=2;
 state.fireWait=0;state.rapidUntil=state.spreadUntil=state.overdriveUntil=0;
 state.foes=[];state.shots=[];state.enemyShots=[];state.drops=[];state.hazards=[];state.beams=[];state.particles=[];
 state.spawnWait=.7;state.lootWait=2.9;state.bossWaves=new Set();state.pendingBossWaves=[];state.keys.clear();state.touchX=null;
 state.hold={left:false,right:false,fire:false};state.shotsFired=0;state.shotsHit=0;state.hudWait=0;
 changeGun("laser");ui.gameStatus.textContent="● ĐANG CÀY HA";setPanels(null);updateHud();playTone(640);
}
function pause(){
 if(state.phase==="playing"){
  state.phase="paused";setPanels("pause");ui.gameStatus.textContent="Ⅱ TẠM DỪNG";updateHud();return;
 }
 if(state.phase==="paused"){
  state.phase="playing";setPanels(null);ui.gameStatus.textContent="● ĐANG CÀY HA";
  state.lastFrame=performance.now();updateHud();
 }
}
function finish(){
 if(state.phase!=="playing"&&state.phase!=="paused")return;
 state.phase="result";state.keys.clear();state.touchX=null;state.hold={left:false,right:false,fire:false};
 profile=recordFarm(profile,{wave:state.wave,kills:state.kills,score:state.score,bosses:state.bosses});
 persist();renderProfile();renderShop();
 setPanels("result");ui.gameStatus.textContent="◆ KẾT THÚC";
 $("result-title").textContent=state.hp<=0?"PHI THUYỀN ĐÃ HẠ CÁNH":"HOÀN TẤT LƯỢT CÀY";
 $("result-note").textContent="Xu HA kiếm được đã vào ví và không mất khi thua. Đổi tàu, sơn hoặc nâng cấp trước lượt tiếp.";
 const stats=[["+"+state.haEarned+" HA","XU KIẾM"],[state.kills,"QUÁI ĐÃ HẠ"],["WAVE "+state.wave,"ĐỢT CAO NHẤT"],[state.bosses,"BOSS ĐÃ HẠ"],[state.score.toLocaleString("vi-VN"),"TỔNG ĐIỂM"],[Math.ceil(state.hp),"HP CÒN"]];
 const root=$("result-stats");root.replaceChildren();
 for(const [value,label] of stats){
  const box=document.createElement("div"),a=document.createElement("strong"),b=document.createElement("span");
  a.textContent=value;b.textContent=label;box.append(a,b);root.append(box);
 }
 updateHud();
}
function harm(amount,source="foe"){
 if(state.phase!=="playing"||state.invuln>0||state.ringUntil>state.t)return;
 if(state.shield>0){state.shield--;state.invuln=.85;notice("⬡ Khiên đã chặn sát thương");return;}
 const taken=clamp(Math.floor(amount),1,29);
 state.hp=Math.max(0,state.hp-taken);state.invuln=.95;state.combo=0;
 sparks(state.shipX,state.shipY,"#ff83ab",20);
 notice("-"+taken+" HP · Tránh đạn và dùng vòng an toàn!");
 if(state.hp<=0)finish();
 updateHud();
}
function activateRing(){
 if(state.phase!=="playing"||state.ringUntil>state.t||state.ringReady>state.t)return false;
 const cooldown=25*state.shipSpecs.ringCooldownMultiplier;
 state.ringUntil=state.t+5;state.ringReady=state.t+cooldown;
 state.enemyShots=state.enemyShots.filter(x=>Math.hypot(x.x-state.shipX,x.y-state.shipY)>100);
 sparks(state.shipX,state.shipY,"#a3c8ff",30);
 notice("◯ Vòng an toàn 5 giây");updateHud();return true;
}
function nova(){
 if(state.phase!=="playing"||state.nova<=0)return;
 state.nova--;state.enemyShots=[];
 for(const e of [...state.foes])damageEnemy(e,e.kind==="boss"?28:100);
 for(const h of [...state.hazards])hitHazard(h,100);
 sparks(state.shipX,state.shipY,"#ddb7ff",45);
 notice("✷ NOVA · DỌN ĐẠN VÀ QUÁI");updateHud();
}
function spawnDrop(y=-25){
 if(state.drops.length>=MAX_FARM_DROPS)return;
 const type=dropPlan(state.wave);
 state.drops.push({kind:type,x:rand(25,W-25),y,r:13,vy:rand(52,90),age:0,id:Math.random()});
}
function spawnHazard(kind=null){
 if(state.hazards.length>=15)return;
 const types=["rock","rock","crystal","crate"],chosen=kind||types[Math.floor(Math.random()*types.length)];
 state.hazards.push({kind:chosen,x:rand(32,W-32),y:-28,r:chosen==="rock"?22:16,
  hp:chosen==="rock"?Math.ceil(3+state.wave*.16):chosen==="crate"?2:1,
  speed:rand(58,100)*(1+Math.min(1.2,state.wave*.025)),rot:rand(0,7)});
}
function spawnEnemy(kind=null,wave=state.wave){
 if(state.foes.length>=MAX_FARM_FOES)return false;
 const plan=kind==="boss"?bossPlan(wave):foePlan(wave);
 const x=kind==="boss"?W/2:rand(45,W-45),base=ENEMIES[plan.kind];
 state.foes.push({kind:plan.kind,x,y:-65,r:kind==="boss"?plan.r:base.r,home:x,target:kind==="boss"?120:rand(98,205),
  hp:plan.hp,maxHp:plan.hp,speed:plan.speed,age:0,fire:rand(.7,2.4),
  phase:rand(0,7),points:base.points,id:Math.random(),rage:false,wave:kind==="boss"?wave:null});
 if(kind==="boss")notice("👑 BOSS WAVE "+wave+" · MÁU "+plan.hp);
 return true;
}
function destroyHazard(obj){
 const i=state.hazards.indexOf(obj);if(i<0)return;
 state.hazards.splice(i,1);sparks(obj.x,obj.y,"#e9d09c",16);
 state.score+=obj.kind==="rock"?40:obj.kind==="crystal"?50:60;
 const reward=haForKill(obj.kind,state.wave,profile);credit(reward);
 if(obj.kind==="crate")spawnDrop(obj.y);
}
function hitHazard(obj,damage){
 obj.hp-=damage;if(obj.hp<=0)destroyHazard(obj);
}
function killReward(enemy){
 state.kills++;state.combo=state.t-state.lastKill<4?state.combo+1:1;state.lastKill=state.t;
 const value=enemy.points+Math.min(20,state.combo)*3;
 state.score+=value;
 const reward=haForKill(enemy.kind,state.wave,profile)+Math.min(12,Math.floor(state.combo/4));
 credit(reward,enemy.kind==="boss"?"HẠ ĐẠI QUÁI":"HẠ QUÁI");
 if(enemy.kind==="boss"){state.bosses++;credit(75+state.wave*3,"THƯỞNG SĂN BOSS");}
 if(state.kills%10===0){credit(20+state.wave*2,"THÀNH TÍCH 10 QUÁI");}
 if(state.kills%7===0&&state.gunLevel<MAX_WEAPON_LEVEL){state.gunLevel++;notice("⚡ NÂNG CẤP ĐẠN · LEVEL "+state.gunLevel);}
 if(hasSkill(profile,"regenerator")&&state.kills%10===0)state.hp=Math.min(state.maxHp,state.hp+6);
 if(enemy.kind==="boss")for(let i=0;i<2;i++)spawnDrop(enemy.y+10);
 else if(Math.random()<.14)spawnDrop(enemy.y);
}
function damageEnemy(enemy,amount){
 if(!state.foes.includes(enemy))return;
 const bossMul=enemy.kind==="boss"?state.shipSpecs.bossMultiplier:1;
 enemy.hp-=Math.max(1,Math.round(amount*bossMul));
 if(enemy.hp>0){sparks(enemy.x,enemy.y,"#e4a7ff",2);return;}
 state.foes.splice(state.foes.indexOf(enemy),1);
 sparks(enemy.x,enemy.y,enemy.kind==="boss"?"#ffa4c7":ENEMIES[enemy.kind].color,enemy.kind==="boss"?42:15);
 killReward(enemy);
}
function collectDrop(obj){
 const i=state.drops.indexOf(obj);if(i<0)return;
 state.drops.splice(i,1);sparks(obj.x,obj.y,"#aaffdc",12);playTone(800);
 switch(obj.kind){
  case "ha":credit(25+state.wave*2,"XU HA RƠI");break;
  case "health":state.hp=Math.min(state.maxHp,state.hp+25);notice("✚ +25 HP");break;
  case "shield":state.shield=Math.min(3,state.shield+1);notice("⬡ +1 khiên");break;
  case "laser":case "triple":case "lightning":changeGun(obj.kind);notice("ĐÃ NHẶT ĐẠN "+obj.kind.toUpperCase());break;
  case "weapon":state.gunLevel=Math.min(MAX_WEAPON_LEVEL,state.gunLevel+1);notice("⚡ VŨ KHÍ LEVEL "+state.gunLevel);break;
  case "ring":state.ringUntil=Math.max(state.ringUntil,state.t+5);state.ringReady=Math.max(state.ringReady,state.t+5);notice("◯ KHIÊN AN TOÀN");break;
  case "nova":state.nova=Math.min(5,state.nova+1);notice("✷ +1 NOVA");break;
  case "rapid":state.rapidUntil=state.t+12;notice("⚡ BẮN NHANH 12s");break;
 }
 updateHud();
}
function fireShot(){
 const mode=state.weapon,level=state.gunLevel;
 const damage=weaponDamage(mode,level,state.overdriveUntil>state.t)+state.shipSpecs.damage;
 if(mode==="lightning"){
  const all=[
   ...state.foes.map(v=>({v,kind:"foe"})),
   ...state.hazards.map(v=>({v,kind:"rock"})),
   ...state.drops.map(v=>({v,kind:"drop"})),
   ...state.enemyShots.map(v=>({v,kind:"bullet"}))
  ];
  let x=state.shipX,y=state.shipY-15;
  for(let n=0;n<1+Math.floor(level/3);n++){
   let choice=null,closest=n===0?550:190;
   for(const item of all){const d=Math.hypot(item.v.x-x,item.v.y-y);if(d<closest){closest=d;choice=item;}}
   if(!choice)break;
   all.splice(all.indexOf(choice),1);
   const target=choice.v;
   state.beams.push({x,y,tx:target.x,ty:target.y,life:.19});x=target.x;y=target.y;
   if(choice.kind==="foe")damageEnemy(target,damage+1);
   if(choice.kind==="rock")hitHazard(target,damage+1);
   if(choice.kind==="drop")collectDrop(target);
   if(choice.kind==="bullet"){const ix=state.enemyShots.indexOf(target);if(ix>=0)state.enemyShots.splice(ix,1);}
   state.shotsHit++;
  }
  if(!state.beams.length)state.beams.push({x:state.shipX,y:state.shipY-15,tx:state.shipX,ty:0,life:.1});
 }else{
  for(const vx of mode==="triple"||state.spreadUntil>state.t?[-155,0,155]:[0]){
   if(state.shots.length>=MAX_FARM_BULLETS)break;
   state.shots.push({x:state.shipX,y:state.shipY-23,vx,vy:-500-level*10,r:4.5,damage,mode});
  }
 }
 state.shotsFired++;
 state.fireWait=weaponCooldown(mode,level,state.rapidUntil>state.t)*state.shipSpecs.shotCooldownMultiplier;
 if(state.shotsFired%5===0)playTone(mode==="lightning"?360:780);
}
function enemyFire(enemy){
 if(state.enemyShots.length>MAX_FARM_BULLETS-14)return;
 const speed=130+Math.min(100,state.wave*2.2);
 if(enemy.kind==="boss"){
  for(const angle of bossFiringAngles(enemy.wave||state.wave,enemy.rage,enemy.age)){
   state.enemyShots.push({x:enemy.x,y:enemy.y+enemy.r,vx:Math.cos(angle)*speed,vy:Math.sin(angle)*speed,r:5,boss:true,wave:enemy.wave});
  }
 }else{
  const dx=state.shipX-enemy.x,dy=state.shipY-enemy.y,d=Math.max(1,Math.hypot(dx,dy));
  const lanes=enemy.kind==="turret"?[-37,0,37]:[0];
  for(const offset of lanes)state.enemyShots.push({x:enemy.x,y:enemy.y+enemy.r,vx:dx/d*speed+offset,vy:dy/d*speed,r:4.5,boss:false});
 }
}
function step(dt){
 if(state.phase!=="playing")return;
 state.t+=dt;state.invuln=Math.max(0,state.invuln-dt);state.fireWait=Math.max(0,state.fireWait-dt);
 const nextWave=waveAt(state.t,state.kills);
 if(nextWave>state.wave){
  for(const bossWave of bossWavesBetween(state.wave,nextWave)){
   if(!state.bossWaves.has(bossWave)){
    state.bossWaves.add(bossWave);
    state.pendingBossWaves.push(bossWave);
   }
  }
  state.wave=nextWave;
  notice("WAVE "+state.wave+" · QUÁI MẠNH HƠN · XU NHIỀU HƠN");
 }
 // Boss waves are queued, not discarded by fast advancement or a full enemy field.
 if(state.pendingBossWaves.length&&!state.foes.some(foe=>foe.kind==="boss")){
  if(state.foes.length>=MAX_FARM_FOES){
   const ordinary=state.foes.findIndex(foe=>foe.kind!=="boss");
   if(ordinary>=0)state.foes.splice(ordinary,1);
  }
  if(spawnEnemy("boss",state.pendingBossWaves[0]))state.pendingBossWaves.shift();
 }
 state.lootWait-=dt;
 if(state.lootWait<=0){
  if(Math.random()<.5)spawnHazard();else spawnDrop();
  state.lootWait=rand(3,6)*Math.max(.7,1-state.wave*.004);
 }
 state.spawnWait-=dt;
 if(state.spawnWait<=0){
  if(state.foes.length<MAX_FARM_FOES)spawnEnemy();
  state.spawnWait=clamp(rand(.65,1.5)/(1+state.wave*.03),.3,1.5);
 }
 const left=state.keys.has("a")||state.keys.has("arrowleft")||state.hold.left;
 const right=state.keys.has("d")||state.keys.has("arrowright")||state.hold.right;
 if(left!==right)state.shipX+=(left?-1:1)*state.shipSpecs.speed*dt;
 else if(state.touchX!==null)state.shipX+=(state.touchX-state.shipX)*Math.min(1,dt*15);
 state.shipX=clamp(state.shipX,23,W-23);
 if((ui.autofire.checked||state.hold.fire||state.keys.has(" "))&&state.fireWait<=0)fireShot();
 for(const foe of [...state.foes]){
  foe.age+=dt;foe.fire-=dt;
  if(foe.y<foe.target)foe.y+=Math.min(foe.target-foe.y,foe.speed*dt*2.5);
  else{
   const width=foe.kind==="boss"?118:foe.kind==="phantom"?125:foe.kind==="zig"?75:30;
   foe.x=clamp(foe.home+Math.sin(foe.age*(foe.kind==="phantom"?2:1.1)+foe.phase)*width,foe.r+8,W-foe.r-8);
   if(foe.kind==="diver")foe.y+=foe.speed*dt*.8;
   if(foe.kind==="boss"&&!foe.rage&&foe.hp<foe.maxHp*.5){
    foe.rage=true;notice("⚠ BOSS CUỒNG NỘ! ĐẠN DÀY HƠN!");
   }
   if(foe.fire<=0){enemyFire(foe);foe.fire=(foe.kind==="boss"?1.2:ENEMIES[foe.kind].fire)*(foe.rage?.6:1)*rand(.75,1.2);}
  }
  if(foe.y>H+60){state.foes.splice(state.foes.indexOf(foe),1);continue;}
  if(Math.hypot(foe.x-state.shipX,foe.y-state.shipY)<foe.r+14){
   harm(hurtAmount(foe.wave||state.wave,foe.kind==="boss"));if(foe.kind!=="boss")damageEnemy(foe,999);
  }
 }
 for(const h of [...state.hazards]){
  h.y+=h.speed*dt;h.rot+=dt;
  if(h.y>H+40){state.hazards.splice(state.hazards.indexOf(h),1);continue;}
  if(Math.hypot(h.x-state.shipX,h.y-state.shipY)<h.r+13){
   if(h.kind==="rock")harm(hurtAmount(state.wave));hitHazard(h,999);
  }
 }
 for(const b of [...state.shots]){
  b.x+=b.vx*dt;b.y+=b.vy*dt;
  if(b.y<-20||b.x<-20||b.x>W+20){state.shots.splice(state.shots.indexOf(b),1);continue;}
  let hit=false;
  for(const foe of [...state.foes])if(circleHit({...b,r:b.r},{...foe,r:foe.r},0)){
   state.shots.splice(state.shots.indexOf(b),1);damageEnemy(foe,b.damage);state.shotsHit++;hit=true;break;
  }
  if(hit)continue;
  for(const h of [...state.hazards])if(circleHit(b,h,0)){
   state.shots.splice(state.shots.indexOf(b),1);hitHazard(h,b.damage);state.shotsHit++;hit=true;break;
  }
  if(hit)continue;
  for(const d of [...state.drops])if(circleHit(b,d,0)){
   state.shots.splice(state.shots.indexOf(b),1);collectDrop(d);state.shotsHit++;hit=true;break;
  }
  if(hit)continue;
  for(const hostile of [...state.enemyShots])if(circleHit(b,hostile,0)){
   state.shots.splice(state.shots.indexOf(b),1);state.enemyShots.splice(state.enemyShots.indexOf(hostile),1);
   state.score+=3;break;
  }
 }
 for(const e of [...state.enemyShots]){
  e.x+=e.vx*dt;e.y+=e.vy*dt;
  if(e.y>H+24||e.x<-25||e.x>W+25){state.enemyShots.splice(state.enemyShots.indexOf(e),1);continue;}
  if(state.ringUntil>state.t&&Math.hypot(e.x-state.shipX,e.y-state.shipY)<47){
   state.enemyShots.splice(state.enemyShots.indexOf(e),1);continue;
  }
  if(Math.hypot(e.x-state.shipX,e.y-state.shipY)<17+e.r){
   state.enemyShots.splice(state.enemyShots.indexOf(e),1);harm(hurtAmount(e.wave||state.wave,e.boss));
  }
 }
 for(const drop of [...state.drops]){
  drop.age+=dt;drop.y+=drop.vy*dt;
  if(drop.y>H+28){state.drops.splice(state.drops.indexOf(drop),1);continue;}
  if(Math.hypot(drop.x-state.shipX,drop.y-state.shipY)<state.shipSpecs.magnet){
   collectDrop(drop);
  }
 }
 if(state.hudWait<=0){updateHud();state.hudWait=.1;}else state.hudWait-=dt;
}
function drawShape(x,y,size,color,shape="dart",enemy=false){
 ctx.save();ctx.translate(x,y);if(enemy)ctx.rotate(Math.PI);
 ctx.shadowColor=color;ctx.shadowBlur=reduce?0:16;ctx.fillStyle=color;
 ctx.beginPath();
 if(shape==="shield"){for(let i=0;i<6;i++){const a=i*Math.PI/3-Math.PI/2;i?ctx.lineTo(Math.cos(a)*size,Math.sin(a)*size):ctx.moveTo(Math.cos(a)*size,Math.sin(a)*size);}}
 else if(shape==="swept"){ctx.moveTo(0,-size*1.5);ctx.lineTo(size*1.4,size);ctx.lineTo(0,size*.4);ctx.lineTo(-size*1.4,size);}
 else if(shape==="needle"){ctx.moveTo(0,-size*1.7);ctx.lineTo(size*.8,size);ctx.lineTo(0,size*.4);ctx.lineTo(-size*.8,size);}
 else{ctx.moveTo(0,-size*1.4);ctx.lineTo(size,size);ctx.lineTo(0,size*.35);ctx.lineTo(-size,size);}
 ctx.closePath();ctx.fill();ctx.fillStyle="#14203a";ctx.fillRect(-3,-3,6,7);ctx.restore();
}
function render(dt){
 const grd=ctx.createLinearGradient(0,0,W,H);grd.addColorStop(0,"#12244f");grd.addColorStop(.6,"#091e2f");grd.addColorStop(1,"#061023");
 ctx.fillStyle="#061020";ctx.fillRect(-W,-H,W*3,H*3);ctx.fillStyle=grd;ctx.fillRect(0,0,W,H);
 const glow=ctx.createRadialGradient(W*.7,H*.25,10,W*.7,H*.25,300);
 glow.addColorStop(0,"#36d8c02b");glow.addColorStop(1,"#00000000");ctx.fillStyle=glow;ctx.fillRect(0,0,W,H);
 for(const star of state.stars){
  if(state.phase==="playing")star.y=(star.y+star.speed*dt)%H;
  ctx.globalAlpha=.25+star.r*.26;ctx.fillStyle="#e6f6ff";ctx.fillRect(star.x,star.y,star.r,star.r);
 }
 ctx.globalAlpha=1;ctx.strokeStyle="#58c3af18";ctx.lineWidth=.8;
 for(let i=-5;i<6;i++){ctx.beginPath();ctx.moveTo(W/2+i*6,95);ctx.lineTo(W/2+i*95,H);ctx.stroke();}
 for(let y=80;y<H;y+=93){ctx.beginPath();ctx.moveTo(0,y);ctx.lineTo(W,y);ctx.stroke();}
 for(const h of state.hazards){
  ctx.save();ctx.translate(h.x,h.y);ctx.rotate(h.rot);ctx.beginPath();
  const col=h.kind==="rock"?"#a9a0d2":h.kind==="crate"?"#ffdb9c":"#a7ffe6";
  ctx.fillStyle=h.kind==="rock"?"#485476":col;ctx.strokeStyle=col;ctx.lineWidth=2;
  for(let i=0;i<(h.kind==="rock"?8:4);i++){const a=i*Math.PI*2/(h.kind==="rock"?8:4);i?ctx.lineTo(Math.cos(a)*h.r,Math.sin(a)*h.r):ctx.moveTo(Math.cos(a)*h.r,Math.sin(a)*h.r);}
  ctx.closePath();ctx.fill();ctx.stroke();ctx.restore();
 }
 for(const drop of state.drops){
  const col={ha:"#ffd887",health:"#7bffc2",laser:"#91fff0",triple:"#ffe199",lightning:"#c0a5ff",weapon:"#9afbcf",shield:"#eea9ff",ring:"#aad1ff",nova:"#ff9bc6",rapid:"#fef39f"}[drop.kind]||"#c3fff0";
  ctx.save();ctx.translate(drop.x,drop.y);ctx.rotate(state.t);ctx.fillStyle=col;ctx.shadowBlur=reduce?0:15;ctx.shadowColor=col;
  ctx.beginPath();for(let i=0;i<6;i++){const a=i*Math.PI/3;i?ctx.lineTo(Math.cos(a)*drop.r,Math.sin(a)*drop.r):ctx.moveTo(Math.cos(a)*drop.r,Math.sin(a)*drop.r);}
  ctx.closePath();ctx.fill();ctx.rotate(-state.t);ctx.fillStyle="#132637";ctx.font="bold 11px sans-serif";ctx.textAlign="center";ctx.textBaseline="middle";
  ctx.fillText(({ha:"◇",health:"+",laser:"Ⅰ",triple:"Ⅲ",lightning:"ϟ",weapon:"↑",shield:"⬡",ring:"◯",nova:"✷",rapid:"⚡"})[drop.kind],0,1);ctx.restore();
 }
 for(const foe of state.foes){
  if(foe.kind==="boss"){
   drawShape(foe.x,foe.y,foe.r,"#ff89ac","shield",true);
   ctx.fillStyle="#f8c6a8";ctx.beginPath();ctx.arc(foe.x,foe.y,foe.r*.42,0,Math.PI*2);ctx.fill();
  }else drawShape(foe.x,foe.y,foe.r,ENEMIES[foe.kind].color,foe.kind==="armored"||foe.kind==="turret"?"shield":foe.kind==="diver"?"needle":"swept",true);
  if(foe.kind!=="boss"&&foe.hp<foe.maxHp){
   ctx.fillStyle="#422d40";ctx.fillRect(foe.x-foe.r,foe.y-foe.r-13,foe.r*2,4);
   ctx.fillStyle="#83ffde";ctx.fillRect(foe.x-foe.r,foe.y-foe.r-13,foe.r*2*foe.hp/foe.maxHp,4);
  }
 }
 for(const s of state.shots){ctx.fillStyle=s.mode==="triple"?"#ffdc92":"#8ffff0";ctx.shadowColor=ctx.fillStyle;ctx.shadowBlur=reduce?0:10;ctx.save();ctx.translate(s.x,s.y);ctx.rotate(Math.atan2(s.vx,-s.vy));ctx.fillRect(-2,-12,4,17);ctx.restore();}
 for(const b of state.beams){ctx.save();ctx.globalAlpha=clamp(b.life*7,0,1);ctx.strokeStyle="#bfaaff";ctx.lineWidth=3;ctx.shadowBlur=reduce?0:16;ctx.shadowColor="#a389ff";ctx.beginPath();ctx.moveTo(b.x,b.y);for(let i=1;i<8;i++){const p=i/8;ctx.lineTo(b.x+(b.tx-b.x)*p+(reduce?0:Math.sin(p*49+state.t*40)*8),b.y+(b.ty-b.y)*p);}ctx.lineTo(b.tx,b.ty);ctx.stroke();ctx.restore();}
 for(const e of state.enemyShots){ctx.fillStyle=e.boss?"#ff85b5":"#ffa67d";ctx.beginPath();ctx.arc(e.x,e.y,e.r,0,2*Math.PI);ctx.fill();}
 ctx.shadowBlur=0;
 const ship=selectedShip(profile);if(!(state.invuln>0&&Math.floor(state.t*12)%2===0)||state.phase!=="playing")drawShape(state.shipX,state.shipY,17,selectedColor(profile).hex,ship.shape);
 if(state.shield>0||state.ringUntil>state.t){
  ctx.strokeStyle=state.ringUntil>state.t?"#a7cfff":"#bb9aff";ctx.lineWidth=state.ringUntil>state.t?4:2;ctx.shadowColor=ctx.strokeStyle;ctx.shadowBlur=reduce?0:19;
  ctx.beginPath();ctx.arc(state.shipX,state.shipY,state.ringUntil>state.t?42:29,0,2*Math.PI);ctx.stroke();ctx.shadowBlur=0;
 }
 for(const p of state.particles){p.x+=p.vx*dt;p.y+=p.vy*dt;p.life-=dt;ctx.globalAlpha=clamp(p.life*1.7,0,1);ctx.fillStyle=p.color;ctx.beginPath();ctx.arc(p.x,p.y,p.r,0,2*Math.PI);ctx.fill();}
 ctx.globalAlpha=1;state.particles=state.particles.filter(p=>p.life>0);
 if(state.phase==="playing")state.beams=state.beams.filter(b=>(b.life-=dt)>0);
 if(state.phase==="menu"||state.phase==="result"){ctx.fillStyle="#06152644";ctx.fillRect(0,0,W,H);}
}
function resizeCanvas(){
 const rect=canvas.getBoundingClientRect(),dpr=Math.min(devicePixelRatio||1,2);
 canvas.width=Math.max(1,Math.round(rect.width*dpr));canvas.height=Math.max(1,Math.round(rect.height*dpr));
 const scale=Math.min(canvas.width/W,canvas.height/H);
 ctx.setTransform(scale,0,0,scale,(canvas.width-W*scale)/2,(canvas.height-H*scale)/2);
}
function localX(event){
 const r=canvas.getBoundingClientRect(),scale=Math.min(r.width/W,r.height/H);
 return clamp((event.clientX-r.left-(r.width-W*scale)/2)/scale,18,W-18);
}
function installControls(){
 const hold=(id,key)=>{
  const node=$(id);
  node.addEventListener("pointerdown",e=>{e.preventDefault();node.setPointerCapture(e.pointerId);state.hold[key]=true;});
  for(const ev of ["pointerup","pointercancel","lostpointercapture"])node.addEventListener(ev,()=>state.hold[key]=false);
 };
 hold("left-button","left");hold("right-button","right");hold("fire-button","fire");
 for(const gun of ["laser","triple","lightning"])$("weapon-"+gun).addEventListener("click",()=>changeGun(gun));
 $("ring-button").addEventListener("click",activateRing);$("nova-button").addEventListener("click",nova);
 $("start-button").addEventListener("click",reset);$("restart-button").addEventListener("click",reset);
 $("resume-button").addEventListener("click",pause);$("pause-button").addEventListener("click",pause);
 $("end-button").addEventListener("click",finish);
 for(const button of document.querySelectorAll("#shop-tabs button"))button.addEventListener("click",()=>{
  state.shopTab=button.dataset.tab;renderShop();
 });
 canvas.addEventListener("pointerdown",e=>{if(state.phase!=="playing")return;canvas.setPointerCapture(e.pointerId);state.touchX=localX(e);});
 canvas.addEventListener("pointermove",e=>{if(state.phase!=="playing")return;if(e.pointerType==="mouse"||canvas.hasPointerCapture(e.pointerId))state.touchX=localX(e);});
 for(const event of ["pointerup","pointercancel"])canvas.addEventListener(event,()=>state.touchX=null);
 canvas.addEventListener("pointerleave",e=>{if(e.pointerType==="mouse")state.touchX=null;});
 window.addEventListener("keydown",event=>{
  if(["INPUT","TEXTAREA","SELECT"].includes(document.activeElement?.tagName))return;
  const key=event.key.toLowerCase();
  if(["arrowleft","arrowright"," ","1","2","3","r","b"].includes(key))event.preventDefault();
  if(!event.repeat){
   if(["1","2","3"].includes(key))changeGun(({1:"laser",2:"triple",3:"lightning"})[key]);
   if(key==="r")activateRing();if(key==="b")nova();if(key==="p"||key==="escape")pause();
  }
  state.keys.add(key);
 });
 window.addEventListener("keyup",e=>state.keys.delete(e.key.toLowerCase()));
 window.addEventListener("blur",()=>{state.keys.clear();state.hold={left:false,right:false,fire:false};if(state.phase==="playing")pause();});
 document.addEventListener("visibilitychange",()=>{if(document.hidden&&state.phase==="playing")pause();});
 if("ResizeObserver" in window)new ResizeObserver(resizeCanvas).observe(canvas);
 else window.addEventListener("resize",resizeCanvas);
 resizeCanvas();
}
function loop(now){
 const dt=clamp((now-(state.lastFrame||now))/1000,0,.042);state.lastFrame=now;
 if(state.phase==="playing")step(dt);
 render(state.phase==="playing"?dt:.01);
 requestAnimationFrame(loop);
}
installControls();
renderProfile();renderShop();changeGun("laser");updateHud();
requestAnimationFrame(loop);
// Read-only public QA snapshot; no mutation API or server-side scores.
window.haFarmDebug=()=>({
 phase:state.phase,wave:state.wave,kills:state.kills,hp:state.hp,maxHp:state.maxHp,
 weapon:state.weapon,gunLevel:state.gunLevel,shotsFired:state.shotsFired,
 foes:state.foes.length,bosses:state.bosses,earned:state.haEarned,
 coins:profile.coins,ship:profile.selectedShip,color:profile.selectedColor,
 ownedSkills:profile.ownedSkills.slice(),ring:Math.max(0,state.ringUntil-state.t)
});
