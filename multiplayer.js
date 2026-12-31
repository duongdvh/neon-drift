"use strict";
(() => {
const $=id=>document.getElementById(id);
const ui={
  network:$("network-status"),lobbyCount:$("lobby-count"),joinControls:$("join-controls"),roomControls:$("room-controls"),
  pilot:$("pilot-name"),codeInput:$("join-code"),code:$("room-code"),feedback:$("lobby-feedback"),
  map:$("map-select"),mode:$("mode-select"),ready:$("ready-button"),start:$("start-match"),list:$("player-list"),
  readyCount:$("ready-count"),description:$("room-description"),chat:$("messages"),chatText:$("chat-text"),chatSend:$("chat-send"),
  overlay:$("welcome-overlay"),results:$("results-overlay"),resultsHeading:$("results-heading"),resultsBody:$("results-body"),
  status:$("game-status"),mapLabel:$("hud-map"),modeLabel:$("hud-mode"),time:$("hud-time"),score:$("hud-score"),wave:$("hud-wave"),
  toast:$("toast"),arena:$("arena"),field:$("field"),dash:$("dash-button"),ping:$("ping")
};
const MAPS={
nebula:{name:"Nebula Run",accent:"#73f8e5",color:"#18314e",stars:"#90eade"},
inferno:{name:"Solar Inferno",accent:"#ff9b69",color:"#4c213b",stars:"#ffbb91"},
frost:{name:"Frozen Orbit",accent:"#a5c8ff",color:"#183c59",stars:"#c8e5ff"},
void:{name:"Black Void",accent:"#b499ff",color:"#292044",stars:"#d4bfff"},
canyon:{name:"Crystal Canyon",accent:"#f8be7a",color:"#583a2e",stars:"#ffdea9"},
cyber:{name:"Cyber City",accent:"#65d7ff",color:"#142b4b",stars:"#a2eaff"}
};
const MODES={coop:"CO-OP SURVIVAL",race:"CRYSTAL RACE",storm:"METEOR STORM"};
const PALETTE=["#73f8e5","#b49aff","#ffbb78","#ff77ba","#8fb9ff","#c3ff88","#fa8a88","#94e9ff"];
const HULLS=["swift","interceptor","guardian"];
const ctx=ui.arena.getContext("2d");if(!ctx){ui.status.textContent="Trình duyệt không hỗ trợ Canvas 2D";return;}
const state={socket:null,room:null,id:null,token:null,code:"",snapshot:null,latest:null,joining:false,manual:false,connected:false,mode:"coop",map:"nebula",
  lastEventId:0,lastMatchId:"",latency:null,pingNonce:"",pingSentAt:0,visualX:new Map(),particles:[],lastRenderAt:0,
  input:-999,lastSend:0,keys:new Set(),touch:0,pointer:null,ownX:320,dashReady:0,drawAt:0,reconnectTimer:null,
  autoFire:true,manualFire:false,lastFireSent:null,weaponMode:"laser",
  color:"#73f8e5",hull:"swift",lastBoardDraw:0,lastEventId:0,lastMatchId:"",latency:null,pingNonce:"",pingSentAt:0,stars:Array.from({length:95},()=>({x:Math.random()*640,y:Math.random()*640,r:Math.random()*1.5+.5,drift:Math.random()*10+4}))};
const parseParam=new URLSearchParams(location.search);
if(parseParam.get("room"))ui.codeInput.value=parseParam.get("room").trim().toUpperCase().slice(0,6);
try{
 ui.pilot.value=localStorage.getItem("neon-pilot-name")||"";
 const prefs=JSON.parse(localStorage.getItem("neon-hangar-v1")||"{}");
 if(PALETTE.includes(prefs.color))state.color=prefs.color;
 if(HULLS.includes(prefs.hull))state.hull=prefs.hull;
}catch{}
let profile;
try{profile=JSON.parse(localStorage.getItem("neon-pilot-progress-v1")||"{}");}catch{profile={};}
profile={matches:Math.max(0,Number(profile?.matches)||0),wins:Math.max(0,Number(profile?.wins)||0),crystals:Math.max(0,Number(profile?.crystals)||0),bestStreak:Math.max(0,Number(profile?.bestStreak)||0),storms:Math.max(0,Number(profile?.storms)||0),seen:Array.isArray(profile?.seen)?profile.seen:[]};
function refreshProfile(){
 $("record-matches").textContent=profile.matches;
 $("record-wins").textContent=profile.wins;
 $("record-crystals").textContent=profile.crystals;
 $("record-best-streak").textContent=profile.bestStreak;
 const earned=[profile.matches>=1,profile.crystals>=30,profile.storms>=1,profile.wins>=1];
 [...$("pilot-badges").children].forEach((badge,index)=>{badge.classList.toggle("locked",!earned[index]);badge.classList.toggle("earned",earned[index]);badge.textContent=(earned[index]?"🏅 ":"🔒 ")+["First Flight","Crystal Ace","Storm Runner","Champion"][index];});
}
function saveProfile(){try{localStorage.setItem("neon-pilot-progress-v1",JSON.stringify(profile));}catch{}}
function syncHangar(){
 document.querySelectorAll("[data-hull]").forEach(button=>{const on=button.dataset.hull===state.hull;button.classList.toggle("selected",on);button.setAttribute("aria-pressed",String(on));});
 document.querySelectorAll("[data-color]").forEach(button=>{const on=button.dataset.color===state.color;button.classList.toggle("selected",on);button.setAttribute("aria-pressed",String(on));});
}
function updateHangar(hull,color){
 if(HULLS.includes(hull))state.hull=hull;
 if(PALETTE.includes(color))state.color=color;
 try{localStorage.setItem("neon-hangar-v1",JSON.stringify({hull:state.hull,color:state.color}));}catch{}
 syncHangar();
 if(state.room?.state==="lobby")send({action:"cosmetic",hull:state.hull,color:state.color});
}
refreshProfile();syncHangar();
document.querySelectorAll("[data-hull]").forEach(button=>button.addEventListener("click",()=>updateHangar(button.dataset.hull,null)));
document.querySelectorAll("[data-color]").forEach(button=>button.addEventListener("click",()=>updateHangar(null,button.dataset.color)));
const systemReduce=matchMedia("(prefers-reduced-motion: reduce)").matches;
const preferences={sound:false,motion:!systemReduce,notices:true};
try {
 const stored=JSON.parse(localStorage.getItem("neon-experience-v1")||"{}");
 for(const key of Object.keys(preferences))if(typeof stored[key]==="boolean")preferences[key]=stored[key];
}catch{}
let reduce=!preferences.motion;
let audioContext;
function playCue(kind){
 if(!preferences.sound)return;
 try{
  const Audio=window.AudioContext||window.webkitAudioContext;if(!Audio)return;
  audioContext??=new Audio();if(audioContext.state==="suspended")audioContext.resume();
  const recipes={mission:[750,.22,"triangle"],rescue:[570,.26,"sine"],powerup:[640,.10,"sine"],damage:[160,.20,"sawtooth"],combo:[890,.10,"triangle"],dash:[370,.08,"square"],beacon:[470,.13,"sine"],launch:[670,.13,"triangle"],kill:[810,.07,"triangle"],boss:[950,.25,"sine"],boss_spawn:[170,.31,"sawtooth"],nova:[220,.32,"sawtooth"]};
  const [frequency,duration,wave]=recipes[kind]||recipes.powerup;
  const oscillator=audioContext.createOscillator(),volume=audioContext.createGain(),now=audioContext.currentTime;
  oscillator.type=wave;oscillator.frequency.setValueAtTime(frequency,now);
  oscillator.frequency.exponentialRampToValueAtTime(Math.max(70,frequency*.75),now+duration);
  volume.gain.setValueAtTime(.035,now);volume.gain.exponentialRampToValueAtTime(.001,now+duration);
  oscillator.connect(volume).connect(audioContext.destination);oscillator.start(now);oscillator.stop(now+duration);
 }catch{}
}
function savePreferences(){try{localStorage.setItem("neon-experience-v1",JSON.stringify(preferences));}catch{}}
function syncPreferences(){
 $("setting-sound").checked=preferences.sound;
 $("setting-motion").checked=preferences.motion;
 $("setting-notices").checked=preferences.notices;
 reduce=!preferences.motion;
 if(!preferences.notices)$("combat-events").replaceChildren();
}
syncPreferences();
const guideDialog=$("guide-dialog"),settingsDialog=$("settings-dialog");
function showDialog(dialog){if(typeof dialog.showModal==="function")dialog.showModal();}
$("guide-button").addEventListener("click",()=>showDialog(guideDialog));
$("academy-button").addEventListener("click",()=>showDialog(guideDialog));
$("guide-close").addEventListener("click",()=>guideDialog.close());
$("guide-done").addEventListener("click",()=>guideDialog.close());
$("settings-button").addEventListener("click",()=>{syncPreferences();showDialog(settingsDialog);});
$("settings-close").addEventListener("click",()=>settingsDialog.close());
$("settings-done").addEventListener("click",()=>settingsDialog.close());
for(const [id,key] of [["setting-sound","sound"],["setting-motion","motion"],["setting-notices","notices"]]){
 $(id).addEventListener("change",event=>{preferences[key]=event.target.checked;savePreferences();syncPreferences();if(key==="sound"&&preferences.sound)playCue("launch");});
}
$("fullscreen-button").addEventListener("click",async()=>{
 try{
  if(document.fullscreenElement)await document.exitFullscreen();
  else if(ui.field.requestFullscreen)await ui.field.requestFullscreen();
  else toast("Trình duyệt chưa hỗ trợ chế độ toàn màn hình.");
 }catch{toast("Không mở được toàn màn hình trên thiết bị này.");}
});
let toastTimeout;
function toast(message){ui.toast.textContent=String(message);ui.toast.classList.remove("hidden");clearTimeout(toastTimeout);toastTimeout=setTimeout(()=>ui.toast.classList.add("hidden"),2300);}
function send(data){if(state.socket?.readyState===WebSocket.OPEN){state.socket.send(JSON.stringify(data));return true;}return false;}
function announce(message){const p=document.createElement("p");p.className="system-message";p.textContent=message;ui.chat.append(p);while(ui.chat.children.length>50)ui.chat.firstChild.remove();ui.chat.scrollTop=ui.chat.scrollHeight;}
function message(name,text){const box=document.createElement("div");box.className="message";const who=document.createElement("strong");who.textContent=name+": ";const body=document.createElement("span");body.textContent=text;box.append(who,body);ui.chat.append(box);while(ui.chat.children.length>50)ui.chat.firstChild.remove();ui.chat.scrollTop=ui.chat.scrollHeight;}
function setOnline(connected){
 state.connected=connected;
 ui.network.classList.toggle("connected",connected);
 ui.network.lastChild.textContent=connected?" ONLINE":" CHƯA KẾT NỐI";
 if(!connected){ui.ping.textContent="● NGOẠI TUYẾN";ui.ping.className="ping offline";}
}
function sendPing(){
 if(!state.connected||!state.socket||state.socket.readyState!==WebSocket.OPEN)return;
 const nonce=String(Math.floor(performance.now()));
 state.pingNonce=nonce;state.pingSentAt=performance.now();
 send({action:"ping",nonce});
}
setInterval(()=>{if(state.connected)sendPing();},7000);
function formatGameplayEvent(event){
 const who=event.name||"Phi công";
 switch(event.kind){
 case "launch":return ["🚀 Trận đấu bắt đầu!","special"];
 case "mission":return ["🎯 Nhiệm vụ đội hoàn thành · +100 điểm/người sống sót","special"];
 case "rescue":return ["💚 "+who+" đã cứu "+(event.teammate||"đồng đội")+"!","good"];
 case "damage":return ["⚠ "+who+" mất mạng · còn "+event.lives+"♥","warning"];
 case "combo":return ["✦ "+who+" đạt combo ×"+event.streak,"good"];
 case "beacon":return ["✚ Beacon cứu trợ đang tới!","special"];
 case "dash":return ["⚡ "+who+" đã lướt né","good"];
 case "kill":return ["✦ "+who+" hạ "+(event.enemy||"quái địch"),"good"];
 case "boss_spawn":return ["⚠ TRÙM THIÊN HÀ ĐANG ĐẾN!","warning"];
 case "boss":return ["👑 "+who+" đã hạ trùm!","special"];
 case "nova":return ["✷ "+who+" kích hoạt bom NOVA!","special"];
 case "ring":return ["◯ "+who+" đã bật vòng an toàn!","special"];
 case "weapon_up":return ["⚡ "+who+" nâng cấp súng lên "+event.level,"good"];
 case "meteor":return ["☄ "+who+" phá thiên thạch!","good"];
 case "crystal_shot":return ["◇ "+who+" bắn thu tinh thể!","good"];
 case "powerup":{
  const names={shield:"Khiên",repair:"Repair",magnet:"Magnet",overdrive:"Overdrive",laser:"Laser nâng cấp",rapid:"Rapid Fire",nova:"NOVA",ring:"Vòng an toàn"};
  return ["◇ "+who+" nhặt "+(names[event.item]||"vật phẩm"),"good"];
 }
 default:return ["Sự kiện trận đấu","good"];
 }
}
function sparkle(event,snap){
 if(reduce||!["mission","rescue","powerup","damage","combo","kill","nova","boss","ring","weapon_up","meteor"].includes(event.kind))return;
 const pilot=(snap.players||[]).find(p=>p.id===event.player);
 const origin={x:pilot?.x??320,y:pilot?.y??310};
 const colors={mission:"#7cffd5",rescue:"#91ffe1",powerup:"#ffc487",damage:"#ff8eaa",combo:"#b9a4ff",kill:"#ffcb80",nova:"#ff83ed",boss:"#ff94ab",ring:"#a9d5ff",weapon_up:"#85ffd8",meteor:"#eab5ff"};
 for(let i=0;i<(event.kind==="mission"?26:12);i++){
  const angle=Math.random()*Math.PI*2,speed=35+Math.random()*120;
  state.particles.push({x:origin.x,y:origin.y,vx:Math.cos(angle)*speed,vy:Math.sin(angle)*speed,
   life:.35+Math.random()*.5,size:1+Math.random()*3,color:colors[event.kind]});
 }
 if(state.particles.length>160)state.particles.splice(0,state.particles.length-160);
}
function handleGameplayEvents(snap){
 if(state.lastMatchId!==snap.matchId){
  state.lastMatchId=snap.matchId;state.lastEventId=0;
  state.visualX.clear();state.particles.length=0;
  $("combat-events").replaceChildren();
 }
 for(const event of snap.events||[]){
  if(!Number.isSafeInteger(event.id)||event.id<=state.lastEventId)continue;
  state.lastEventId=event.id;
  const [title,variant]=formatGameplayEvent(event);
  sparkle(event,snap);
  if(event.player===state.id&&event.kind==="damage"&&preferences.motion){
    const flash=$("impact-flash");flash.classList.remove("flash");void flash.offsetWidth;flash.classList.add("flash");
  }
  if(event.kind!=="dash"||event.player===state.id)playCue(event.kind);
  if(!preferences.notices||event.kind==="dash"&&event.player!==state.id)continue;
  const notice=document.createElement("div");notice.className="combat-event "+variant;notice.textContent=title;
  $("combat-events").prepend(notice);
  while($("combat-events").children.length>4)$("combat-events").lastChild.remove();
  setTimeout(()=>notice.remove(),3700);
 }
}
function safeStore(name,code,token){try{localStorage.setItem("neon-pilot-name",name);sessionStorage.setItem("neon-mp-"+code,token);}catch{}}
function connect(action,code="",token=""){
 if(state.joining||state.socket?.readyState===WebSocket.OPEN)return;
 state.joining=true;state.manual=false;
 const name=(ui.pilot.value.trim()||"Pilot").slice(0,16);ui.pilot.value=name;
 const scheme=location.protocol==="https:"?"wss:":"ws:";
 const ws=new WebSocket(scheme+"//"+location.host+"/ws");state.socket=ws;
 ws.addEventListener("open",()=>{state.joining=false;setOnline(true);send({action,code,name,token,color:state.color,hull:state.hull});});
 ws.addEventListener("message",event=>{let data;try{data=JSON.parse(event.data);}catch{return;}handle(data);});
 ws.addEventListener("error",()=>{state.joining=false;toast("Không kết nối được server. Chạy python multiplayer_server.py");});
 ws.addEventListener("close",()=>{
  if(state.socket!==ws)return;
  state.joining=false;setOnline(false);state.socket=null;
  if(!state.manual&&state.code){
    announce("Mất kết nối, đang nối lại phòng...");
    clearTimeout(state.reconnectTimer);
    state.reconnectTimer=setTimeout(()=>{
      if(state.socket||!state.code)return;
      let key="";try{key=sessionStorage.getItem("neon-mp-"+state.code)||"";}catch{}
      connect("join",state.code,key);
    },1800);
  }
 });
}
function handle(data){
 if(data.type==="error"){toast(data.message||"Thao tác không hợp lệ");ui.feedback.textContent=data.message||"";return;}
  if(data.type==="pong"){
    if(data.nonce===state.pingNonce){
      state.latency=Math.max(0,Math.round(performance.now()-state.pingSentAt));
      ui.ping.className="ping "+(state.latency<140?"good":"slow");
      ui.ping.textContent="● "+state.latency+" ms · "+(state.latency<140?"MẠNG ỔN ĐỊNH":"ĐỘ TRỄ CAO");
    }
    return;
  }
 if(data.type==="welcome"){
   state.id=data.id;state.token=data.token;state.code=data.room.code;state.room=data.room;
   safeStore(ui.pilot.value,state.code,data.token);
   history.replaceState(null,"",location.pathname+"?room="+encodeURIComponent(state.code));
   ui.joinControls.classList.add("hidden");ui.roomControls.classList.remove("hidden");
   ui.chatText.disabled=ui.chatSend.disabled=false;
   document.querySelectorAll("[data-emote]").forEach(button=>button.disabled=false);
   announce("Đã vào phòng "+state.code+". Chia sẻ mã cho bạn bè.");
   sendPing();
   renderRoom();
   return;
 }
 if(data.type==="room"){state.room=data;state.code=data.code;state.mode=data.mode;state.map=data.map;renderRoom();return;}
 if(data.type==="snapshot"){state.snapshot=data;state.latest=data;ui.overlay.classList.add("hidden");ui.results.classList.add("hidden");
   updateHud(data);handleGameplayEvents(data);return;}
 if(data.type==="results"){
    state.latest=null;state.snapshot=null;ui.results.classList.remove("hidden");ui.overlay.classList.add("hidden");
    $("results-rematch").classList.toggle("hidden",state.room?.host!==state.id);
    ui.resultsHeading.textContent=data.mode==="storm"?"METEOR STORM · KẾT QUẢ":data.mode==="race"?"CRYSTAL RACE · KẾT QUẢ":"CO-OP · KẾT QUẢ";
    ui.resultsBody.replaceChildren();
    const team=document.createElement("p");team.className="match-summary";team.textContent="Tổng điểm đội: "+(data.teamScore||0).toLocaleString("vi-VN")+" · "+Math.round(data.elapsed||0)+" giây · "+(data.rescues||0)+" lần cứu trợ"+(data.mode==="coop"?(data.objectiveComplete?" · NHIỆM VỤ HOÀN THÀNH":" · Nhiệm vụ chưa hoàn thành"):"");ui.resultsBody.append(team);
    for(const [index,p] of (data.ranking||[]).entries()){
      const line=document.createElement("div");line.className="result-player"+(p.id===state.id?" is-self":"");
      const rank=document.createElement("strong");rank.textContent="#"+(index+1)+" "+p.name;
      const score=document.createElement("span");score.textContent=p.score.toLocaleString("vi-VN")+" pts · "+p.lives+"♥ · "+(p.crystals||0)+"◇ · "+(p.powerups||0)+" vật phẩm · "+(p.rescues||0)+" cứu trợ";
      line.append(rank,score);ui.resultsBody.append(line);
    }
    const mine=(data.ranking||[]).find(p=>p.id===state.id);
    if(mine&&data.matchId&&!profile.seen.includes(data.matchId)){
      profile.matches++;profile.crystals+=mine.crystals||0;profile.bestStreak=Math.max(profile.bestStreak,mine.bestStreak||0);
      if(data.mode==="storm")profile.storms++;
      if(data.winners?.includes(state.id))profile.wins++;
      profile.seen.push(data.matchId);profile.seen=profile.seen.slice(-40);
      saveProfile();refreshProfile();
    }
    toast("Trận đấu đã kết thúc");return;
  }
 if(data.type==="chat"){message(data.player||"Pilot",data.text||"");return;}
 if(data.type==="emote"){message(data.player||"Pilot",data.text||"");if(data.id!==state.id)toast(data.player+": "+data.text);return;}
 if(data.type==="left"){resetLobby();return;}
}
function renderRoom(){
 const r=state.room;if(!r)return;
 const mine=r.players.find(p=>p.id===state.id);
 const isHost=r.host===state.id;
 ui.code.textContent=r.code;ui.lobbyCount.textContent=r.players.length+"/"+r.maxPlayers;
 ui.map.value=r.map;ui.mode.value=r.mode;ui.map.disabled=ui.mode.disabled=!isHost||r.state!=="lobby";
 ui.description.textContent=MAPS[r.map]?.name+" · "+(MODES[r.mode]||r.mode)+" · "+r.players.length+" phi công";
 ui.readyCount.textContent=r.players.filter(p=>p.ready).length+"/"+r.players.length+" sẵn sàng";
 ui.list.replaceChildren();
 for(const p of r.players){
   const row=document.createElement("div");row.className="player-item";const label=document.createElement("span");const dot=document.createElement("i");dot.style.background=p.color;label.append(dot,document.createTextNode(p.name+(p.id===r.host?" ★":"")+(p.id===state.id?" (Bạn)":"")));
   const status=document.createElement("span");status.textContent=p.connected?(p.ready?"READY":"CHƯA SẴN SÀNG"):"OFFLINE";row.append(label,status);ui.list.append(row);
 }
 ui.ready.disabled=r.state!=="lobby";ui.ready.textContent=mine?.ready?"↩ HỦY SẴN SÀNG":"✓ SẴN SÀNG";
 ui.start.classList.toggle("hidden",!isHost||r.state!=="lobby");
 ui.start.disabled=r.players.length<2||!r.players.every(p=>p.ready);
 ui.status.textContent=r.state==="running"?"ĐANG BAY":r.state==="results"?"ĐÃ KẾT THÚC":"ĐANG TẬP HỢP";
 ui.mapLabel.textContent=MAPS[r.map]?.name.toUpperCase()||r.map;
 ui.modeLabel.textContent=r.mode==="race"?"RACE":r.mode==="storm"?"STORM":"CO-OP";
 document.querySelectorAll("[data-hull],[data-color]").forEach(button=>button.disabled=r.state!=="lobby");
 if(mine&&(mine.hull!==state.hull||mine.color!==state.color)){
    state.hull=HULLS.includes(mine.hull)?mine.hull:"swift";state.color=PALETTE.includes(mine.color)?mine.color:"#73f8e5";syncHangar();
 }
 ui.field.style.setProperty("--accent",MAPS[r.map]?.accent||"#73f8e5");
 ui.overlay.classList.toggle("hidden",r.state==="running"||r.state==="results");
 if(r.state!=="running"){state.lastFireSent=null;state.manualFire=false;}
 if(r.state==="lobby"){ui.results.classList.add("hidden");ui.overlay.classList.remove("hidden");}
}
function updateHud(snap){
 ui.time.textContent=Math.floor(snap.remaining/60).toString().padStart(2,"0")+":"+Math.floor(snap.remaining%60).toString().padStart(2,"0");
 ui.wave.textContent=String(snap.wave).padStart(2,"0");
 ui.score.textContent=snap.teamScore.toLocaleString("vi-VN");
 const objective=$("objective-panel");
 const coop=state.room?.mode==="coop"&&state.room?.state==="running"&&snap.objective;
 objective.classList.toggle("hidden",!coop);
 if(coop){
   const current=Math.min(snap.objective.current,snap.objective.target),target=Math.max(1,snap.objective.target);
   $("objective-text").textContent=current+"/"+target+" tinh thể";
   $("objective-fill").style.width=Math.min(100,current/target*100)+"%";
   $("objective-status").textContent=snap.objective.completed?"✓ Hoàn thành! Đội đã nhận thưởng +100 điểm/người sống sót.":"Cùng nhặt tinh thể để mở khóa thưởng +100 điểm cho người còn sống.";
   objective.classList.toggle("completed",snap.objective.completed);
 }
 const own=snap.players.find(p=>p.id===state.id);
 if(own){
    $("spectator-banner").classList.toggle("hidden",own.lives>0||state.room?.state!=="running");
    ui.dash.disabled=own.lives<=0;
    $("fire-button").disabled=own.lives<=0;
    $("nova-button").disabled=own.lives<=0||own.nova<=0;
    $("ring-button").disabled=own.lives<=0||own.ring>0||own.ringReady>0;
    $("ring-button").textContent=own.ring>0?"◯ AN TOÀN "+Math.ceil(own.ring)+"s":own.ringReady>0?"◯ HỒI "+Math.ceil(own.ringReady)+"s":"◯ VÒNG";
    $("mp-weapon-level").textContent="LEVEL "+(own.weapon||1)+" / 7";
    const selected=own.weaponMode||state.weaponMode;state.weaponMode=selected;
    for(const mode of ["laser","triple","lightning"]){const btn=$("weapon-"+mode);btn.classList.toggle("selected",mode===selected);btn.setAttribute("aria-pressed",String(mode===selected));}
    state.ownX=own.x;state.dashReady=own.dash;
    $("self-kills").textContent=own.kills||0;
    $("self-weapon").textContent="LV."+(own.weapon||1);
    $("power-laser").textContent="🔫 LASER: CẤP "+(own.weapon||1);
    $("power-laser").classList.toggle("active",(own.weapon||1)>1);
    $("power-rapid").textContent="⚡ RAPID: "+(own.rapid>0?Math.ceil(own.rapid)+"s":"—");
    $("power-rapid").classList.toggle("active",own.rapid>0);
    $("nova-button").textContent="✷ NOVA ×"+(own.nova||0);
    ui.dash.textContent=own.dash>0?"DASH "+Math.ceil(own.dash)+"s":"⚡ DASH";
    $("self-name").textContent=own.name;$("self-score").textContent=own.score.toLocaleString("vi-VN");
    $("self-lives").textContent="♥".repeat(Math.max(0,own.lives))||"—";
    $("self-streak").textContent="×"+(own.streak||0);
    $("self-dash").textContent=own.dash>0?Math.ceil(own.dash)+"s":"SẴN SÀNG";
    for(const [key,active,label] of [["shield",own.shield,"⬡ KHIÊN"],["overdrive",own.overdrive>0,"⚡ OVERDRIVE"],["magnet",own.magnet>0,"🧲 MAGNET"]]){
      const el=$("power-"+key);el.classList.toggle("active",active);el.textContent=label+": "+(active?(key==="shield"?"ĐANG BẬT":Math.ceil(own[key])+"s"):"—");
    }
 }
 $("foes-count").textContent=String(snap.foes?.length||0);
 const boss=(snap.foes||[]).find(e=>e.kind==="boss");
 $("boss-count").textContent=boss?"ĐANG ĐẤU":"—";
 $("mp-boss-hud").classList.toggle("hidden",!boss);
 if(boss){$("mp-boss-fill").style.width=Math.max(0,boss.hp/boss.maxhp*100)+"%";$("mp-boss-health").textContent=Math.round(boss.hp/boss.maxhp*100)+"%";}
 if(performance.now()-state.lastBoardDraw>140){state.lastBoardDraw=performance.now();renderLiveRanking(snap.players);}
 if(state.latency===null)ui.ping.textContent="● "+snap.players.length+" NGƯỜI · ĐANG ĐO MẠNG";
}
function resetLobby(){
 state.manual=true;clearTimeout(state.reconnectTimer);
 if(state.socket){state.socket.close(1000,"Left room");state.socket=null;}
 state.room=null;state.snapshot=null;state.latest=null;state.id=null;state.token=null;state.code="";
 state.lastEventId=0;state.lastMatchId="";state.latency=null;
 state.lastFireSent=null;state.manualFire=false;
 state.visualX.clear();state.particles.length=0;
 $("objective-panel").classList.add("hidden");$("spectator-banner").classList.add("hidden");
 $("combat-events").replaceChildren();ui.dash.disabled=false;
 $("mp-boss-hud").classList.add("hidden");
 ui.joinControls.classList.remove("hidden");ui.roomControls.classList.add("hidden");
 ui.chatText.disabled=ui.chatSend.disabled=true;
  document.querySelectorAll("[data-emote]").forEach(button=>button.disabled=true);
  document.querySelectorAll("[data-hull],[data-color]").forEach(button=>button.disabled=false);
 ui.overlay.classList.remove("hidden");ui.results.classList.add("hidden");ui.status.textContent="ĐANG CHỜ PHÒNG";
 history.replaceState(null,"",location.pathname);setOnline(false);ui.chat.replaceChildren();announce("Kết nối phòng để chat cùng đồng đội.");
}
$("create-room").addEventListener("click",()=>connect("create"));
$("focus-create").addEventListener("click",()=>{document.querySelector("#lobby-panel").scrollIntoView({behavior:reduce?"instant":"smooth"});ui.pilot.focus();});
$("join-room").addEventListener("click",()=>{
 const code=ui.codeInput.value.trim().toUpperCase();
 if(!/^[A-Z2-9]{6}$/.test(code)){toast("Mã phòng phải có 6 ký tự");return;}
 let token="";try{token=sessionStorage.getItem("neon-mp-"+code)||"";}catch{}
 connect("join",code,token);
});
ui.codeInput.addEventListener("keydown",event=>{if(event.key==="Enter")$("join-room").click();});
ui.map.addEventListener("change",()=>send({action:"configure",map:ui.map.value,mode:ui.mode.value}));
ui.mode.addEventListener("change",()=>send({action:"configure",map:ui.map.value,mode:ui.mode.value}));
ui.ready.addEventListener("click",()=>{const own=state.room?.players.find(p=>p.id===state.id);send({action:"ready",value:!own?.ready});});
ui.start.addEventListener("click",()=>send({action:"start"}));
$("leave-room").addEventListener("click",()=>{send({action:"leave"});resetLobby();});
$("results-exit").addEventListener("click",()=>{send({action:"leave"});resetLobby();});
$("results-rematch").addEventListener("click",()=>send({action:"reset"}));
$("copy-invite").addEventListener("click",async()=>{
 const invite=location.origin+location.pathname+"?room="+encodeURIComponent(state.code);
 try{await navigator.clipboard.writeText(invite);toast("Đã sao chép link mời");}catch{toast("Link mời: "+invite);}
});
function renderLiveRanking(players){
 const box=$("live-scores");box.replaceChildren();
 const ranked=[...players].sort((a,b)=>state.room?.mode==="storm"?(b.lives-a.lives)||(b.score-a.score):b.score-a.score);
 ranked.forEach((p,index)=>{
  const row=document.createElement("div");row.className="live-score-row"+(p.id===state.id?" self":"");
  const rank=document.createElement("span");rank.textContent=String(index+1).padStart(2,"0");
  const label=document.createElement("span");label.className="live-player-name";
  const dot=document.createElement("i");dot.style.background=p.color;
  label.append(dot,document.createTextNode(p.name+(p.connected?"":" · OFFLINE")));
  const score=document.createElement("strong");score.textContent=p.score.toLocaleString("vi-VN");
  const lives=document.createElement("small");lives.textContent="♥"+p.lives;
  row.append(rank,label,score,lives);box.append(row);
 });
}
document.querySelectorAll("[data-emote]").forEach(button=>button.addEventListener("click",()=>send({action:"emote",key:button.dataset.emote})));
$("chat-form").addEventListener("submit",event=>{event.preventDefault();const text=ui.chatText.value.trim().slice(0,100);if(text&&send({action:"chat",text})){ui.chatText.value="";}});
const inputKeys=new Set();
let holding=0;
window.addEventListener("keydown",event=>{
 if(["INPUT","TEXTAREA","SELECT"].includes(document.activeElement?.tagName))return;
 const key=event.key.toLowerCase();
 if(["arrowleft","arrowright","a","d"," ","n","e","r","1","2","3"].includes(key))event.preventDefault();
 if(["1","2","3"].includes(key)&&!event.repeat){selectWeapon(({1:"laser",2:"triple",3:"lightning"})[key]);return;}
 if(key==="r"&&!event.repeat){send({action:"ring"});return;}
 if(key==="e"&&!event.repeat){send({action:"dash"});return;}
 if(key==="n"&&!event.repeat){send({action:"nova"});return;}
 inputKeys.add(key);
});
window.addEventListener("keyup",event=>inputKeys.delete(event.key.toLowerCase()));
window.addEventListener("blur",()=>{inputKeys.clear();holding=0;state.manualFire=false;state.lastFireSent=null;send({action:"input",direction:0});send({action:"shoot",active:false});});
for(const [id,dir] of [["move-left",-1],["move-right",1]]){
 const button=$(id);button.addEventListener("pointerdown",event=>{button.setPointerCapture(event.pointerId);holding=dir;});
 for(const type of ["pointerup","pointercancel","lostpointercapture"])button.addEventListener(type,()=>{if(holding===dir)holding=0;});
}
ui.dash.addEventListener("click",()=>send({action:"dash"}));
 $("nova-button").addEventListener("click",()=>send({action:"nova"}));
 $("ring-button").addEventListener("click",()=>send({action:"ring"}));
 function selectWeapon(mode){if(!["laser","triple","lightning"].includes(mode))return;
  state.weaponMode=mode;send({action:"weapon",mode});
  for(const m of ["laser","triple","lightning"]){const btn=$("weapon-"+m);btn.classList.toggle("selected",m===mode);btn.setAttribute("aria-pressed",String(m===mode));}
 }
 for(const m of ["laser","triple","lightning"])$("weapon-"+m).addEventListener("click",()=>selectWeapon(m));
 const fireButton=$("fire-button");
 fireButton.addEventListener("pointerdown",event=>{event.preventDefault();fireButton.setPointerCapture(event.pointerId);state.manualFire=true;});
 for(const kind of ["pointerup","pointercancel","lostpointercapture"])fireButton.addEventListener(kind,()=>{state.manualFire=false;});
 const auto=$("auto-shoot");try{const stored=localStorage.getItem("neon-mp-autofire");if(stored!==null)state.autoFire=stored!=="false";}catch{}
 auto.checked=state.autoFire;auto.addEventListener("change",()=>{state.autoFire=auto.checked;try{localStorage.setItem("neon-mp-autofire",String(state.autoFire));}catch{}});
ui.arena.addEventListener("pointerdown",event=>{if(state.room?.state!=="running")return;ui.arena.setPointerCapture(event.pointerId);state.pointer=event.clientX-ui.arena.getBoundingClientRect().left;});
ui.arena.addEventListener("pointermove",event=>{if(state.room?.state!=="running")return;if(event.pointerType==="mouse"||ui.arena.hasPointerCapture(event.pointerId))state.pointer=event.clientX-ui.arena.getBoundingClientRect().left;});
for(const type of ["pointerup","pointercancel"])ui.arena.addEventListener(type,()=>state.pointer=null);
ui.arena.addEventListener("pointerleave",event=>{if(event.pointerType==="mouse")state.pointer=null;});
function direction(){
 const left=inputKeys.has("a")||inputKeys.has("arrowleft"),right=inputKeys.has("d")||inputKeys.has("arrowright");
 if(left!==right)return left?-1:1;
 if(holding)return holding;
 if(state.pointer!==null){
  const width=ui.arena.getBoundingClientRect().width;
  const target=Math.max(0,Math.min(640,state.pointer/Math.max(1,width)*640));
  if(Math.abs(target-state.ownX)<13)return 0;
  return target<state.ownX?-1:1;
 }
 return 0;
}
function controlLoop(){
 if(state.room?.state==="running"){
  const dir=direction();const now=performance.now();
  if(dir!==state.input||now-state.lastSend>150){send({action:"input",direction:dir});state.input=dir;state.lastSend=now;}
   const firing=state.autoFire||state.manualFire||inputKeys.has(" ");
   if(firing!==state.lastFireSent){send({action:"shoot",active:firing});state.lastFireSent=firing;}
 }
 requestAnimationFrame(controlLoop);
}
requestAnimationFrame(controlLoop);
function resizeCanvas(){const rect=ui.arena.getBoundingClientRect(),dpr=Math.min(devicePixelRatio||1,2);ui.arena.width=Math.round(rect.width*dpr);ui.arena.height=Math.round(rect.height*dpr);ctx.setTransform(ui.arena.width/640,0,0,ui.arena.height/640,0,0);}
if("ResizeObserver" in window)new ResizeObserver(resizeCanvas).observe(ui.field);else window.addEventListener("resize",resizeCanvas);
resizeCanvas();
function render(now){
 const dt=Math.min(.05,(now-(state.lastRenderAt||now))/1000);state.lastRenderAt=now;
 const map=MAPS[state.room?.map]||MAPS.nebula;
 const grad=ctx.createLinearGradient(0,0,640,640);grad.addColorStop(0,map.color);grad.addColorStop(1,"#060a18");ctx.fillStyle=grad;ctx.fillRect(0,0,640,640);
 const halo=ctx.createRadialGradient(420,180,10,420,180,320);halo.addColorStop(0,map.accent+"4b");halo.addColorStop(1,"#00000000");ctx.fillStyle=halo;ctx.fillRect(0,0,640,640);
 for(const star of state.stars){
  const y=(star.y+(reduce?0:now*.006*star.drift))%640;ctx.fillStyle=map.stars;ctx.globalAlpha=Math.min(.8,star.r/2.5);ctx.fillRect(star.x,y,star.r,star.r);
 }
 ctx.globalAlpha=1;ctx.strokeStyle=map.accent+"22";ctx.lineWidth=1;
 for(let col=-8;col<=8;col++){ctx.beginPath();ctx.moveTo(320+col*3,190);ctx.lineTo(320+col*80,640);ctx.stroke();}
 const snap=state.snapshot;
 if(snap){
  for(const enemy of snap.foes||[]){
    ctx.save();ctx.translate(enemy.x,enemy.y);
    const colors={scout:"#ff9b83",zig:"#ffe184",diver:"#ff6da4",turret:"#b39aff",armored:"#78caff",phantom:"#8ff5c7",boss:"#ff7da7"};
    const color=colors[enemy.kind]||"#fda0be";
    ctx.fillStyle=color;ctx.shadowColor=color;ctx.shadowBlur=reduce?0:14;
    ctx.beginPath();
    if(enemy.kind==="boss"){
      ctx.moveTo(0,enemy.r);ctx.lineTo(-22,16);ctx.lineTo(-55,-10);ctx.lineTo(-39,-31);ctx.lineTo(-17,-20);ctx.lineTo(0,-enemy.r);ctx.lineTo(17,-20);ctx.lineTo(39,-31);ctx.lineTo(55,-10);ctx.lineTo(22,16);
    }else if(enemy.kind==="turret"||enemy.kind==="armored"){
      for(let i=0;i<8;i++){const a=i*Math.PI/4;i?ctx.lineTo(Math.cos(a)*enemy.r,Math.sin(a)*enemy.r):ctx.moveTo(Math.cos(a)*enemy.r,Math.sin(a)*enemy.r);}
    }else if(enemy.kind==="diver"){
      ctx.moveTo(0,enemy.r);ctx.lineTo(-enemy.r,-enemy.r);ctx.lineTo(enemy.r,-enemy.r);
    }else{
      ctx.moveTo(0,enemy.r);ctx.lineTo(-enemy.r,-enemy.r/2);ctx.lineTo(0,-enemy.r*.8);ctx.lineTo(enemy.r,-enemy.r/2);
    }
    ctx.closePath();ctx.fill();
    ctx.shadowBlur=0;ctx.fillStyle="#1a233e";ctx.fillRect(-6,-5,12,9);
    if(enemy.hp<enemy.maxhp&&enemy.kind!=="boss"){
      ctx.fillStyle="#2a2e49";ctx.fillRect(-enemy.r,-enemy.r-13,enemy.r*2,4);
      ctx.fillStyle="#9ff9db";ctx.fillRect(-enemy.r,-enemy.r-13,Math.max(0,enemy.r*2*enemy.hp/enemy.maxhp),4);
    }
    ctx.restore();
  }
  for(const beam of snap.beams||[]){
    ctx.save();ctx.strokeStyle="#b8a4ff";ctx.lineWidth=3;ctx.shadowColor="#bd9aff";ctx.shadowBlur=reduce?0:17;
    ctx.beginPath();ctx.moveTo(beam.x,beam.y);
    for(let i=1;i<7;i++){const t=i/7;ctx.lineTo(beam.x+(beam.tx-beam.x)*t+(reduce?0:Math.sin(i*7+now*.04)*9),beam.y+(beam.ty-beam.y)*t);}
    ctx.lineTo(beam.tx,beam.ty);ctx.stroke();ctx.restore();
  }
  for(const shot of snap.shots||[]){
    if(shot.side==="ally"){
      ctx.fillStyle=shot.mode==="triple"?"#ffe29f":"#87fff0";ctx.shadowColor=ctx.fillStyle;ctx.shadowBlur=reduce?0:8;
      ctx.fillRect(shot.x-2,shot.y-10,4,15);
    }else{
      ctx.fillStyle="#ff8f9a";ctx.shadowColor="#ff8299";ctx.shadowBlur=reduce?0:8;
      ctx.beginPath();ctx.arc(shot.x,shot.y,shot.r||5,0,Math.PI*2);ctx.fill();
    }
  }
  ctx.shadowBlur=0;
  for(const obj of snap.entities){
    ctx.save();ctx.translate(obj.x,obj.y);
    const palette={rock:"#c3aaff",crystal:map.accent,shield:"#ff85bd",overdrive:"#ffc16d",magnet:"#94caff",repair:"#87f5a8",revive:"#95ffe3",laser:"#8bf0df",rapid:"#ffe19d",nova:"#f6a5ff",ring:"#9cc7ff"};
    const color=palette[obj.type]||map.accent;
    ctx.shadowColor=color;ctx.shadowBlur=reduce?0:16;
    if(obj.type==="rock"){
      ctx.rotate(now*.0001);ctx.fillStyle="#515a80";ctx.strokeStyle="#b19ae6";
      ctx.beginPath();for(let i=0;i<9;i++){const angle=i*2*Math.PI/9,r=obj.r*(1+.13*Math.sin(i*7));i?ctx.lineTo(Math.cos(angle)*r,Math.sin(angle)*r):ctx.moveTo(Math.cos(angle)*r,Math.sin(angle)*r);}ctx.closePath();ctx.fill();ctx.stroke();
    }else{
      ctx.fillStyle=color;ctx.strokeStyle="#ffffffbf";ctx.lineWidth=1.5;
      ctx.beginPath();const sides=obj.type==="crystal"?4:6;
      for(let i=0;i<sides;i++){const angle=i*2*Math.PI/sides-Math.PI/2;i?ctx.lineTo(Math.cos(angle)*obj.r,Math.sin(angle)*obj.r):ctx.moveTo(Math.cos(angle)*obj.r,Math.sin(angle)*obj.r);}ctx.closePath();ctx.fill();ctx.stroke();
      ctx.shadowBlur=0;ctx.fillStyle="#08121d";ctx.textAlign="center";ctx.textBaseline="middle";ctx.font="bold 16px sans-serif";
      if(obj.type==="overdrive")ctx.fillText("⚡",0,0);
      if(obj.type==="magnet")ctx.fillText("U",0,0);
      if(obj.type==="repair")ctx.fillText("+",0,0);
      if(obj.type==="shield")ctx.fillText("◇",0,0);
      if(obj.type==="revive")ctx.fillText("+",0,0);
      if(obj.type==="laser")ctx.fillText("L",0,0);
      if(obj.type==="rapid")ctx.fillText("⚡",0,0);
      if(obj.type==="nova")ctx.fillText("✷",0,0);
      if(obj.type==="ring")ctx.fillText("◯",0,0);
    }
    ctx.restore();
   }
   for(const p of snap.players){
    ctx.save();
    const previous=state.visualX.get(p.id);
    const renderedX=previous===undefined?p.x:previous+(p.x-previous)*Math.min(1,dt*18);
    state.visualX.set(p.id,renderedX);
    ctx.translate(renderedX,p.y);
    if(!p.connected||p.lives<=0)ctx.globalAlpha=.25;
    if(p.shield||p.overdrive>0||p.magnet>0||p.ring>0){
      ctx.strokeStyle=p.ring>0?"#9dc7ff":p.shield?"#ff91c8":p.overdrive>0?"#ffc16d":"#97bcff";ctx.lineWidth=2;
      ctx.beginPath();ctx.arc(0,0,p.ring>0?43:p.magnet>0?32:25,0,2*Math.PI);ctx.stroke();
    }
    if(p.invulnerable)ctx.globalAlpha*=.7;
    if(!reduce&&p.lives>0){
     const alpha=ctx.globalAlpha;ctx.globalAlpha=alpha*.6;ctx.fillStyle=p.color;
     ctx.beginPath();ctx.moveTo(-5,9);ctx.lineTo(0,27+Math.sin(now*.035+p.x)*5);ctx.lineTo(5,9);ctx.closePath();ctx.fill();
     ctx.globalAlpha=alpha;
    }
    ctx.fillStyle=p.color;ctx.shadowColor=p.color;ctx.shadowBlur=reduce?0:18;
    ctx.beginPath();
     if(p.hull==="guardian"){
       ctx.moveTo(0,-19);ctx.lineTo(16,-6);ctx.lineTo(20,12);ctx.lineTo(9,9);ctx.lineTo(0,16);ctx.lineTo(-9,9);ctx.lineTo(-20,12);ctx.lineTo(-16,-6);
     }else if(p.hull==="interceptor"){
       ctx.moveTo(0,-23);ctx.lineTo(8,-4);ctx.lineTo(23,7);ctx.lineTo(21,15);ctx.lineTo(6,8);ctx.lineTo(0,15);ctx.lineTo(-6,8);ctx.lineTo(-21,15);ctx.lineTo(-23,7);ctx.lineTo(-8,-4);
     }else{
       ctx.moveTo(0,-21);ctx.lineTo(13,13);ctx.lineTo(0,7);ctx.lineTo(-13,13);
     }
     ctx.closePath();ctx.fill();
    ctx.shadowBlur=0;ctx.fillStyle="#f5f7ff";ctx.font="11px monospace";ctx.textAlign="center";ctx.fillText(p.name.slice(0,14),0,-31);
    ctx.fillStyle=p.lives>0?"#8affc9":"#ff8eac";ctx.font="9px monospace";ctx.fillText("♥".repeat(Math.max(0,p.lives))+" "+p.score,0,37);
    if(p.id===state.id){ctx.strokeStyle="#fff";ctx.lineWidth=1;ctx.strokeRect(-21,-26,42,51);}
    ctx.restore();}
 }
 for(const particle of state.particles){
   particle.x+=particle.vx*dt;particle.y+=particle.vy*dt;particle.life-=dt;
   ctx.globalAlpha=Math.max(0,Math.min(1,particle.life*1.7));
   ctx.fillStyle=particle.color;ctx.beginPath();ctx.arc(particle.x,particle.y,particle.size,0,Math.PI*2);ctx.fill();
 }
 ctx.globalAlpha=1;
 state.particles=state.particles.filter(p=>p.life>0);
 requestAnimationFrame(render);
}
requestAnimationFrame(render);
})();