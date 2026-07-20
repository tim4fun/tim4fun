const canvas = document.getElementById("game");
const ctx = canvas.getContext("2d");
const startScreen = document.getElementById("startScreen");
const gameOverScreen = document.getElementById("gameOverScreen");
const startBtn = document.getElementById("startBtn");
const restartBtn = document.getElementById("restartBtn");
const controls = document.getElementById("controls");
const hud = document.getElementById("hud");
const scoreEl = document.getElementById("score");
const speedEl = document.getElementById("speed");
const finalScoreEl = document.getElementById("finalScore");
const bestScoreEl = document.getElementById("bestScore");
const leftBtn = document.getElementById("leftBtn");
const rightBtn = document.getElementById("rightBtn");

let dpr = Math.min(window.devicePixelRatio || 1, 2);
let W = 0, H = 0, running = false, last = 0, spawnTimer = 0, roadOffset = 0;
let moveLeft = false, moveRight = false;
let score = 0, difficulty = 1, best = Number(localStorage.getItem("dorpsgarageBest") || 0);
let obstacles = [], particles = [];

const player = { x: 0, y: 0, w: 62, h: 108, speed: 380 };

function resize() {
  W = window.innerWidth; H = window.innerHeight;
  canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
  canvas.style.width = W + "px"; canvas.style.height = H + "px";
  ctx.setTransform(dpr,0,0,dpr,0,0);
  player.y = H - 150;
  if (!player.x) player.x = W/2 - player.w/2;
}
addEventListener("resize", resize, {passive:true}); resize();

function roadBounds() {
  const width = Math.min(W * 0.78, 520);
  return { x: (W-width)/2, w: width };
}

function resetGame() {
  score = 0; difficulty = 1; obstacles = []; particles = [];
  spawnTimer = 0; roadOffset = 0;
  const r = roadBounds();
  player.x = r.x + r.w/2 - player.w/2;
  running = true; last = performance.now();
  startScreen.classList.add("hidden");
  gameOverScreen.classList.add("hidden");
  controls.classList.remove("hidden");
  hud.classList.remove("hidden");
  requestAnimationFrame(loop);
}

function endGame() {
  running = false;
  controls.classList.add("hidden");
  hud.classList.add("hidden");
  if (navigator.vibrate) navigator.vibrate([120,60,160]);
  best = Math.max(best, Math.floor(score));
  localStorage.setItem("dorpsgarageBest", best);
  finalScoreEl.textContent = "Score: " + Math.floor(score);
  bestScoreEl.textContent = "Highscore: " + best;
  gameOverScreen.classList.remove("hidden");
}

function spawnObstacle() {
  const r = roadBounds();
  const lanes = 3, laneW = r.w / lanes;
  const lane = Math.floor(Math.random()*lanes);
  const w = Math.min(58, laneW*0.58), h = 92;
  obstacles.push({
    x: r.x + lane*laneW + laneW/2 - w/2,
    y: -h-20, w, h,
    speed: 260 + difficulty*28 + Math.random()*45,
    hue: Math.floor(Math.random()*360)
  });
}

function collide(a,b) {
  const padX = 9, padY = 8;
  return a.x+padX < b.x+b.w && a.x+a.w-padX > b.x &&
         a.y+padY < b.y+b.h && a.y+a.h-padY > b.y;
}

function explosion(x,y) {
  for(let i=0;i<28;i++) particles.push({
    x,y,vx:(Math.random()-.5)*360,vy:(Math.random()-.5)*360,
    life:.7+Math.random()*.5,size:3+Math.random()*7
  });
}

function update(dt) {
  const r = roadBounds();
  const dir = (moveRight?1:0)-(moveLeft?1:0);
  player.x += dir * player.speed * dt;
  player.x = Math.max(r.x+8, Math.min(r.x+r.w-player.w-8, player.x));
  roadOffset = (roadOffset + 330*dt*difficulty) % 72;
  spawnTimer -= dt;
  if (spawnTimer <= 0) {
    spawnObstacle();
    spawnTimer = Math.max(.42, 1.05 - difficulty*.055);
  }

  for (let i=obstacles.length-1;i>=0;i--) {
    const o=obstacles[i]; o.y += o.speed*dt;
    if (collide(player,o)) {
      explosion(player.x+player.w/2,player.y+player.h/2);
      endGame(); return;
    }
    if (o.y>H+120) { obstacles.splice(i,1); score += 10; }
  }
  score += dt*4;
  difficulty = 1 + Math.min(7, score/160);
  scoreEl.textContent = "Score " + Math.floor(score);
  speedEl.textContent = "Snelheid " + difficulty.toFixed(1);

  for(let i=particles.length-1;i>=0;i--){
    const p=particles[i]; p.life-=dt; p.x+=p.vx*dt; p.y+=p.vy*dt; p.vy+=350*dt;
    if(p.life<=0) particles.splice(i,1);
  }
}

