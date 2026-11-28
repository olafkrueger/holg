// HOLG Stars screen: canvas drawing, one-finger steering, controls and dialogs. Game rules live in game.js.
import { Game, LEVELS, W, H, PLAYER_Y } from './game.js';

const translations = {
  de: {
    back:'Zurück', backLabel:'Zurück zu Spielen', controlsLabel:'Spiel', title:'Sterne',
    fieldLabel:'Spielfeld – Finger auflegen, das Schiff fliegt dorthin und schießt von selbst',
    pauseLabel:'Pause', resumeLabel:'Weiter spielen', newLabel:'Neues Spiel',
    levelLabel:'Tempo {n} von 3 – tippen zum Ändern', handLabel:'Bedienung für die andere Hand',
    newQuestion:'Neues Spiel?', yes:'Ja', no:'Nein', lookLabel:'Spielfeld ansehen', againLabel:'Nochmal spielen',
    scoreLabel:'{n} Punkte', highLabel:'Neuer Rekord: {n} Punkte'
  },
  en: {
    back:'Back', backLabel:'Back to games', controlsLabel:'Game', title:'Stars',
    fieldLabel:'Play field – put a finger down, the ship flies there and fires by itself',
    pauseLabel:'Pause', resumeLabel:'Continue', newLabel:'New game',
    levelLabel:'Speed {n} of 3 – tap to change', handLabel:'Controls for the other hand',
    newQuestion:'New game?', yes:'Yes', no:'No', lookLabel:'Look at the field', againLabel:'Play again',
    scoreLabel:'{n} points', highLabel:'New record: {n} points'
  }
};
const KEYS = {game:'holg-stars-game', level:'holg-stars-level', hand:'holg-stars-hand', high:'holg-stars-high', language:'holg-language'};
const STEP = 1 / 60, COUNTDOWN = 3, RESULT_DELAY = 1200, SMOOTHING = 10;
const COLORS = {
  skyTop:'#161d36', skyBottom:'#26304f', ship:'#f4ecd8', cockpit:'#5b7fd6', accent:'#cc6550',
  drone:'#8fc79a', wing:'#b9a7e6', wingLight:'#ddd3f7', leader:'#e9c46a', hurt:'#e58a74',
  shot:'#fff3c4', bullet:'#f29a85', beam:'#9fb7ff', text:'#f4ecd8', gold:'#e9c46a', eye:'#1d2540', captive:'#f29a85'
};

const store = {
  get(key) { try { return localStorage.getItem(key); } catch { return null; } },
  set(key, value) { try { localStorage.setItem(key, value); } catch (error) { console.warn('Could not save', key, error); } },
  remove(key) { try { localStorage.removeItem(key); } catch { /* nothing saved */ } }
};

const language = store.get(KEYS.language) in translations ? store.get(KEYS.language) : 'de';
const text = translations[language];
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
const $ = selector => document.querySelector(selector);
const number = n => n.toLocaleString(language);

let level = LEVELS.includes(Number(store.get(KEYS.level))) ? Number(store.get(KEYS.level)) : 0;
let hand = store.get(KEYS.hand) === 'left' ? 'left' : 'right';
let high = Math.max(0, parseInt(store.get(KEYS.high), 10) || 0);
let game = Game.restore(store.get(KEYS.game), {level});
let highAtStart = high;
let paused = false, countdown = 0, resultTimer = null, pausedBeforeDialog = false;
let pointerId = null, pointerX = null, smoothX = null;
const keys = {left:false, right:false};
let particles = [];

// ---- Static text ----
document.documentElement.lang = language;
document.title = `${text.title} – HOLG`;
document.querySelectorAll('[data-text]').forEach(el => { el.textContent = text[el.dataset.text]; });
document.querySelectorAll('[data-label]').forEach(el => el.setAttribute('aria-label', text[el.dataset.label]));

// ---- Sound hook: every game event passes through here. No sound yet; map event types to sounds to add it. ----
function playSound(type) { void type; }

// ---- Field size ----
const stage = $('#stage'), canvas = $('#field'), ctx = canvas.getContext('2d');
let scale = 1, dpr = 1;
function resize() {
  const box = stage.getBoundingClientRect();
  scale = Math.max(.5, Math.min(box.width / W, box.height / H));
  dpr = Math.min(window.devicePixelRatio || 1, 3);
  canvas.style.width = `${W * scale}px`;
  canvas.style.height = `${H * scale}px`;
  canvas.width = Math.round(W * scale * dpr);
  canvas.height = Math.round(H * scale * dpr);
}
new ResizeObserver(resize).observe(stage);
resize();

