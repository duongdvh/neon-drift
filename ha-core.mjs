/* HA SOLO FARM economy and original ship catalogue.
 * Currency is locally earned and stored in this browser (not multiplayer-backed).
 * All paid unlocks are explicitly enumerated and validated here.
 */
import {clamp,sanitizeProgress} from "./shooter-core.mjs";
export const MAX_HA=99999999;
export const FARM_ARENA={id:"ha-farm",name:"HA INFINITE FRONTIER",subtitle:"Đấu trường vô tận · Chơi một mình",color:"#81f5e8"};
export const SHIPS=[
 {id:"falcon",name:"Falcon I",type:"Đa dụng",price:0,hp:3,speed:235,power:1,fire:.25,magnet:34,haBonus:0,shape:0,description:"Khởi đầu cân bằng. Dễ điều khiển."},
 {id:"interceptor",name:"Interceptor X",type:"Siêu tốc",price:180,hp:3,speed:315,power:1,fire:.24,magnet:30,haBonus:0,shape:1,description:"Lướt né nhanh, phù hợp né mưa đạn."},
 {id:"viper",name:"Viper V",type:"Tốc xạ",price:460,hp:3,speed:270,power:1,fire:.17,magnet:32,haBonus:0,shape:2,description:"Tốc độ bắn nhanh để duy trì combo."},
 {id:"guardian",name:"Guardian G",type:"Chiến giáp",price:850,hp:6,speed:200,power:1,fire:.27,magnet:37,haBonus:0,shape:3,description:"Giáp dày, chịu đòn lâu hơn."},
 {id:"thunder",name:"Thunder Hawk",type:"Pháo kích",price:1450,hp:4,speed:250,power:2,fire:.28,magnet:32,haBonus:0,shape:4,description:"Laser mạnh và khởi đầu với sét."},
 {id:"specter",name:"Specter Zero",type:"Bóng ma",price:2250,hp:3,speed:335,power:2,fire:.27,magnet:34,haBonus:0,shape:5,description:"Động cơ siêu nhanh và sát thương cao."},
 {id:"phoenix",name:"Phoenix Nova",type:"Hồi phục",price:3500,hp:5,speed:270,power:2,fire:.23,magnet:40,haBonus:0,shape:6,description:"Giáp tốt, khởi đầu thêm một NOVA."},
 {id:"titan",name:"Titan Prime",type:"Hỏa lực",price:4900,hp:7,speed:210,power:3,fire:.28,magnet:34,haBonus:0,shape:7,description:"Siêu giáp và pháo hạng nặng."},
 {id:"aurora",name:"Aurora Wing",type:"Thiên hà",price:7200,hp:5,speed:290,power:3,fire:.20,magnet:50,haBonus:.08,shape:8,description:"Toàn diện, thưởng thêm 8% HA."},
 {id:"harvester",name:"HA Harvester",type:"Thu hoạch",price:9600,hp:5,speed:255,power:3,fire:.21,magnet:95,haBonus:.18,shape:9,description:"Hút quà rộng và tăng 18% HA."}
];
export const PAINTS=[
 {id:"mint",name:"Neon Mint",hex:"#73f8e5",price:0},{id:"violet",name:"Aurora Violet",hex:"#b49aff",price:80},
 {id:"gold",name:"Solar Gold",hex:"#ffd27c",price:110},{id:"rose",name:"Plasma Rose",hex:"#ff82b5",price:140},
 {id:"ice",name:"Frost Blue",hex:"#91c7ff",price:170},{id:"lime",name:"Lime Pulse",hex:"#c4ff82",price:190},
 {id:"coral",name:"Coral Wing",hex:"#ff9379",price:210},{id:"ocean",name:"Ocean Cyan",hex:"#6bdeff",price:230},
 {id:"white",name:"Starlight",hex:"#f3f4ff",price:280},{id:"amber",name:"Amber Core",hex:"#ffad65",price:340},
 {id:"magenta",name:"Magenta Nova",hex:"#eb88ff",price:420},{id:"crimson",name:"Redshift",hex:"#ff657e",price:500}
];
export const SKILLS=[
 {id:"pulse",name:"Ion Pulse",icon:"◎",price:0,cooldown:13,description:"Dọn đạn gần tàu và gây 2 sát thương lên mọi địch."},
 {id:"ring",name:"Safe Ring",icon:"◯",price:280,cooldown:27,description:"Vòng an toàn chống sát thương trong 6 giây."},
 {id:"nova",name:"Super Nova",icon:"✷",price:620,cooldown:34,description:"Nổ toàn màn, tiêu diệt quái nhỏ, trừ nhiều máu boss."},
 {id:"freeze",name:"Time Freeze",icon:"❄",price:950,cooldown:31,description:"Đóng băng chuyển động địch và đạn trong 5 giây."},
 {id:"repair",name:"Repair Bot",icon:"✚",price:1350,cooldown:34,description:"Hồi ngay 2 mạng, tối đa theo giáp máy bay."},
 {id:"magnet",name:"Mega Magnet",icon:"◇",price:1950,cooldown:27,description:"Hút vật phẩm trên bản đồ trong 10 giây."},
 {id:"overdrive",name:"Overdrive+",icon:"ϟ",price:2750,cooldown:36,description:"Tăng sát thương và tốc bắn trong 10 giây."}
];
export const SHIP_UPGRADE_MAX=5;
export const SHIP_UPGRADE_BASE=130;
export const HA_REWARDS={scout:7,zig:9,diver:10,turret:13,armored:17,phantom:21,boss:125,rock:2,crystal:4,crate:6};
export const hasOwn=(obj,key)=>Object.prototype.hasOwnProperty.call(obj,key);
export const lookup=(list,id)=>list.find(item=>item.id===id);
export function shipUpgradePrice(level){
 if(!Number.isInteger(level)||level<0||level>=SHIP_UPGRADE_MAX)return null;
 return SHIP_UPGRADE_BASE*(level+1)*(level+1);
}
export function haKillReward(kind,wave,combo=1,bonus=0){
 const base=hasOwn(HA_REWARDS,kind)?HA_REWARDS[kind]:0;
 if(!base)return 0;
 const tier=1+Math.min(3,Math.floor(Math.max(1,Math.floor(Number(wave)||1))/5))*.18;
 const streak=1+Math.min(20,Math.max(0,Math.floor(Number(combo)||1)-1))*.025;
 return Math.max(1,Math.round(base*tier*streak*(1+clamp(Number(bonus)||0,0,.3))));
}
export function haWaveReward(wave){
 const n=clamp(Math.floor(Number(wave)||1),1,9999);
 return 12+Math.min(120,Math.floor(n/3)*6);
}
export function canBuy(progress,category,id){
 const p=sanitizeProgress(progress),h=p.hangar;
 if(category==="upgrade"){
  const ship=lookup(SHIPS,id);if(!ship||!h.ships.includes(id))return {ok:false,reason:"Máy bay chưa được mở khóa."};
  const level=h.shipLevels[id]||0,price=shipUpgradePrice(level);
  if(price===null)return {ok:false,reason:"Đã nâng cấp tối đa."};
  return p.coins>=price?{ok:true,price}:{ok:false,reason:"Không đủ xu HA.",price};
 }
 const list=category==="ship"?SHIPS:category==="paint"?PAINTS:category==="skill"?SKILLS:null;
 const item=list&&lookup(list,id);
 if(!item)return {ok:false,reason:"Vật phẩm không hợp lệ."};
 const owned=category==="ship"?h.ships:category==="paint"?h.paints:h.skills;
 if(owned.includes(id))return {ok:false,reason:"Đã sở hữu."};
 return p.coins>=item.price?{ok:true,price:item.price}:{ok:false,reason:"Không đủ xu HA.",price:item.price};
}
export function buyWithHA(progress,category,id){
 const p=sanitizeProgress(progress),check=canBuy(p,category,id);
 if(!check.ok)return {ok:false,reason:check.reason,progress:p};
 p.coins-=check.price;
 if(category==="upgrade")p.hangar.shipLevels[id]=(p.hangar.shipLevels[id]||0)+1;
 else (category==="ship"?p.hangar.ships:category==="paint"?p.hangar.paints:p.hangar.skills).push(id);
 return {ok:true,price:check.price,progress:p};
}
export function equipOwned(progress,category,id){
 const p=sanitizeProgress(progress),h=p.hangar;
 const owned=category==="ship"?h.ships:category==="paint"?h.paints:category==="skill"?h.skills:null;
 if(!owned||!owned.includes(id))return {ok:false,progress:p};
 if(category==="ship")h.selectedShip=id;
 if(category==="paint")h.selectedPaint=id;
 if(category==="skill")h.selectedSkill=id;
 return {ok:true,progress:p};
}
export function grantHA(progress,amount){
 const p=sanitizeProgress(progress),gain=clamp(Math.floor(Number(amount)||0),0,MAX_HA);
 const actual=Math.max(0,Math.min(gain,MAX_HA-p.coins));
 p.coins+=actual;
 p.hangar.totalEarned=Math.min(MAX_HA,p.hangar.totalEarned+actual);
 return {progress:p,earned:actual};
}
export function displayHA(n){return Math.max(0,Math.floor(Number(n)||0)).toLocaleString("vi-VN")+" HA";}
