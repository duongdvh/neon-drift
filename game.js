"use strict";
(() => {
const $ = id => document.getElementById(id);
const canvas = $("game"), ctx = canvas.getContext("2d");
if (!ctx) { $("overlay-copy").textContent = "Trình duyệt không hỗ trợ Canvas 2D."; return; }
const UI = {overlay:$("overlay"), title:$("overlay-title"), eyebrow:$("overlay-eyebrow"), copy:$("overlay-copy"), start:$("start-button"), menu:$("menu-button"), modes:$("mode-grid"), hint:$("overlay-hint"), result:$("result"), scoreForm:$("score-form"), saveStatus:$("save-status"), name:$("pilot-name"), submit:$("submit-score"), score:$("score"), time:$("time"), combo:$("combo"), lives:$("lives"), status:$("flight-status"), mode:$("mode-label"), pause:$("pause-badge"), pauseButton:$("pause-button"), toast:$("toast"), rows:$("leaderboard-rows"), best:$("best-score"), flights:$("total-flights"), crystals:$("total-crystals"), achievements:$("achievements")};
const MODES = {endless:{label:"ENDLESS",lives:1,duration:0},sprint:{label:"SPRINT · 90S",lives:1,duration:90},training:{label:"TRAINING",lives:3,duration:0}};
const ACHIEVEMENTS = [
  {id:"first",title:"First Flight",hint:"Hoàn thành chuyến bay đầu tiên",check:s=>s.flights>=1},
  {id:"collector",title:"Crystal Hunter",hint:"Thu thập tổng cộng 30 tinh thể",check:s=>s.crystals>=30},
  {id:"survivor",title:"Void Survivor",hint:"Bay liên tục 60 giây",check:s=>s.longest>=60},
  {id:"ace",title:"Ace Pilot",hint:"Đạt 1.000 điểm trong một chuyến",check:s=>s.highest>=1000}
];
const storeKey="neon-drift-v2", oldBestKey="neon-drift-best";
function readStore(){try{const v=JSON.parse(localStorage.getItem(storeKey)||"{}");const best=Number(localStorage.getItem(oldBestKey)||0);return {flights:Math.max(0,Number(v.flights)||0),crystals:Math.max(0,Number(v.crystals)||0),longest:Math.max(0,Number(v.longest)||0),highest:Math.max(0,Number(v.highest)||0),best:{endless:Math.max(best,Number(v.best?.endless)||0),sprint:Math.max(0,Number(v.best?.sprint)||0),training:Math.max(0,Number(v.best?.training)||0)},unlocked:Array.isArray(v.unlocked)?v.unlocked:[]};}catch{return {flights:0,crystals:0,longest:0,highest:0,best:{endless:0,sprint:0,training:0},unlocked:[]};}}
let progress=readStore();
function saveStore(){try{localStorage.setItem(storeKey,JSON.stringify(progress));}catch{}}
const game = {state:"ready",mode:"endless",score:0,elapsed:0,spawnClock:0,powerClock:0,combo:0,comboTime:0,lives:1,shield:0,invulnerable:0,crystals:0,shots:0,objects:[],particles:[],stars:[],texts:[],width:450,height:430,shake:0,animation:0,lastFrame:0,sound:false,reduced:matchMedia("(prefers-reduced-motion: reduce)").matches,stick:0,pointer:null,keys:new Set(),sent:false,board:"endless"};
const player={x:225,y:390,target:225,radius:12};
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const pad=n=>String(Math.max(0,Math.floor(n))).padStart(6,"0");
const clock=n=>String(Math.floor(n/60)).padStart(2,"0")+":"+String(Math.floor(n%60)).padStart(2,"0");
const rand=(a,b)=>a+Math.random()*(b-a);
function resize(){
  const rect=canvas.getBoundingClientRect();const oldWidth=game.width;
  game.width=Math.max(260,rect.width||450);game.height=Math.max(260,rect.height||430);
  const dpr=Math.min(devicePixelRatio||1,2);
  canvas.width=Math.round(game.width*dpr);canvas.height=Math.round(game.height*dpr);
  ctx.setTransform(dpr,0,0,dpr,0,0);
  player.y=game.height-43;player.x=clamp(player.x/Math.max(oldWidth,1)*game.width,18,game.width-18);player.target=player.x;
  game.stars=Array.from({length:game.reduced?45:100},()=>({x:Math.random()*game.width,y:Math.random()*game.height,size:rand(.5,2),speed:rand(8,46)}));
}
function updateProgress(){
  UI.best.textContent=pad(progress.best[game.mode]);
  UI.flights.textContent=String(progress.flights);
  UI.crystals.textContent=String(progress.crystals);
  UI.achievements.replaceChildren();
  for(const a of ACHIEVEMENTS){
    const li=document.createElement("div");li.className="achievement "+(progress.unlocked.includes(a.id)?"unlocked":"locked");
    const medal=document.createElement("span");medal.className="medal";medal.textContent=progress.unlocked.includes(a.id)?"✦":"◇";
    const content=document.createElement("div");const strong=document.createElement("strong");strong.textContent=a.title;
    const small=document.createElement("small");small.textContent=a.hint;content.append(strong,small);li.append(medal,content);UI.achievements.append(li);
  }
}
function award(){
  for(const a of ACHIEVEMENTS)if(!progress.unlocked.includes(a.id)&&a.check(progress)){progress.unlocked.push(a.id);toast("THÀNH TÍCH: "+a.title);}
}
let toastTimer;
function toast(message){UI.toast.textContent=message;UI.toast.classList.remove("hidden");clearTimeout(toastTimer);toastTimer=setTimeout(()=>UI.toast.classList.add("hidden"),1600);}
let audioCtx;
function sound(freq=440,length=.085,type="sine"){
  if(!game.sound)return;
  try{audioCtx??=new (window.AudioContext||window.webkitAudioContext)();if(audioCtx.state==="suspended")audioCtx.resume();
    const osc=audioCtx.createOscillator(),gain=audioCtx.createGain(),now=audioCtx.currentTime;
    osc.type=type;osc.frequency.setValueAtTime(freq,now);osc.frequency.exponentialRampToValueAtTime(Math.max(65,freq*.66),now+length);
    gain.gain.setValueAtTime(.045,now);gain.gain.exponentialRampToValueAtTime(.001,now+length);
    osc.connect(gain).connect(audioCtx.destination);osc.start(now);osc.stop(now+length);
  }catch{}
}
function particleBurst(x,y,color,count=12){
 if(game.reduced)return;
 for(let i=0;i<count;i++){const a=rand(0,Math.PI*2),speed=rand(30,155);game.particles.push({x,y,vx:Math.cos(a)*speed,vy:Math.sin(a)*speed,life:rand(.3,.7),size:rand(1,3),color});}
 game.particles.splice(240);
}
function floating(x,y,text,color="#83f7e1"){if(game.reduced)return;game.texts.push({x,y,label:text,color,life:1.1});}
function updateHUD(){
 UI.score.textContent=pad(game.score);UI.time.textContent=clock(MODES[game.mode].duration?Math.max(0,MODES[game.mode].duration-game.elapsed):game.elapsed);
 UI.combo.textContent="×"+Math.max(1,game.combo);UI.lives.textContent=(game.shield?"⬡ ":"")+(game.mode==="training"?"♥ "+game.lives:game.lives?"●":"—");
}
function setMode(value){
 if(!MODES[value]||game.state==="playing"||game.state==="paused")return;
 game.mode=value;UI.mode.textContent=MODES[value].label;
 document.querySelectorAll("[data-mode]").forEach(el=>{const selected=el.dataset.mode===value;el.classList.toggle("selected",selected);el.setAttribute("aria-pressed",String(selected));});
 UI.best.textContent=pad(progress.best[value]);updateHUD();
}
function showOverlay(which){
  UI.overlay.classList.remove("hidden");UI.pause.classList.add("hidden");
  UI.pauseButton.disabled=true;UI.result.classList.add("hidden");UI.scoreForm.classList.add("hidden");
  UI.saveStatus.textContent="";UI.start.disabled=false;UI.menu.classList.toggle("hidden",which!=="over");
  UI.modes.classList.toggle("hidden",which==="over");
  if(which==="ready"){UI.eyebrow.textContent="FLIGHT SYSTEMS ONLINE";UI.title.innerHTML="Ready for<br>launch?";UI.copy.textContent="Chọn chế độ rồi bắt đầu chuyến bay.";UI.start.innerHTML="BẮT ĐẦU BAY <span>→</span>";UI.hint.textContent="SPACE / ENTER ĐỂ BẮT ĐẦU";}
  if(which==="over"){UI.eyebrow.textContent="MISSION COMPLETE";UI.title.innerHTML=game.lives<=0?"Flight<br>terminated.":"Sector<br>cleared.";UI.copy.textContent="Một hành trình kết thúc, kỷ lục mới đang chờ.";UI.start.innerHTML="CHƠI LẠI <span>↻</span>";UI.hint.textContent="SPACE / ENTER ĐỂ THỬ LẠI";
    UI.result.textContent="ĐIỂM "+Math.floor(game.score).toLocaleString("vi-VN")+" · "+clock(game.elapsed)+" · "+MODES[game.mode].label;UI.result.classList.remove("hidden");
    if(game.mode!=="training"&&game.score>0)UI.scoreForm.classList.remove("hidden");
  }
}
function reset(){
  game.score=0;game.elapsed=0;game.spawnClock=0;game.powerClock=0;game.combo=0;game.comboTime=0;game.shield=0;game.invulnerable=1.2;game.lives=MODES[game.mode].lives;game.crystals=0;
  game.objects.length=0;game.particles.length=0;game.texts.length=0;game.sent=false;game.shake=0;
  player.x=game.width/2;player.target=player.x;game.pointer=null;game.stick=0;game.keys.clear();
}
function start(){
 if(game.state==="playing"||game.state==="paused")return;
 reset();game.state="playing";UI.overlay.classList.add("hidden");UI.pause.classList.add("hidden");UI.pauseButton.disabled=false;UI.pauseButton.textContent="⏸ Tạm dừng";UI.status.textContent="IN FLIGHT";
 updateHUD();canvas.focus({preventScroll:true});sound(630,.12,"triangle");
}
function pause(force=false){
 if(game.state==="playing"){game.state="paused";UI.pause.classList.remove("hidden");UI.pauseButton.textContent="▶ Tiếp tục";UI.status.textContent="PAUSED";}
 else if(game.state==="paused"&&!force){game.state="playing";UI.pause.classList.add("hidden");UI.pauseButton.textContent="⏸ Tạm dừng";UI.status.textContent="IN FLIGHT";canvas.focus({preventScroll:true});}
}
function quit(){if(game.state!=="paused")return;game.state="ready";game.pointer=null;game.keys.clear();UI.status.textContent="SYSTEMS READY";showOverlay("ready");}
function finish(){
 if(game.state!=="playing")return;
 game.state="over";game.pointer=null;game.keys.clear();game.stick=0;UI.status.textContent="FLIGHT COMPLETE";
 progress.flights++;progress.crystals+=game.crystals;progress.longest=Math.max(progress.longest,game.elapsed);
 progress.highest=Math.max(progress.highest,Math.floor(game.score));progress.best[game.mode]=Math.max(progress.best[game.mode],Math.floor(game.score));
 award();saveStore();updateProgress();sound(165,.3,"sawtooth");showOverlay("over");
}
function spawn(kind){
 let r=kind==="rock"?rand(12,25):kind==="elite"?rand(22,32):kind==="shield"?12:10;
 const x=rand(r+4,Math.max(r+5,game.width-r-4));
 const speed=rand(105,170)+Math.min(135,game.elapsed*1.6);
 game.objects.push({kind,x,y:-r-10,r,v:speed*(kind==="crystal"?.9:kind==="shield"?.8:1),rot:rand(0,Math.PI*2),spin:rand(-2.2,2.2),vertices:Array.from({length:10},()=>rand(.78,1.13))});
}
function update(dt){
 game.elapsed+=dt;game.spawnClock+=dt;game.powerClock+=dt;
 const duration=MODES[game.mode].duration;
 if(duration&&game.elapsed>=duration){game.elapsed=duration;finish();return;}
 let movement=game.stick;
 if(game.keys.has("arrowleft")||game.keys.has("a"))movement--;
 if(game.keys.has("arrowright")||game.keys.has("d"))movement++;
 if(game.pointer!==null)player.target=game.pointer;
 else if(movement!==0)player.target+=clamp(movement,-1,1)*(300+Math.min(130,game.elapsed*2))*dt;
 player.target=clamp(player.target,18,game.width-18);player.x+=(player.target-player.x)*Math.min(1,dt*17);
 game.invulnerable=Math.max(0,game.invulnerable-dt);game.comboTime=Math.max(0,game.comboTime-dt);if(game.comboTime<=0)game.combo=0;
 const interval=clamp(.82-game.elapsed*.004,.36,.82);
 if(game.spawnClock>=interval){game.spawnClock=0;const roll=Math.random();spawn(roll<.19?"crystal":roll<.24&&game.elapsed>25?"elite":"rock");}
 if(game.powerClock>=12){game.powerClock=0;spawn("shield");}
 game.score+=dt*(3+Math.min(9,game.elapsed/25));
 for(let i=game.objects.length-1;i>=0;i--){
   const item=game.objects[i];item.y+=item.v*dt;item.rot+=item.spin*dt;
   if(item.y>game.height+item.r){game.objects.splice(i,1);continue;}
   const radius=item.r+(item.kind==="rock"||item.kind==="elite"?9:12);
   if((item.x-player.x)**2+(item.y-player.y)**2>radius**2)continue;
   game.objects.splice(i,1);
   if(item.kind==="crystal"){game.combo=Math.min(10,game.combo+1);game.comboTime=2.5;game.crystals++;
      const gained=10+game.combo*3;game.score+=gained;particleBurst(item.x,item.y,"#73f8e5",12);floating(item.x,item.y,"+"+gained);sound(520+game.combo*44,.09);continue;}
   if(item.kind==="shield"){game.shield=1;game.score+=5;particleBurst(item.x,item.y,"#ff76bd",14);floating(item.x,item.y,"SHIELD","#ff9ed6");sound(760,.13,"triangle");continue;}
   if(game.invulnerable>0)continue;
   if(game.shield){game.shield=0;game.invulnerable=1.4;game.shake=6;particleBurst(item.x,item.y,"#ff76bd",20);floating(item.x,item.y,"SHIELD BROKEN","#ff9ed6");sound(180,.16,"sawtooth");continue;}
   game.lives--;game.invulnerable=1.4;game.shake=10;particleBurst(item.x,item.y,"#a88fff",22);sound(120,.22,"sawtooth");
   if(game.lives<=0){finish();return;}
   toast("MẤT 1 MẠNG · CÒN "+game.lives);
 }
 for(const p of game.particles){p.x+=p.vx*dt;p.y+=p.vy*dt;p.life-=dt;}
 game.particles=game.particles.filter(p=>p.life>0);
 for(const t of game.texts){t.y-=25*dt;t.life-=dt;}
 game.texts=game.texts.filter(t=>t.life>0);
 game.shake=Math.max(0,game.shake-25*dt);
 updateHUD();
}
function background(dt){
 const w=game.width,h=game.height;const grad=ctx.createLinearGradient(0,0,0,h);
 grad.addColorStop(0,"#111937");grad.addColorStop(.52,"#0b1024");grad.addColorStop(1,"#080c1a");ctx.fillStyle=grad;ctx.fillRect(0,0,w,h);
 const halo=ctx.createRadialGradient(w*.58,h*.35,8,w*.58,h*.35,w*.56);halo.addColorStop(0,"#3b326b70");halo.addColorStop(1,"#16152500");ctx.fillStyle=halo;ctx.fillRect(0,0,w,h);
 for(const s of game.stars){if(game.state==="playing"&&!game.reduced)s.y+=s.speed*dt;if(s.y>h)s.y=0;ctx.fillStyle="#c1c8ff";ctx.globalAlpha=clamp(s.size*.32,.12,.7);ctx.fillRect(s.x,s.y,s.size,s.size);}
 ctx.globalAlpha=1;ctx.save();ctx.strokeStyle="#7a88d11a";const horizon=h*.32;
 for(let i=-8;i<=8;i++){ctx.beginPath();ctx.moveTo(w*.5+i*3,horizon);ctx.lineTo(w*.5+i*w*.135,h);ctx.stroke();}
 for(let i=0;i<10;i++){const phase=(i/10+game.elapsed*.065)%1;const y=horizon+phase*phase*(h-horizon);ctx.beginPath();ctx.moveTo(0,y);ctx.lineTo(w,y);ctx.stroke();}
 ctx.restore();
}
function asteroid(o){
 ctx.save();ctx.translate(o.x,o.y);ctx.rotate(o.rot);ctx.shadowColor=o.kind==="elite"?"#fa6a94":"#9d91ff";ctx.shadowBlur=game.reduced?0:11;
 const g=ctx.createRadialGradient(-o.r*.3,-o.r*.3,1,0,0,o.r*1.2);g.addColorStop(0,o.kind==="elite"?"#d47c96":"#777f9d");g.addColorStop(.65,"#454660");g.addColorStop(1,"#181c33");ctx.fillStyle=g;
 ctx.beginPath();o.vertices.forEach((v,i)=>{const a=i*Math.PI*2/o.vertices.length,x=Math.cos(a)*o.r*v,y=Math.sin(a)*o.r*v;i?ctx.lineTo(x,y):ctx.moveTo(x,y);});ctx.closePath();ctx.fill();ctx.strokeStyle=o.kind==="elite"?"#ff95ac":"#b2a7ef";ctx.lineWidth=1;ctx.stroke();ctx.restore();
}
function pickup(o){
 ctx.save();ctx.translate(o.x,o.y);ctx.rotate(o.rot);ctx.shadowColor=o.kind==="shield"?"#ff76bd":"#73f8e5";ctx.shadowBlur=game.reduced?0:20;ctx.fillStyle=o.kind==="shield"?"#ff91c8":"#7cfbe4";
 ctx.beginPath();if(o.kind==="shield"){for(let i=0;i<10;i++){const a=i*Math.PI/5-Math.PI/2,r=o.r*(i%2?.55:1);i?ctx.lineTo(Math.cos(a)*r,Math.sin(a)*r):ctx.moveTo(Math.cos(a)*r,Math.sin(a)*r);}}else{ctx.moveTo(0,-o.r);ctx.lineTo(o.r*.82,0);ctx.lineTo(0,o.r);ctx.lineTo(-o.r*.82,0);}ctx.closePath();ctx.fill();ctx.strokeStyle="#fff";ctx.stroke();ctx.restore();
}
function ship(timestamp){
 ctx.save();ctx.translate(player.x,player.y);
 if(game.invulnerable>0&&Math.floor(timestamp/115)%2)ctx.globalAlpha=.48;
 if(game.shield){ctx.strokeStyle="#ff90cd";ctx.shadowColor="#ff76bd";ctx.shadowBlur=game.reduced?0:12;ctx.lineWidth=2;ctx.beginPath();ctx.arc(0,0,25,0,Math.PI*2);ctx.stroke();}
 const wing=ctx.createLinearGradient(-15,0,15,0);wing.addColorStop(0,"#8f83f5");wing.addColorStop(.5,"#f1fffb");wing.addColorStop(1,"#76f8e6");ctx.fillStyle=wing;ctx.shadowBlur=game.reduced?0:15;ctx.shadowColor="#73f8e5";
 ctx.beginPath();ctx.moveTo(0,-19);ctx.lineTo(7,-3);ctx.lineTo(15,12);ctx.lineTo(5,7);ctx.lineTo(0,14);ctx.lineTo(-5,7);ctx.lineTo(-15,12);ctx.lineTo(-7,-3);ctx.closePath();ctx.fill();
 ctx.shadowBlur=0;ctx.fillStyle="#29324e";ctx.beginPath();ctx.moveTo(0,-10);ctx.lineTo(3,2);ctx.lineTo(-3,2);ctx.fill();
 if(game.state==="playing"&&!game.reduced){ctx.fillStyle="#7dfbe3";ctx.beginPath();ctx.ellipse(0,17,3,rand(4,9),0,0,Math.PI*2);ctx.fill();}
 ctx.restore();
}
function render(dt,timestamp){
 ctx.save();
 if(game.shake&&!game.reduced)ctx.translate(rand(-game.shake,game.shake),rand(-game.shake,game.shake));
 background(dt);
 for(const o of game.objects){if(o.kind==="rock"||o.kind==="elite")asteroid(o);else pickup(o);}
 for(const p of game.particles){ctx.globalAlpha=clamp(p.life*2,0,1);ctx.fillStyle=p.color;ctx.beginPath();ctx.arc(p.x,p.y,p.size,0,Math.PI*2);ctx.fill();}
 ctx.globalAlpha=1;ship(timestamp);
 for(const t of game.texts){ctx.globalAlpha=clamp(t.life,0,1);ctx.fillStyle=t.color;ctx.textAlign="center";ctx.font="bold 12px monospace";ctx.fillText(t.label,t.x,t.y);}
 ctx.restore();ctx.globalAlpha=1;
}
function loop(timestamp){const dt=clamp((timestamp-(game.lastFrame||timestamp))/1000,0,.05);game.lastFrame=timestamp;
 if(game.state==="playing")update(dt);
 render(dt,timestamp);
 game.animation=requestAnimationFrame(loop);
}
async function loadScores(){
 UI.rows.innerHTML='<div class="loading">Đang tải bảng xếp hạng...</div>';
 try{const response=await fetch("/api/scores?mode="+encodeURIComponent(game.board),{cache:"no-store"});if(!response.ok)throw Error("Server unavailable");
 const data=await response.json();if(!Array.isArray(data))throw Error("Bad API response");
 UI.rows.replaceChildren();
 if(!data.length){UI.rows.innerHTML='<div class="empty">Chưa có điểm số. Hãy trở thành phi công đầu tiên!</div>';return;}
 data.slice(0,10).forEach((entry,index)=>{const row=document.createElement("div");row.className="rank-row";
 const rank=document.createElement("span");rank.className="rank-num";rank.textContent="#"+String(index+1).padStart(2,"0");
 const name=document.createElement("span");name.textContent=String(entry.name||"Pilot").slice(0,16);
 const score=document.createElement("span");score.className="rank-score";score.textContent=Math.max(0,Number(entry.score)||0).toLocaleString("vi-VN");row.append(rank,name,score);UI.rows.append(row);});
 }catch{UI.rows.innerHTML='<div class="empty">Bảng cộng đồng cần chạy bằng python server.py. Kỷ lục cá nhân vẫn được lưu.</div>';}
}
async function submitScore(event){
 event.preventDefault();if(game.state!=="over"||game.sent||game.mode==="training")return;
 UI.submit.disabled=true;UI.saveStatus.textContent="Đang lưu...";
 const name=UI.name.value.trim().slice(0,16)||"Pilot";
 try{const res=await fetch("/api/scores",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({name,score:Math.floor(game.score),mode:game.mode,duration:Math.round(game.elapsed*1000)})});
 const data=await res.json();if(!res.ok)throw Error(data.error||"Không thể lưu điểm");
 game.sent=true;UI.saveStatus.textContent="Đã lưu điểm. Chúc mừng phi công!";UI.scoreForm.querySelector("input").disabled=true;
 game.board=game.mode;setLeaderboardButtons();await loadScores();
 }catch(err){UI.saveStatus.textContent="Không lưu được điểm online: "+err.message+". Kỷ lục trên máy vẫn an toàn.";}
 finally{if(!game.sent)UI.submit.disabled=false;}
}
function setLeaderboardButtons(){document.querySelectorAll("[data-board]").forEach(el=>{const active=el.dataset.board===game.board;el.classList.toggle("selected",active);el.setAttribute("aria-pressed",String(active));});}
document.querySelectorAll("[data-mode]").forEach(button=>button.addEventListener("click",()=>setMode(button.dataset.mode)));
document.querySelectorAll("[data-board]").forEach(button=>button.addEventListener("click",()=>{game.board=button.dataset.board;setLeaderboardButtons();loadScores();}));
UI.start.addEventListener("click",()=>{UI.name.disabled=false;start();});
UI.menu.addEventListener("click",()=>{game.state="ready";showOverlay("ready");});
$("score-form").addEventListener("submit",submitScore);
$("resume-button").addEventListener("click",()=>pause());
$("quit-button").addEventListener("click",quit);
UI.pauseButton.addEventListener("click",()=>pause());
$("sound-toggle").addEventListener("click",event=>{game.sound=!game.sound;event.currentTarget.setAttribute("aria-pressed",String(game.sound));event.currentTarget.textContent="Âm thanh: "+(game.sound?"Bật":"Tắt");if(game.sound)sound(640,.08);});
$("motion-button").addEventListener("click",event=>{game.reduced=!game.reduced;event.currentTarget.setAttribute("aria-pressed",String(game.reduced));event.currentTarget.textContent="Hiệu ứng: "+(game.reduced?"Giảm":"Bật");resize();});
const dialog=$("help-dialog");
$("how-button").addEventListener("click",()=>{if(game.state==="playing")pause(true);dialog.showModal();});
$("close-help").addEventListener("click",()=>dialog.close());
$("help-confirm").addEventListener("click",()=>dialog.close());
window.addEventListener("keydown",event=>{
 const key=event.key.toLowerCase();
 if(["arrowleft","arrowright"," "].includes(key)&&!["INPUT","TEXTAREA","BUTTON"].includes(document.activeElement?.tagName))event.preventDefault();
 if(dialog.open||["INPUT","TEXTAREA"].includes(document.activeElement?.tagName))return;
 game.keys.add(key);
 if(!event.repeat&&["p","escape"].includes(key)){if(game.state==="playing"||game.state==="paused"){event.preventDefault();pause();}}
 else if(!event.repeat&&[" ","enter"].includes(key)&&["ready","over"].includes(game.state)&&document.activeElement?.tagName!=="BUTTON"){event.preventDefault();start();}
});
window.addEventListener("keyup",event=>game.keys.delete(event.key.toLowerCase()));
window.addEventListener("blur",()=>{game.keys.clear();game.stick=0;if(game.state==="playing")pause(true);});
document.addEventListener("visibilitychange",()=>{if(document.hidden&&game.state==="playing")pause(true);});
canvas.addEventListener("pointerdown",event=>{if(game.state!=="playing")return;canvas.setPointerCapture(event.pointerId);game.pointer=clamp(event.clientX-canvas.getBoundingClientRect().left,18,game.width-18);});
canvas.addEventListener("pointermove",event=>{if(game.state!=="playing")return;if(event.pointerType==="mouse"||canvas.hasPointerCapture(event.pointerId))game.pointer=clamp(event.clientX-canvas.getBoundingClientRect().left,18,game.width-18);});
canvas.addEventListener("pointerup",()=>game.pointer=null);
canvas.addEventListener("pointercancel",()=>game.pointer=null);
canvas.addEventListener("pointerleave",event=>{if(event.pointerType==="mouse")game.pointer=null;});
for(const [id,direction] of [["touch-left",-1],["touch-right",1]]){
 const el=$(id);el.addEventListener("pointerdown",event=>{event.preventDefault();el.setPointerCapture(event.pointerId);game.stick=direction;});
 for(const type of ["pointerup","pointercancel","lostpointercapture"])el.addEventListener(type,()=>{if(game.stick===direction)game.stick=0;});
}
let resizeObserver;
if("ResizeObserver" in window){resizeObserver=new ResizeObserver(()=>resize());resizeObserver.observe($("canvas-wrap"));}
else window.addEventListener("resize",resize);
resize();updateProgress();setMode("endless");showOverlay("ready");updateHUD();loadScores();game.animation=requestAnimationFrame(loop);
})();