// ---- Steering: one finger anywhere on the stage; the ship glides to below it. ----
// The finger position is smoothed so a trembling hand does not make the ship jitter. A tap works too:
// the ship flies to the tapped place and stays there after the finger lifts.
function fieldX(event) {
  const rect = canvas.getBoundingClientRect();
  return Math.min(W, Math.max(0, (event.clientX - rect.left) / rect.width * W));
}
stage.addEventListener('pointerdown', event => {
  if (pointerId !== null) return; // the first finger steers; a second one (palm, thumb) is ignored
  pointerId = event.pointerId;
  stage.setPointerCapture(event.pointerId);
  pointerX = fieldX(event);
  if (smoothX === null) smoothX = game.ship.x;
  keys.left = keys.right = false;
  event.preventDefault();
});
stage.addEventListener('pointermove', event => { if (event.pointerId === pointerId) pointerX = fieldX(event); });
for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) {
  stage.addEventListener(type, event => { if (event.pointerId === pointerId) pointerId = null; });
}
stage.addEventListener('contextmenu', event => event.preventDefault());

function input() {
  const dir = (keys.right ? 1 : 0) - (keys.left ? 1 : 0);
  return {dir, targetX: dir ? null : smoothX};
}

// ---- Loop: fixed game steps, drawing every frame ----
let last = performance.now(), acc = 0;
function frame(now) {
  const elapsed = Math.min((now - last) / 1000, .1);
  last = now;
  if (pointerX !== null) smoothX = smoothX === null ? pointerX : smoothX + (pointerX - smoothX) * (1 - Math.exp(-elapsed * SMOOTHING));
  if (countdown > 0) countdown -= elapsed;
  else if (!paused) {
    acc += elapsed;
    while (acc >= STEP) { game.update(STEP, input()); acc -= STEP; }
    handleEvents(game.drainEvents());
  }
  if (!paused) { moveStars(elapsed); moveParticles(elapsed); }
  draw();
  requestAnimationFrame(frame);
}

function handleEvents(events) {
  for (const event of events) {
    playSound(event.type);
    switch (event.type) {
      case 'waveStart': store.set(KEYS.game, game.serialize()); saveHigh(); break;
      case 'enemyHit': burst(event.x, event.y, COLORS.hurt, 4); break;
      case 'enemyDown': burst(event.x, event.y, COLORS[event.kind], 10); break;
      case 'shipHit': burst(event.x, event.y, COLORS.ship, 16); break;
      case 'respawn': if (pointerId === null) pointerX = smoothX = null; break;
      case 'gameOver': store.remove(KEYS.game); saveHigh(); resultTimer = setTimeout(showResult, RESULT_DELAY); break;
    }
  }
  if (game.score > high) high = game.score;
}

function saveHigh() { store.set(KEYS.high, String(high)); }

// ---- Pause and resume ----
function pause() {
  if (game.phase === 'over') return;
  paused = true;
  countdown = 0;
  renderControls();
}
function resume() {
  if (!paused) return;
  paused = false;
  countdown = COUNTDOWN; // 3-2-1, so nobody is hit by surprise
  acc = 0;
  renderControls();
}
document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });
matchMedia('(orientation: portrait)').addEventListener('change', pause);

function newGame() {
  clearTimeout(resultTimer);
  game = new Game({level});
  highAtStart = high;
  particles = [];
  pointerX = smoothX = null;
  paused = false;
  countdown = 0;
  acc = 0;
  renderControls();
}

function showResult() {
  const record = game.score > highAtStart;
  const dialog = $('#game-over');
  dialog.className = `sheet ${record ? 'result-high' : 'result-done'}`;
  dialog.querySelector('.result-icon').textContent = record ? '🏆' : '★';
  dialog.querySelector('.result-text').textContent = number(game.score);
  dialog.setAttribute('aria-label', (record ? text.highLabel : text.scoreLabel).replace('{n}', number(game.score)));
  dialog.showModal();
}

