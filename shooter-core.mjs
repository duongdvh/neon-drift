/* Game balance + pure helpers shared by campaign and Node tests. All artwork is original Canvas geometry. */
export const WORLDS = [
  {id:"nebula",name:"Nebula Front",subtitle:"Vùng biên tinh vân",color:"#64f7df",dark:"#152e4c",pace:1,threat:1},
  {id:"solar",name:"Solar Outpost",subtitle:"Tiền đồn mặt trời",color:"#ffa66e",dark:"#48273a",pace:1.13,threat:1.13},
  {id:"frost",name:"Frozen Orbit",subtitle:"Vòng đai băng",color:"#a3caff",dark:"#23385b",pace:1.08,threat:1.20},
  {id:"canyon",name:"Crystal Canyon",subtitle:"Hẻm núi pha lê",color:"#ffd383",dark:"#4c2c40",pace:1.21,threat:1.30},
  {id:"cyber",name:"Cyber Citadel",subtitle:"Pháo đài công nghệ",color:"#6ecfff",dark:"#202c5e",pace:1.30,threat:1.48},
  {id:"void",name:"Void Throne",subtitle:"Ngai vàng hư không",color:"#c49aff",dark:"#382454",pace:1.46,threat:1.70}
];
export const ENEMIES={
  scout:{name:"Scout",hp:2,r:15,speed:52,points:40,color:"#ff9b83",fire:4},
  zig:{name:"Zig",hp:3,r:15,speed:60,points:55,color:"#ffe184",fire:3.5},
  diver:{name:"Diver",hp:2,r:14,speed:95,points:65,color:"#ff6da4",fire:5},
  turret:{name:"Turret",hp:6,r:20,speed:28,points:110,color:"#b39aff",fire:2.1},
  armored:{name:"Armored",hp:9,r:23,speed:36,points:135,color:"#78caff",fire:3.2},
  phantom:{name:"Phantom",hp:4,r:17,speed:70,points:160,color:"#8ff5c7",fire:1.95},
  boss:{name:"Sector Boss",hp:52,r:46,speed:23,points:1300,color:"#ff7da7",fire:1.1}
};
export const POWERUPS={
  rapid:{name:"RAPID",color:"#ffe18c",icon:"⚡",duration:12},
  spread:{name:"SPREAD",color:"#91e9ff",icon:"✦",duration:15},
  shield:{name:"SHIELD",color:"#e2a5ff",icon:"⬡",duration:0},
  heal:{name:"REPAIR",color:"#8bffc1",icon:"✚",duration:0},
  overdrive:{name:"OVERDRIVE",color:"#ffae7a",icon:"×2",duration:10},
  bomb:{name:"NOVA",color:"#ffaee6",icon:"✷",duration:0},
  weapon:{name:"WEAPON UP",color:"#9bffe0",icon:"↑",duration:0},
  ring:{name:"SAFE RING",color:"#89c9ff",icon:"◯",duration:5}
};
export const UPGRADES=[
  {id:"cannon",name:"Pháo laser",desc:"Đạn mạnh hơn mỗi cấp",max:4,base:100},
  {id:"armor",name:"Giáp phản lực",desc:"Tăng một mạng khởi đầu",max:2,base:150},
  {id:"engine",name:"Động cơ",desc:"Tăng tốc độ lái tàu",max:3,base:110},
  {id:"magnet",name:"Nam châm",desc:"Hút vật phẩm xa hơn",max:3,base:90}
];
export const WEAPONS={
  laser:{name:"LASER",label:"1 TIA",color:"#80fff0",cooldown:.23,description:"Đạn thẳng, sát thương tập trung."},
  triple:{name:"TRIPLE",label:"3 TIA",color:"#ffe395",cooldown:.29,description:"Ba hướng bắn, quét đội hình địch."},
  lightning:{name:"THUNDER",label:"ĐẠN SÉT",color:"#b49aff",cooldown:.58,description:"Sét tự tìm địch và giật lan."}
};
export const MAX_WEAPON_LEVEL=7;
export const RING_DURATION=5;
export const RING_COOLDOWN=25;
export const FALLING_TYPES={rock:{r:21,hp:3,score:50},crystal:{r:13,hp:1,score:25},crate:{r:16,hp:2,score:65}};
export function validWeapon(value){return typeof value==="string"&&Object.prototype.hasOwnProperty.call(WEAPONS,value);}
export function weaponDamage(mode,level,overdrive=false){
 const n=clamp(Math.floor(Number(level)||1),1,MAX_WEAPON_LEVEL);
 const base=mode==="lightning"?2+Math.floor((n-1)/2):mode==="triple"?1+Math.floor((n-1)/3):1+Math.floor((n-1)/2);
 return base+(overdrive?1:0);
}
export function weaponCooldown(mode,level,rapid=false){
 const n=clamp(Math.floor(Number(level)||1),1,MAX_WEAPON_LEVEL);
 return Math.max(.08,(WEAPONS[validWeapon(mode)?mode:"laser"].cooldown-(n-1)*.012)*(rapid?.56:1));
}
export const LEVEL_COUNT = 18;
export const clamp=(v,min,max)=>Math.max(min,Math.min(max,v));
export function stageInfo(number){
 const level=clamp(Math.floor(Number(number)||1),1,LEVEL_COUNT);
 const worldIndex=Math.floor((level-1)/3);
 return {level,world:WORLDS[worldIndex],worldIndex,sector:(level-1)%3+1,
         boss:level%3===0,difficulty:1+(level-1)*.13};
}
export function wavePlan(stage,wave){
 const info=stageInfo(stage),n=clamp(Math.floor(Number(wave)||1),1,3);
 if(n===3&&info.boss)return [{kind:"boss",count:1,hpScale:1+info.worldIndex*.55}];
 const pool=["scout","zig","diver","turret","armored","phantom"].slice(0,clamp(2+info.worldIndex,2,6));
 const count=clamp(3+info.level+n,4,14);
 return Array.from({length:count},(_,index)=>({
   kind:pool[(index*3+info.level+n)%pool.length],
   hpScale:1+info.worldIndex*.20+(n-1)*.1
 }));
}
export function circleHit(a,b,margin=0){
 const dx=a.x-b.x,dy=a.y-b.y;
 return dx*dx+dy*dy<=Math.pow((a.r??0)+(b.r??0)+margin,2);
}
export function upgradePrice(id,level){
 const item=UPGRADES.find(x=>x.id===id);
 if(!item||!Number.isInteger(level)||level<0||level>=item.max)return null;
 return item.base*(level+1);
}
export function initialProgress(){
 return {unlocked:1,coins:0,best:{},stars:{},upgrades:{cannon:0,armor:0,engine:0,magnet:0},totalKills:0,
  hangar:{ships:["falcon"],paints:["mint"],skills:["pulse"],selectedShip:"falcon",selectedPaint:"mint",selectedSkill:"pulse",shipLevels:{falcon:0},bestWave:0,bestKills:0,flights:0,totalEarned:0}};
}
export function sanitizeProgress(raw){
 const p=initialProgress();
 if(!raw||typeof raw!=="object"||Array.isArray(raw))return p;
 p.unlocked=clamp(Math.floor(Number(raw.unlocked)||1),1,LEVEL_COUNT);
 p.coins=clamp(Math.floor(Number(raw.coins)||0),0,99999999);
 p.totalKills=clamp(Math.floor(Number(raw.totalKills)||0),0,999999);
 for(const item of UPGRADES)p.upgrades[item.id]=clamp(Math.floor(Number(raw.upgrades?.[item.id])||0),0,item.max);
 for(let n=1;n<=LEVEL_COUNT;n++){
   p.best[n]=clamp(Math.floor(Number(raw.best?.[n])||0),0,99999999);
   p.stars[n]=clamp(Math.floor(Number(raw.stars?.[n])||0),0,3);
 }
 const hangar=raw.hangar&&typeof raw.hangar==="object"?raw.hangar:{};
 const ships=["falcon","interceptor","viper","guardian","thunder","specter","phoenix","titan","aurora","harvester"];
 const paints=["mint","violet","gold","rose","ice","lime","coral","ocean","white","amber","magenta","crimson"];
 const skills=["pulse","ring","nova","freeze","repair","magnet","overdrive"];
 const validList=(rawList,allow,free)=>[free,...(Array.isArray(rawList)?rawList:[]).filter(x=>typeof x==="string"&&allow.includes(x))].filter((v,i,a)=>a.indexOf(v)===i);
 p.hangar.ships=validList(hangar.ships,ships,"falcon");
 p.hangar.paints=validList(hangar.paints,paints,"mint");
 p.hangar.skills=validList(hangar.skills,skills,"pulse");
 p.hangar.selectedShip=p.hangar.ships.includes(hangar.selectedShip)?hangar.selectedShip:"falcon";
 p.hangar.selectedPaint=p.hangar.paints.includes(hangar.selectedPaint)?hangar.selectedPaint:"mint";
 p.hangar.selectedSkill=p.hangar.skills.includes(hangar.selectedSkill)?hangar.selectedSkill:"pulse";
 p.hangar.shipLevels={};
 for(const id of ships){
  if(p.hangar.ships.includes(id))p.hangar.shipLevels[id]=clamp(Math.floor(Number(hangar.shipLevels?.[id])||0),0,5);
 }
 p.hangar.bestWave=clamp(Math.floor(Number(hangar.bestWave)||0),0,9999);
 p.hangar.bestKills=clamp(Math.floor(Number(hangar.bestKills)||0),0,9999999);
 p.hangar.flights=clamp(Math.floor(Number(hangar.flights)||0),0,999999);
 p.hangar.totalEarned=clamp(Math.floor(Number(hangar.totalEarned)||0),0,99999999);
 return p;
}