function roundedRect(x,y,w,h,r,fill) {
  ctx.beginPath(); ctx.roundRect(x,y,w,h,r); ctx.fillStyle=fill; ctx.fill();
}

function drawRoad() {
  ctx.fillStyle="#72bd63"; ctx.fillRect(0,0,W,H);
  const r=roadBounds();
  ctx.fillStyle="#666b70"; ctx.fillRect(r.x,0,r.w,H);
  ctx.fillStyle="#d5d8db"; ctx.fillRect(r.x,0,6,H); ctx.fillRect(r.x+r.w-6,0,6,H);

  ctx.fillStyle="rgba(255,255,255,.78)";
  for(let lane=1;lane<3;lane++){
    const lx=r.x+r.w*lane/3;
    for(let y=-80+roadOffset;y<H+80;y+=72) ctx.fillRect(lx-3,y,6,36);
  }

  for(let y=-60+roadOffset*0.45;y<H+80;y+=120){
    ctx.fillStyle="#2f7d32";
    ctx.beginPath(); ctx.arc(Math.max(24,r.x-28),y,18,0,Math.PI*2); ctx.fill();
    ctx.beginPath(); ctx.arc(Math.min(W-24,r.x+r.w+28),y+55,18,0,Math.PI*2); ctx.fill();
  }
}

function drawCar(c, isPlayer=false) {
  ctx.save();
  ctx.shadowColor="rgba(0,0,0,.35)"; ctx.shadowBlur=12; ctx.shadowOffsetY=8;
  roundedRect(c.x,c.y,c.w,c.h,15,isPlayer?"#1677ff":`hsl(${c.hue},68%,52%)`);
  ctx.shadowColor="transparent";
  roundedRect(c.x+9,c.y+15,c.w-18,25,8,"#bfe8ff");
  roundedRect(c.x+9,c.y+c.h-36,c.w-18,20,7,"#25384b");
  ctx.fillStyle="#111";
  ctx.fillRect(c.x-4,c.y+18,7,23); ctx.fillRect(c.x+c.w-3,c.y+18,7,23);
  ctx.fillRect(c.x-4,c.y+c.h-41,7,23); ctx.fillRect(c.x+c.w-3,c.y+c.h-41,7,23);
  if(isPlayer){
    ctx.fillStyle="#fff"; ctx.font="bold 10px system-ui"; ctx.textAlign="center";
    ctx.fillText("DORPSGARAGE",c.x+c.w/2,c.y+59);
    ctx.fillStyle="#ffd54a"; ctx.fillRect(c.x+8,c.y+3,12,5); ctx.fillRect(c.x+c.w-20,c.y+3,12,5);
  }
  ctx.restore();
}

function draw() {
  ctx.clearRect(0,0,W,H);
  drawRoad();
  obstacles.forEach(o=>drawCar(o,false));
  drawCar(player,true);
  particles.forEach(p=>{
    ctx.globalAlpha=Math.max(0,p.life);
    ctx.fillStyle=p.life>.45?"#ffb300":"#e53935";
    ctx.beginPath(); ctx.arc(p.x,p.y,p.size,0,Math.PI*2); ctx.fill();
  });
  ctx.globalAlpha=1;
}

function loop(t) {
  if(!running) return;
  const dt=Math.min(.033,(t-last)/1000); last=t;
  update(dt); draw();
  if(running) requestAnimationFrame(loop);
}

function bindHold(el, direction) {
  const on=e=>{e.preventDefault(); if(direction==="left") moveLeft=true; else moveRight=true;};
  const off=e=>{e.preventDefault(); if(direction==="left") moveLeft=false; else moveRight=false;};
  el.addEventListener("pointerdown",on);
  el.addEventListener("pointerup",off);
  el.addEventListener("pointercancel",off);
  el.addEventListener("pointerleave",off);
}
bindHold(leftBtn,"left"); bindHold(rightBtn,"right");

addEventListener("keydown",e=>{if(e.key==="ArrowLeft")moveLeft=true;if(e.key==="ArrowRight")moveRight=true;});
addEventListener("keyup",e=>{if(e.key==="ArrowLeft")moveLeft=false;if(e.key==="ArrowRight")moveRight=false;});

canvas.addEventListener("pointerdown",e=>{
  if(!running)return;
  if(e.clientX<W/2) moveLeft=true; else moveRight=true;
});
canvas.addEventListener("pointerup",()=>{moveLeft=false;moveRight=false;});
canvas.addEventListener("pointercancel",()=>{moveLeft=false;moveRight=false;});

startBtn.addEventListener("click", resetGame);
restartBtn.addEventListener("click", resetGame);

draw();

if ("serviceWorker" in navigator) {
  addEventListener("load",()=>navigator.serviceWorker.register("sw.js").catch(()=>{}));
}