// ---- Controls ----
function renderControls() {
  document.body.dataset.hand = hand;
  document.body.classList.toggle('paused', paused);
  $('#pause').setAttribute('aria-label', paused ? text.resumeLabel : text.pauseLabel);
  document.querySelectorAll('.level-dots i').forEach((dot, i) => dot.classList.toggle('on', i <= level));
  $('#level').setAttribute('aria-label', text.levelLabel.replace('{n}', level + 1));
}

$('#pause').addEventListener('click', () => (paused ? resume() : pause()));

$('#level').addEventListener('click', () => {
  level = (level + 1) % LEVELS.length;
  game.level = level;
  store.set(KEYS.level, String(level));
  renderControls();
});

$('#hand').addEventListener('click', () => {
  hand = hand === 'right' ? 'left' : 'right';
  store.set(KEYS.hand, hand);
  renderControls();
});

$('#new-game').addEventListener('click', () => {
  if (game.phase === 'over' || (game.score === 0 && game.wave === 1)) { newGame(); return; } // nothing to throw away
  pausedBeforeDialog = paused;
  pause();
  $('#confirm-new').showModal();
});

const confirmDialog = $('#confirm-new'), overDialog = $('#game-over');
confirmDialog.addEventListener('click', event => {
  const choice = event.target.closest('button')?.value;
  if (event.target !== confirmDialog && !choice) return;
  confirmDialog.close();
  if (choice === 'yes') newGame();
  else if (!pausedBeforeDialog) resume();
});
confirmDialog.addEventListener('cancel', () => { if (!pausedBeforeDialog) resume(); });
overDialog.addEventListener('click', event => {
  const choice = event.target.closest('button')?.value;
  if (event.target !== overDialog && !choice) return; // tap outside closes, like "look"
  overDialog.close();
  if (choice === 'again') newGame();
});

// Keyboard and mouse for caregivers and testing: ← → or A D steer, Space or P pauses.
addEventListener('keydown', event => {
  if (document.querySelector('dialog[open]')) return;
  const key = event.key.toLowerCase();
  if (key === 'arrowleft' || key === 'a') keys.left = true;
  else if (key === 'arrowright' || key === 'd') keys.right = true;
  else if ((key === ' ' && !event.target.closest?.('button')) || key === 'p') {
    if (!event.repeat) paused ? resume() : pause();
  } else return;
  if (keys.left || keys.right) pointerX = smoothX = null;
  event.preventDefault();
});
addEventListener('keyup', event => {
  const key = event.key.toLowerCase();
  if (key === 'arrowleft' || key === 'a') keys.left = false;
  if (key === 'arrowright' || key === 'd') keys.right = false;
});

// ---- Background stars and particles ----
const stars = Array.from({length:70}, (_, i) => {
  const layer = i % 3;
  return {x:Math.random() * W, y:Math.random() * H, speed:[6, 12, 22][layer], r:[.5, .8, 1.1][layer], alpha:[.35, .55, .8][layer]};
});
function moveStars(dt) {
  if (reduceMotion) return;
  for (const s of stars) { s.y += s.speed * dt; if (s.y > H) { s.y -= H; s.x = Math.random() * W; } }
}
function burst(x, y, color, count) {
  const n = reduceMotion ? Math.ceil(count / 3) : count;
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2, speed = 20 + Math.random() * 50;
    particles.push({x, y, vx:Math.cos(a) * speed, vy:Math.sin(a) * speed, life:.6, color});
  }
}
function moveParticles(dt) {
  for (const p of particles) { p.x += p.vx * dt; p.y += p.vy * dt; p.life -= dt; }
  particles = particles.filter(p => p.life > 0);
}

// ---- Drawing (logical units; the canvas transform scales to the screen) ----
const sky = ctx.createLinearGradient(0, 0, 0, H);
sky.addColorStop(0, COLORS.skyTop);
sky.addColorStop(1, COLORS.skyBottom);

