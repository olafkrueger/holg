// HOLG Stars screen: canvas drawing, one-finger steering, controls and dialogs. Game rules live in game.js.
import { Game, LEVELS, W, H, PLAYER_Y, BOSS, POWER, ENERGY } from './game.js';
import { createSound } from './sound.js';

const translations = {
  de: {
    back:'Zurück', backLabel:'Zurück zu Spielen', controlsLabel:'Spiel', title:'Sterne',
    fieldLabel:'Spielfeld – tippen: das Schiff fliegt dorthin und schießt; Finger halten und ziehen: steuern',
    pauseLabel:'Pause', resumeLabel:'Weiter spielen', newLabel:'Neues Spiel',
    soundOnLabel:'Ton ist an – tippen zum Ausschalten', soundOffLabel:'Ton ist aus – tippen zum Einschalten',
    levelLabel:'Tempo {n} von 3 – tippen zum Ändern', handLabel:'Bedienung für die andere Hand',
    newQuestion:'Neues Spiel?', yes:'Ja', no:'Nein', lookLabel:'Spielfeld ansehen', againLabel:'Nochmal spielen',
    scoreLabel:'{n} Punkte', highLabel:'Neuer Rekord: {n} Punkte'
  },
  en: {
    back:'Back', backLabel:'Back to games', controlsLabel:'Game', title:'Stars',
    fieldLabel:'Play field – tap: the ship flies there and fires; hold and drag: steer',
    pauseLabel:'Pause', resumeLabel:'Continue', newLabel:'New game',
    soundOnLabel:'Sound is on – tap to turn off', soundOffLabel:'Sound is off – tap to turn on',
    levelLabel:'Speed {n} of 3 – tap to change', handLabel:'Controls for the other hand',
    newQuestion:'New game?', yes:'Yes', no:'No', lookLabel:'Look at the field', againLabel:'Play again',
    scoreLabel:'{n} points', highLabel:'New record: {n} points'
  }
};
const KEYS = {game:'holg-stars-game', level:'holg-stars-level', hand:'holg-stars-hand', high:'holg-stars-high',
  sound:'holg-stars-sound', language:'holg-language'};
const STEP = 1 / 60, COUNTDOWN = 3, RESULT_DELAY = 1200, SMOOTHING = 10;
const COLORS = {
  skyTop:'#161d36', skyBottom:'#26304f', ship:'#f4ecd8', cockpit:'#5b7fd6', accent:'#cc6550',
  drone:'#8fc79a', wing:'#b9a7e6', wingLight:'#ddd3f7', leader:'#e9c46a', hurt:'#e58a74',
  splitter:'#6cc7c9', splitterDark:'#2f7f84', shard:'#9be3e3',
  shot:'#fff3c4', bullet:'#f29a85', text:'#f4ecd8', gold:'#e9c46a', eye:'#1d2540',
  energy:'#9be3e3', energyLow:'#f29a85', energyEmpty:'#3a4366',
  hull:'#7c86a8', hullDark:'#4b5475', core:'#f2795e', coreDead:'#2b3150',
  triple:'#e9c46a', shield:'#7fb2ff', slow:'#8fc79a', battery:'#9be3e3'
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
let pointerId = null, pointerX = null, smoothX = null, pendingFire = null;
const keys = {left:false, right:false};
let particles = [], popups = [], shake = 0, emptyFlash = 0;
const sound = createSound();
sound.enabled = store.get(KEYS.sound) !== 'off';

// ---- Static text ----
document.documentElement.lang = language;
document.title = `${text.title} – HOLG`;
document.querySelectorAll('[data-text]').forEach(el => { el.textContent = text[el.dataset.text]; });
document.querySelectorAll('[data-label]').forEach(el => el.setAttribute('aria-label', text[el.dataset.label]));

// ---- Sound: every game event passes through here (see sound.js) ----
function playSound(type, event) { sound.play(type, event); }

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

// ---- Steering and firing: one finger anywhere on the stage. ----
// Each touch-down is one shot at that place: the ship glides below it and fires when it gets there.
// Holding and dragging steers without firing more. The finger position is smoothed so a trembling hand
// does not make the ship jitter; after a tap the ship stays where it was sent.
function fieldX(event) {
  const rect = canvas.getBoundingClientRect();
  return Math.min(W, Math.max(0, (event.clientX - rect.left) / rect.width * W));
}
stage.addEventListener('pointerdown', event => {
  sound.unlock();
  if (pointerId !== null) return; // the first finger steers; a second one (palm, thumb) is ignored
  pointerId = event.pointerId;
  stage.setPointerCapture(event.pointerId);
  pointerX = fieldX(event);
  if (smoothX === null) smoothX = game.ship.x;
  if (!paused && countdown <= 0) pendingFire = pointerX;
  keys.left = keys.right = false;
  event.preventDefault();
});
stage.addEventListener('pointermove', event => { if (event.pointerId === pointerId) pointerX = fieldX(event); });
for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) {
  stage.addEventListener(type, event => { if (event.pointerId === pointerId) pointerId = null; });
}
stage.addEventListener('contextmenu', event => event.preventDefault());

