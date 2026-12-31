/* HA Hangar 7.0 — shared local-only profile between campaign and solo farm.
   Local storage can be edited by its owner, so this is NOT a verified online economy. */
import {clamp,sanitizeProgress,UPGRADES} from "./shooter-core.mjs";

export const HANGAR_KEY="neon-ha-hangar-v7", LEGACY_KEY="neon-assault-v5";
export const SHIPS=[
 {id:"swift",name:"Swift Mk.I",price:0,hp:100,speed:290,damage:0,shape:"dart",desc:"Tàu khởi đầu cân bằng."},
 {id:"falcon",name:"Falcon HX",price:260,hp:108,speed:325,damage:0,shape:"swept",desc:"Linh hoạt, dễ né đạn."},
 {id:"atlas",name:"Atlas Guardian",price:490,hp:145,speed:255,damage:0,shape:"shield",desc:"Máu dày, chống chịu tốt."},
 {id:"viper",name:"Viper V7",price:740,hp:92,speed:358,damage:1,shape:"needle",desc:"Đổi máu lấy tốc độ và sát thương."},
 {id:"orion",name:"Orion Nova",price:990,hp:122,speed:315,damage:1,shape:"swept",desc:"Chuyên săn boss, nâng đạn."},
 {id:"phantom",name:"Phantom Zero",price:1350,hp:105,speed:382,damage:1,shape:"needle",desc:"Phản xạ cực nhanh."},
 {id:"titan",name:"Titan Aegis",price:1890,hp:185,speed:260,damage:1,shape:"shield",desc:"Pháo đài bay chống đỡ đạn dày."},
 {id:"phoenix",name:"Phoenix HA",price:2600,hp:148,speed:345,damage:2,shape:"dart",desc:"Phi thuyền huyền thoại cho cày vô tận."}
];
export const COLORS=[
 {id:"mint",name:"Xanh neon",price:0,hex:"#64f4de"},
 {id:"sky",name:"Xanh băng",price:85,hex:"#8dceff"},
 {id:"gold",name:"Vàng kim",price:95,hex:"#ffe09c"},
 {id:"rose",name:"Hồng plasma",price:110,hex:"#ff87c8"},
 {id:"violet",name:"Tím thiên hà",price:125,hex:"#bb99ff"},
 {id:"ember",name:"Cam lửa",price:135,hex:"#ffa477"},
 {id:"lime",name:"Xanh điện",price:150,hex:"#baff87"},
 {id:"silver",name:"Bạc titan",price:160,hex:"#cfdceb"},
 {id:"ruby",name:"Đỏ ruby",price:200,hex:"#ff6b82"},
 {id:"rain",name:"Ngọc cực quang",price:320,hex:"#8fffe0"}
];
export const SKILLS=[
 {id:"scavenger",name:"Thu gom HA",price:180,icon:"◇",desc:"+30% HA khi hạ địch và phá thiên thạch."},
 {id:"regenerator",name:"Tự sửa chữa",price:390,icon:"✚",desc:"Hạ 10 quái hồi 6 HP."},
 {id:"reactor",name:"Lò phản ứng",price:480,icon:"ϟ",desc:"+1 sát thương đạn thường và sét."},
 {id:"guardian",name:"Lõi bảo hộ",price:560,icon:"◯",desc:"Vòng an toàn hồi nhanh hơn 20%."},
 {id:"assault",name:"Xung kích",price:680,icon:"Ⅲ",desc:"Giảm thời gian hồi súng 12%."},
 {id:"hunter",name:"Thợ săn boss",price:790,icon:"👑",desc:"+25% sát thương lên boss."}
];
export const KINDS=["ship","color","skill","upgrade"];
export function findShopItem(kind,id){
 if(kind==="ship")return SHIPS.find(x=>x.id===id)||null;
 if(kind==="color")return COLORS.find(x=>x.id===id)||null;
 if(kind==="skill")return SKILLS.find(x=>x.id===id)||null;
 if(kind==="upgrade")return UPGRADES.find(x=>x.id===id)||null;
 return null;
}
export function defaultHangar(){
 const base=sanitizeProgress(null);
 return {...base,coins:0,ownedShips:["swift"],ownedColors:["mint"],ownedSkills:[],
 selectedShip:"swift",selectedColor:"mint",
 farm:{bestWave:0,bestKills:0,bestScore:0,runs:0,totalBosses:0},totalHaEarned:0};
}
export function sanitizeHangar(raw){
 const base=defaultHangar();
 if(!raw||typeof raw!=="object"||Array.isArray(raw))return base;
 const legacy=sanitizeProgress(raw);
 base.unlocked=legacy.unlocked;
 base.stars=legacy.stars;
 base.best=legacy.best;
 base.upgrades=legacy.upgrades;
 base.totalKills=clamp(Math.floor(Number(raw.totalKills)||0),0,100000000);
 base.coins=Number.isFinite(Number(raw.coins))?clamp(Math.floor(Number(raw.coins)),0,1000000000):0;
 for(const [field,items,defaultId] of [
  ["ownedShips",SHIPS,"swift"],["ownedColors",COLORS,"mint"],["ownedSkills",SKILLS,null]]){
   const ids=new Set(items.map(i=>i.id));
   base[field]=Array.isArray(raw[field])?raw[field].filter((id,i,arr)=>ids.has(id)&&arr.indexOf(id)===i):base[field];
   if(defaultId&&!base[field].includes(defaultId))base[field].unshift(defaultId);
 }
 base.selectedShip=base.ownedShips.includes(raw.selectedShip)?raw.selectedShip:"swift";
 base.selectedColor=base.ownedColors.includes(raw.selectedColor)?raw.selectedColor:"mint";
 for(const prop of ["bestWave","bestKills","bestScore","runs","totalBosses"])
  base.farm[prop]=clamp(Math.floor(Number(raw.farm?.[prop])||0),0,100000000);
 base.totalHaEarned=clamp(Math.floor(Number(raw.totalHaEarned)||0),0,1000000000);
 return base;
}
export function loadHangar(storage){
 try{
  const data=storage.getItem(HANGAR_KEY);
  if(data!==null)return sanitizeHangar(JSON.parse(data));
  const old=storage.getItem(LEGACY_KEY);
  return old!==null?sanitizeHangar(JSON.parse(old)):defaultHangar();
 }catch{return defaultHangar();}
}
export function saveHangar(storage,profile){
 try{storage.setItem(HANGAR_KEY,JSON.stringify(sanitizeHangar(profile)));return true;}catch{return false;}
}
export function owns(profile,kind,id){
 const field={ship:"ownedShips",color:"ownedColors",skill:"ownedSkills"}[kind];
 return field?Array.isArray(profile[field])&&profile[field].includes(id):false;
}
export function shopCost(profile,kind,id){
 const item=findShopItem(kind,id);
 if(!item)return null;
 if(kind==="upgrade"){
  const level=clamp(Math.floor(Number(profile?.upgrades?.[id])||0),0,item.max);
  return level>=item.max?null:item.base*(level+1);
 }
 if(owns(profile,kind,id))return null;
 return item.price;
}
export function transact(profile,kind,id){
 const updated=sanitizeHangar(profile);
 if(!KINDS.includes(kind))return {ok:false,error:"Hạng mục không hợp lệ",profile:updated};
 const item=findShopItem(kind,id);
 if(!item)return {ok:false,error:"Không tìm thấy mặt hàng",profile:updated};
 const cost=shopCost(updated,kind,id);
 if(cost===null)return {ok:false,error:"Đã sở hữu hoặc đạt cấp tối đa",profile:updated};
 if(updated.coins<cost)return {ok:false,error:"Không đủ xu HA",profile:updated};
 updated.coins-=cost;
 if(kind==="upgrade")updated.upgrades[id]++;
 else updated[{ship:"ownedShips",color:"ownedColors",skill:"ownedSkills"}[kind]].push(id);
 if(kind==="ship")updated.selectedShip=id;
 if(kind==="color")updated.selectedColor=id;
 return {ok:true,cost,profile:updated};
}
export function equip(profile,kind,id){
 const updated=sanitizeHangar(profile);
 if(!["ship","color"].includes(kind)||!owns(updated,kind,id))
  return {ok:false,error:"Chưa sở hữu",profile:updated};
 updated[kind==="ship"?"selectedShip":"selectedColor"]=id;
 return {ok:true,profile:updated};
}
export function selectedShip(profile){return SHIPS.find(x=>x.id===profile.selectedShip)||SHIPS[0];}
export function selectedColor(profile){return COLORS.find(x=>x.id===profile.selectedColor)||COLORS[0];}
export function hasSkill(profile,id){return Array.isArray(profile.ownedSkills)&&profile.ownedSkills.includes(id);}
export function pilotSpecs(profile){
 const ship=selectedShip(profile),levels=profile.upgrades||{};
 return {maxHp:ship.hp+(levels.armor||0)*20,
  speed:ship.speed+(levels.engine||0)*24,
  damage:ship.damage+(hasSkill(profile,"reactor")?1:0),
  shotCooldownMultiplier:hasSkill(profile,"assault")?.88:1,
  ringCooldownMultiplier:hasSkill(profile,"guardian")?.80:1,
  magnet:34+(levels.magnet||0)*23,
  bossMultiplier:hasSkill(profile,"hunter")?1.25:1};
}
export function haForKill(kind,wave=1,profile=defaultHangar()){
 const base={scout:7,zig:9,diver:10,turret:13,armored:17,phantom:19,boss:185,
   rock:4,crystal:7,crate:10}[kind]||4;
 const difficulty=1+Math.min(2,Math.floor(Math.max(1,Number(wave)||1)/5)*.12);
 return Math.max(1,Math.floor(base*difficulty*(hasSkill(profile,"scavenger")?1.3:1)));
}
export function awardHa(profile,amount){
 const out=sanitizeHangar(profile);
 const reward=clamp(Math.floor(Number(amount)||0),0,100000);
 out.coins=clamp(out.coins+reward,0,1000000000);
 out.totalHaEarned=clamp(out.totalHaEarned+reward,0,1000000000);
 return out;
}
export function recordFarm(profile,{wave=0,kills=0,score=0,bosses=0}={}){
 const out=sanitizeHangar(profile);
 out.farm.bestWave=Math.max(out.farm.bestWave,clamp(Math.floor(Number(wave)||0),0,100000000));
 out.farm.bestKills=Math.max(out.farm.bestKills,clamp(Math.floor(Number(kills)||0),0,100000000));
 out.farm.bestScore=Math.max(out.farm.bestScore,clamp(Math.floor(Number(score)||0),0,100000000));
 out.farm.totalBosses=clamp(out.farm.totalBosses+Math.max(0,Math.floor(Number(bosses)||0)),0,100000000);
 out.farm.runs=clamp(out.farm.runs+1,0,100000000);
 return out;
}
export function bossHp(wave,players=1){
 const n=Math.max(1,Math.floor(Number(wave)||1));
 return Math.round(75*Math.pow(1.14,Math.floor((n-1)/5))+n*4+Math.max(0,players-1)*18);
}
export function enemyHp(kind,wave){
 const hp={scout:2,zig:3,diver:2,turret:6,armored:9,phantom:5,boss:75}[kind]||2;
 return Math.max(1,Math.ceil(hp*(1+Math.max(0,Number(wave)-1)*.09)));
}