function draw() {
  ctx.setTransform(scale * dpr, 0, 0, scale * dpr, 0, 0);
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, W, H);
  for (const s of stars) { ctx.globalAlpha = s.alpha; ctx.fillStyle = '#fff'; circle(s.x, s.y, s.r); }
  ctx.globalAlpha = 1;

  for (const e of game.enemies) if (e.state === 'beam') drawBeam(e);
  for (const e of game.enemies) if (game.visible(e)) drawEnemy(e);
  ctx.fillStyle = COLORS.shot;
  for (const s of game.shots) roundRect(s.x - 1, s.y - 4, 2, 7, 1);
  ctx.fillStyle = COLORS.bullet;
  for (const b of game.bullets) circle(b.x, b.y, 2);
  if (game.carry) drawShip(game.carry.x, game.carry.y, {color:COLORS.captive, rotate:reduceMotion ? 0 : game.time * 4});
  if (game.rescue) drawShip(game.rescue.x, game.rescue.y);
  drawPlayer();
  for (const p of particles) { ctx.globalAlpha = Math.max(0, p.life / .6); ctx.fillStyle = p.color; circle(p.x, p.y, 1.5); }
  ctx.globalAlpha = 1;
  drawHud();
  drawOverlay();
}

function circle(x, y, r) { ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill(); }
function roundRect(x, y, w, h, r) { ctx.beginPath(); ctx.roundRect(x, y, w, h, r); ctx.fill(); }
function polygon(points) {
  ctx.beginPath();
  points.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  ctx.closePath();
  ctx.fill();
}
function starShape(x, y, r, color) {
  ctx.fillStyle = color;
  polygon(Array.from({length:10}, (_, i) => {
    const a = -Math.PI / 2 + i * Math.PI / 5, d = i % 2 ? r * .45 : r;
    return [x + Math.cos(a) * d, y + Math.sin(a) * d];
  }));
}

// The player's ship, drawn with its nose up.
function drawShip(x, y, {color = COLORS.ship, rotate = 0, alpha = 1, size = 1} = {}) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rotate);
  ctx.scale(size, size);
  ctx.globalAlpha = alpha;
  ctx.fillStyle = color;
  polygon([[0,-9],[3.5,-2],[9,5],[9,8],[3,5.5],[0,8],[-3,5.5],[-9,8],[-9,5],[-3.5,-2]]);
  ctx.fillStyle = COLORS.cockpit;
  ctx.beginPath(); ctx.ellipse(0, 0, 1.8, 3, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = COLORS.accent;
  ctx.fillRect(-9.5, 4, 1.5, 4);
  ctx.fillRect(8, 4, 1.5, 4);
  ctx.restore();
}

function drawPlayer() {
  const s = game.ship;
  if (s.state !== 'alive') return;
  // Blinks while it cannot be hit: 2.5 times a second, below the 3-per-second flash limit.
  let alpha = 1;
  if (s.invulnerable > 0) alpha = reduceMotion ? .5 : (Math.floor(game.time * 5) % 2 ? .3 : 1);
  for (const x of game.shipXs()) drawShip(x, PLAYER_Y, {alpha});
}