// The waiting tap goes to the next game step only.
function input() {
  const dir = (keys.right ? 1 : 0) - (keys.left ? 1 : 0), fire = pendingFire;
  pendingFire = null;
  return {dir, targetX: dir ? null : smoothX, fire};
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
  if (!paused) { moveStars(elapsed); moveParticles(elapsed); shake = Math.max(0, shake - elapsed); emptyFlash = Math.max(0, emptyFlash - elapsed); }
  draw();
  requestAnimationFrame(frame);
}

function handleEvents(events) {
  for (const event of events) {
    playSound(event.type, event);
    switch (event.type) {
      case 'waveStart': store.set(KEYS.game, game.serialize()); saveHigh(); break;
      case 'enemyHit': burst(event.x, event.y, COLORS.hurt, 4); break;
      case 'enemyDown': burst(event.x, event.y, COLORS[event.kind], 10); popup(`+${event.points}`, event.x, event.y); break;
      case 'shipHit': burst(event.x, event.y, COLORS.ship, 16); shakeField(.35); break;
      case 'empty': emptyFlash = .5; break;
      case 'shieldHit': burst(event.x, event.y, COLORS.shield, 12); break;
      case 'powerUp': burst(event.x, event.y, COLORS[event.kind], 12); break;
      case 'comboUp': popup(`×${event.multiplier}`, game.ship.x, PLAYER_Y - 26, COLORS.gold, 14); break;
      case 'bossHit': burst(event.x, event.y, COLORS.core, 3); break;
      case 'bossBlock': burst(event.x, event.y, COLORS.hull, 2); break;
      case 'bossCore': burst(event.x, event.y, COLORS.core, 18); popup(`+${event.points}`, event.x, event.y + 10); shakeField(.2); break;
      case 'bossDown':
        for (const dx of [-26, -8, 8, 26]) burst(event.x + dx, event.y, dx % 2 ? COLORS.hull : COLORS.gold, 18);
        popup(`+${event.points}`, event.x, event.y + 16, COLORS.gold, 16);
        shakeField(.6);
        break;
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
  popups = [];
  shake = 0;
  pointerX = smoothX = pendingFire = null;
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
  document.body.classList.toggle('muted', !sound.enabled);
  $('#sound').setAttribute('aria-label', sound.enabled ? text.soundOnLabel : text.soundOffLabel);
}

$('#sound').addEventListener('click', () => {
  sound.enabled = !sound.enabled;
  store.set(KEYS.sound, sound.enabled ? 'on' : 'off');
  renderControls();
});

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

// Keyboard and mouse for caregivers and testing: ← → or A D steer, ↑ or W fires, Space or P pauses.
addEventListener('keydown', event => {
  if (document.querySelector('dialog[open]')) return;
  sound.unlock();
  const key = event.key.toLowerCase();
  if (key === 'arrowleft' || key === 'a') keys.left = true;
  else if (key === 'arrowright' || key === 'd') keys.right = true;
  else if (key === 'arrowup' || key === 'w') { if (!event.repeat && !paused && countdown <= 0) pendingFire = true; }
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
  for (const p of popups) { p.y -= 18 * dt; p.life -= dt; }
  popups = popups.filter(p => p.life > 0);
}
// Points rise from where they were won: numbers only, no words.
function popup(value, x, y, color = COLORS.text, size = 9) {
  popups.push({value, x:Math.min(W - 14, Math.max(14, x)), y, color, size, life:.9});
}
function shakeField(seconds) { if (!reduceMotion) shake = Math.max(shake, seconds); }

// ---- Drawing (logical units; the canvas transform scales to the screen) ----
const sky = ctx.createLinearGradient(0, 0, 0, H);
sky.addColorStop(0, COLORS.skyTop);
sky.addColorStop(1, COLORS.skyBottom);

function draw() {
  // A short, small shake on big hits (never with reduced motion); it fades out instead of flickering.
  const amount = shake > 0 ? Math.min(1, shake * 3) * 2.5 : 0;
  const sx = amount ? Math.sin(game.time * 53) * amount : 0, sy = amount ? Math.cos(game.time * 41) * amount : 0;
  ctx.setTransform(scale * dpr, 0, 0, scale * dpr, sx * scale * dpr, sy * scale * dpr);
  ctx.fillStyle = sky;
  ctx.fillRect(-4, -4, W + 8, H + 8);
  if (game.power.slow > 0) { ctx.fillStyle = '#8fc79a18'; ctx.fillRect(-4, -4, W + 8, H + 8); } // calm green tint while slowed
  for (const s of stars) { ctx.globalAlpha = s.alpha; ctx.fillStyle = '#fff'; circle(s.x, s.y, s.r); }
  ctx.globalAlpha = 1;

  if (game.boss) drawBoss(game.boss);
  for (const e of game.enemies) if (game.visible(e)) drawEnemy(e);
  for (const d of game.drops) drawDrop(d);
  ctx.fillStyle = COLORS.shot;
  for (const s of game.shots) {
    ctx.save(); ctx.translate(s.x, s.y); ctx.rotate(Math.atan2(s.vx, 260)); roundRect(-1, -4, 2, 7, 1); ctx.restore();
  }
  ctx.fillStyle = COLORS.bullet;
  for (const b of game.bullets) circle(b.x, b.y, 2);
  drawAim();
  drawPlayer();
  for (const p of particles) { ctx.globalAlpha = Math.max(0, p.life / .6); ctx.fillStyle = p.color; circle(p.x, p.y, 1.5); }
  ctx.globalAlpha = 1;
  drawPopups();
  ctx.setTransform(scale * dpr, 0, 0, scale * dpr, 0, 0);
  drawHud();
  drawOverlay();
}

// Where the waiting tap will be fired: a small mark above the ship's line.
function drawAim() {
  const aim = game.aim;
  if (!aim || aim.x === null || game.ship.state !== 'alive' || Math.abs(aim.x - game.ship.x) < 4) return;
  ctx.save();
  ctx.globalAlpha = .6;
  ctx.strokeStyle = COLORS.shot;
  ctx.lineWidth = 1.2;
  const y = PLAYER_Y - 16;
  ctx.beginPath(); ctx.arc(aim.x, y, 4, 0, Math.PI * 2); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(aim.x, y - 7); ctx.lineTo(aim.x, y - 2); ctx.moveTo(aim.x, y + 2); ctx.lineTo(aim.x, y + 7); ctx.stroke();
  ctx.restore();
}

function drawPopups() {
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (const p of popups) {
    ctx.globalAlpha = Math.min(1, p.life / .4);
    ctx.font = `800 ${p.size}px system-ui, sans-serif`;
    ctx.fillStyle = p.color;
    ctx.fillText(p.value, p.x, p.y);
  }
  ctx.globalAlpha = 1;
}

// Power-up icons, used on the falling capsules and in the corner while they last.
function powerIcon(kind, x, y, r) {
  ctx.save();
  ctx.translate(x, y);
  ctx.strokeStyle = ctx.fillStyle = COLORS[kind];
  ctx.lineWidth = r * .28;
  ctx.lineCap = 'round';
  if (kind === 'triple') { // three shots fanning out
    for (const a of [-.45, 0, .45]) {
      ctx.beginPath(); ctx.moveTo(0, r * .7); ctx.lineTo(Math.sin(a) * r * .9, r * .7 - Math.cos(a) * r * 1.4); ctx.stroke();
    }
  } else if (kind === 'shield') { // a shield outline
    ctx.beginPath();
    ctx.moveTo(0, -r); ctx.lineTo(r * .85, -r * .55); ctx.lineTo(r * .7, r * .35); ctx.lineTo(0, r); ctx.lineTo(-r * .7, r * .35); ctx.lineTo(-r * .85, -r * .55);
    ctx.closePath(); ctx.stroke();
  } else if (kind === 'battery') { // a battery: energy full
    ctx.lineWidth = r * .22;
    ctx.strokeRect(-r * .55, -r * .75, r * 1.1, r * 1.7);
    ctx.fillRect(-r * .25, -r, r * .5, r * .25);
    ctx.fillRect(-r * .35, -r * .1, r * .7, r * .7);
  } else { // an hourglass: everything slower
    polygon([[-r * .7, -r], [r * .7, -r], [0, 0]]);
    polygon([[-r * .7, r], [r * .7, r], [0, 0]]);
  }
  ctx.restore();
}

function drawDrop(d) {
  ctx.save();
  ctx.globalAlpha = .9;
  ctx.fillStyle = '#1d2540';
  circle(d.x, d.y, 8);
  ctx.strokeStyle = COLORS[d.kind];
  ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.arc(d.x, d.y, 8, 0, Math.PI * 2); ctx.stroke();
  ctx.restore();
  powerIcon(d.kind, d.x, d.y, 4.5);
}

// The mothership: a wide hull with three glowing cores; a core grows darker as it is worn down.
function drawBoss(b) {
  ctx.save();
  ctx.translate(b.x, b.y);
  if (b.state === 'down') {
    ctx.globalAlpha = Math.max(0, b.downTime / BOSS.down);
    ctx.scale(1 + (1 - b.downTime / BOSS.down) * .3, 1 + (1 - b.downTime / BOSS.down) * .3);
  }
  ctx.fillStyle = COLORS.hullDark;
  polygon([[-38, 2], [-30, -10], [30, -10], [38, 2], [28, 12], [-28, 12]]);
  ctx.fillStyle = COLORS.hull;
  polygon([[-32, 0], [-24, -8], [24, -8], [32, 0], [22, 8], [-22, 8]]);
  ctx.fillStyle = COLORS.hullDark;
  polygon([[-12, -8], [-6, -16], [6, -16], [12, -8]]);
  ctx.fillStyle = COLORS.cockpit;
  circle(0, -11, 2.5);
  for (const c of b.cores) {
    ctx.fillStyle = COLORS.coreDead;
    circle(c.dx, BOSS.coreY, BOSS.coreR);
    if (c.hp <= 0) continue;
    const share = c.hp / c.max;
    ctx.fillStyle = COLORS.core;
    ctx.globalAlpha = (b.state === 'down' ? ctx.globalAlpha : 1) * (.45 + .55 * share);
    circle(c.dx, BOSS.coreY, 2.5 + (BOSS.coreR - 2.5) * share);
    ctx.globalAlpha = b.state === 'down' ? Math.max(0, b.downTime / BOSS.down) : 1;
  }
  ctx.restore();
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
  drawShip(s.x, PLAYER_Y, {alpha});
  if (s.shield) { // a steady blue ring around the ship
    ctx.save();
    ctx.globalAlpha = .7;
    ctx.strokeStyle = COLORS.shield;
    ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.ellipse(s.x, PLAYER_Y, 14, 13, 0, 0, Math.PI * 2); ctx.stroke();
    ctx.restore();
  }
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
  } else if (e.kind === 'splitter') { // two halves held together by a dark seam
    ctx.fillStyle = COLORS.splitter;
    polygon([[-1, -7], [-7, -3 - flap], [-7, 3], [-1, 7]]);
    polygon([[1, -7], [7, -3 - flap], [7, 3], [1, 7]]);
    ctx.fillStyle = COLORS.splitterDark;
    ctx.fillRect(-1, -6, 2, 12);
  } else if (e.kind === 'shard') {
    ctx.fillStyle = COLORS.shard;
    polygon([[0, 6], [4.5, -4], [-4.5, -4]]);
    ctx.restore();
    return;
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
  const scoreText = number(game.score);
  ctx.fillText(scoreText, 8, 6);
  const multiplier = game.multiplier();
  if (multiplier > 1) { // combo multiplier beside the score
    ctx.fillStyle = COLORS.gold;
    ctx.fillText(`×${multiplier}`, 14 + ctx.measureText(scoreText).width, 6);
    ctx.fillStyle = COLORS.text;
  }
  // Active power-ups below the score: icon and a bar for the time left.
  let px = 14;
  for (const kind of POWER.kinds) {
    if (kind === 'battery') continue; // works at once, shows in the energy bar
    const left = kind === 'shield' ? (game.ship.shield ? 1 : 0) : game.power[kind] / POWER[kind];
    if (left <= 0) continue;
    powerIcon(kind, px, 28, 4.5);
    if (kind !== 'shield') { ctx.fillStyle = COLORS[kind]; ctx.fillRect(px - 6, 36, 12 * left, 2); }
    px += 20;
  }
  ctx.fillStyle = COLORS.text;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.font = '700 11px system-ui, sans-serif';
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
  drawEnergy();
}

// Energy, bottom right: a bolt and one cell per shot. Coral when low; lights up once when a tap finds it empty.
// In bonus waves shots are free and the bar is shown faded.
function drawEnergy() {
  const cell = 6, gap = 2, right = W - 8, top = H - 13, left = right - ENERGY.max * (cell + gap) + gap;
  const low = game.energy < ENERGY.low;
  ctx.save();
  if (!game.usesEnergy()) ctx.globalAlpha = .35;
  ctx.fillStyle = low ? COLORS.energyLow : COLORS.energy;
  polygon([[left - 9, top - 1], [left - 13, top + 4], [left - 10, top + 4], [left - 12, top + 9], [left - 6, top + 2], [left - 9, top + 2], [left - 7, top - 1]]);
  if (emptyFlash > 0) { ctx.fillStyle = '#f29a8555'; roundRect(left - 15, top - 3, right - left + 18, 14, 3); }
  for (let i = 0; i < ENERGY.max; i++) {
    ctx.fillStyle = i < game.energy ? (low ? COLORS.energyLow : COLORS.energy) : COLORS.energyEmpty;
    roundRect(left + i * (cell + gap), top, cell, 8, 1.5);
  }
  ctx.restore();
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
    if (game.bossWave && game.boss?.state === 'enter' && game.boss.y < 10) { // show the mothership while it is still above
      ctx.save(); ctx.translate(W / 2, mid - 40); ctx.scale(.7, .7);
      ctx.fillStyle = COLORS.hull; polygon([[-32, 0], [-24, -8], [24, -8], [32, 0], [22, 8], [-22, 8]]);
      ctx.fillStyle = COLORS.core; for (const dx of BOSS.cores) circle(dx, 2, 4);
      ctx.restore();
    }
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