// Enemies are drawn facing down (+y) and turned to their flight direction.
function drawEnemy(e) {
  const flap = reduceMotion ? 0 : Math.sin(game.time * 6 + e.id);
  ctx.save();
  ctx.translate(e.x, e.y);
  ctx.rotate(e.angle - Math.PI / 2);
  if (e.kind === 'drone') {
    ctx.fillStyle = COLORS.drone;
    polygon([[-5,0],[-8 - flap,-4],[-4,-3]]);
    polygon([[5,0],[8 + flap,-4],[4,-3]]);
    polygon([[0,6],[5,0],[0,-5],[-5,0]]);
  } else if (e.kind === 'wing') {
    ctx.fillStyle = COLORS.wingLight;
    ctx.beginPath(); ctx.ellipse(-5.5, -1, 4 + flap, 2.6, -.3, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(5.5, -1, 4 + flap, 2.6, .3, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = COLORS.wing;
    ctx.beginPath(); ctx.ellipse(0, 0, 3.5, 6, 0, 0, Math.PI * 2); ctx.fill();
  } else {
    const color = e.hit ? COLORS.hurt : COLORS.leader;
    ctx.fillStyle = color;
    polygon([[-6,-2],[-10 - flap,2],[-6,4]]);
    polygon([[6,-2],[10 + flap,2],[6,4]]);
    polygon([[-5,-4],[-4,-9],[-1.5,-5],[0,-10],[1.5,-5],[4,-9],[5,-4]]);
    circle(0, 0, 6);
  }
  ctx.fillStyle = COLORS.eye;
  circle(-1.8, 2, 1);
  circle(1.8, 2, 1);
  ctx.restore();
  if (e.captive) {
    const bx = e.x - Math.cos(e.angle) * 12, by = e.y - Math.sin(e.angle) * 12;
    drawShip(bx, by, {color:COLORS.captive, rotate:e.angle + Math.PI / 2});
  }
}

function drawBeam(e) {
  const half = game.beamWidth(e);
  if (half <= 0) return;
  const top = e.y + 6, bottom = PLAYER_Y + 10, height = bottom - top;
  ctx.save();
  ctx.globalAlpha = .25;
  ctx.fillStyle = COLORS.beam;
  polygon([[e.x - 4, top], [e.x + 4, top], [e.x + half, bottom], [e.x - half, bottom]]);
  ctx.globalAlpha = .45;
  ctx.strokeStyle = COLORS.beam;
  ctx.lineWidth = 1.5;
  for (let i = 0; i < 6; i++) {
    const f = (i / 6 + (reduceMotion ? 0 : game.time * .8)) % 1, y = top + f * height, w = 4 + (half - 4) * f;
    ctx.beginPath(); ctx.moveTo(e.x - w, y); ctx.lineTo(e.x + w, y); ctx.stroke();
  }
  ctx.restore();
}

function flag(x, y, size, color) {
  ctx.fillStyle = color;
  ctx.fillRect(x, y - size, size * .12, size * 1.1);
  polygon([[x + size * .12, y - size], [x + size * .9, y - size * .7], [x + size * .12, y - size * .4]]);
}

// Numbers and icons only: score (left), record (centre), wave (right), spare ships (bottom left).
function drawHud() {
  ctx.textBaseline = 'top';
  ctx.font = '700 11px system-ui, sans-serif';
  ctx.fillStyle = COLORS.text;
  ctx.textAlign = 'left';
  ctx.fillText(number(game.score), 8, 6);
  const highText = number(high), width = ctx.measureText(highText).width;
  starShape(W / 2 - width / 2 - 7, 11, 5, COLORS.gold);
  ctx.fillStyle = COLORS.gold;
  ctx.textAlign = 'center';
  ctx.fillText(highText, W / 2 + 3, 6);
  ctx.fillStyle = COLORS.text;
  ctx.textAlign = 'right';
  ctx.fillText(String(game.wave), W - 8, 6);
  flag(W - 8 - ctx.measureText(String(game.wave)).width - 12, 16, 9, COLORS.text);
  for (let i = 0; i < Math.max(0, game.lives - 1); i++) drawShip(12 + i * 14, H - 9, {size:.6});
}

function centerText(value, y, size, color = COLORS.text) {
  ctx.font = `800 ${size}px system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = color;
  ctx.fillText(value, W / 2, y);
}

function drawOverlay() {
  const mid = H / 2 - 10;
  if (paused || countdown > 0) {
    ctx.fillStyle = '#161d36b0';
    ctx.fillRect(0, 0, W, H);
    if (countdown > 0) { centerText(String(Math.ceil(countdown)), mid, 64); return; }
    ctx.fillStyle = '#f4ecd833';
    circle(W / 2, mid, 34);
    ctx.fillStyle = COLORS.text;
    polygon([[W / 2 - 10, mid - 16], [W / 2 - 10, mid + 16], [W / 2 + 16, mid]]);
    return;
  }
  if (game.phase === 'ready') {
    if (game.bonus) starShape(W / 2, mid - 34, 16, COLORS.gold);
    flag(W / 2 - 32, mid + 14, 26, COLORS.text);
    centerText(String(game.wave), mid, 40);
  } else if (game.phase === 'cleared') {
    const b = game.lastBonus;
    starShape(W / 2, mid - (b ? 30 : 0), b?.perfect ? 30 : 24, COLORS.gold);
    if (b) {
      ctx.save(); ctx.translate(W / 2 - 46, mid + 26); ctx.scale(1.4, 1.4);
      ctx.fillStyle = COLORS.drone; polygon([[0,6],[5,0],[0,-5],[-5,0]]);
      ctx.restore();
      centerText(`${b.hits} / ${b.total}`, mid + 26, 22);
    }
  } else if (game.phase === 'over') {
    ctx.fillStyle = '#161d3680';
    ctx.fillRect(0, 0, W, H);
  }
}

renderControls();
requestAnimationFrame(frame);

if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('/stars/sw.js').catch(error => console.error('Stars offline registration failed', error));
}
