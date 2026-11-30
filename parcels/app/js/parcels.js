// HOLG Parcels screen: canvas drawing, tapping the chutes, controls and dialogs. Game rules live in game.js.
import { Game, LEVELS, SHIFTS, SHIFT_SIZE, W, H, PARCEL, BELT, TIME } from './game.js';
import { createSound } from './sound.js';

const translations = {
  de: {
    back:'Zurück', backLabel:'Zurück zu Spielen', controlsLabel:'Spiel', title:'Paketzentrale',
    fieldLabel:'Paketband – ein Paket mit einem Wort kommt; das Fach mit dem passenden Bild antippen',
    pauseLabel:'Pause', resumeLabel:'Weiter spielen', newLabel:'Neues Spiel',
    soundOnLabel:'Ton ist an – tippen zum Ausschalten', soundOffLabel:'Ton ist aus – tippen zum Einschalten',
    levelLabel:'Stufe {n} von 3 – tippen zum Ändern', handLabel:'Bedienung für die andere Hand',
    newQuestion:'Neues Spiel?', yes:'Ja', no:'Nein', lookLabel:'Spielfeld ansehen', againLabel:'Nochmal spielen',
    scoreLabel:'{n} Punkte', highLabel:'Neuer Rekord: {n} Punkte'
  },
  en: {
    back:'Back', backLabel:'Back to games', controlsLabel:'Game', title:'Parcel depot',
    fieldLabel:'Parcel belt – a parcel with a word arrives; tap the chute with the matching picture',
    pauseLabel:'Pause', resumeLabel:'Continue', newLabel:'New game',
    soundOnLabel:'Sound is on – tap to turn off', soundOffLabel:'Sound is off – tap to turn on',
    levelLabel:'Level {n} of 3 – tap to change', handLabel:'Controls for the other hand',
    newQuestion:'New game?', yes:'Yes', no:'No', lookLabel:'Look at the field', againLabel:'Play again',
    scoreLabel:'{n} points', highLabel:'New record: {n} points'
  }
};
const KEYS = {game:'holg-parcels-game', level:'holg-parcels-level', hand:'holg-parcels-hand', high:'holg-parcels-high',
  sound:'holg-parcels-sound', language:'holg-language'};
const STEP = 1 / 60, COUNTDOWN = 3, RESULT_DELAY = 1200;
const COLORS = {
  wallTop:'#f1e9da', wallBottom:'#e6dac5', floor:'#d8cab1', belt:'#4b5060', beltLight:'#646a7c', roller:'#363a46',
  box:'#c8925a', boxDark:'#a8743f', tape:'#e2c08b', label:'#ffffff', ink:'#1d2230', express:'#e0a526',
  text:'#2b2f3a', gold:'#d79a1c', right:'#2f8a4c', wrong:'#c4472f', dot:'#b9ad98',
  bins:['#d9e4ef', '#e6e1f3', '#dcebd9', '#f5e3cf'], binsDark:['#9fb3c9', '#b4a9d1', '#a5c49f', '#d9b58c']
};
const SCRIPT_FONTS = {va:'Playwrite DE VA', sas:'Playwrite DE SAS', grund:'Playwrite DE Grund'};
const EMOJI = '"Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif';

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
let bank = null, game = null, loadFailed = false;
let highAtStart = high;
let paused = false, countdown = 0, resultTimer = null, pausedBeforeDialog = false;
let pointerId = null, pendingTap = null;
let particles = [], popups = [], binFx = [], binFlip = 0;
const FLIP = .3; // seconds new pictures need to grow into the chutes
const sound = createSound();
sound.enabled = store.get(KEYS.sound) !== 'off';

// ---- Static text ----
document.documentElement.lang = language;
document.title = `${text.title} – HOLG`;
document.querySelectorAll('[data-text]').forEach(el => { el.textContent = text[el.dataset.text]; });
document.querySelectorAll('[data-label]').forEach(el => el.setAttribute('aria-label', text[el.dataset.label]));

// ---- Words, pictures and handwriting fonts: shared with the Test section ----
async function load() {
  for (const [script, family] of Object.entries(SCRIPT_FONTS)) {
    const font = new FontFace(family, `url(/holg/skills/fonts/playwrite-de-${script}.woff2)`);
    document.fonts.add(font);
    font.load().catch(error => console.warn('Handwriting font missing', script, error)); // printed words still work
  }
  try {
    const response = await fetch('/holg/skills/items.json');
    if (!response.ok) throw new Error(`items.json: ${response.status}`);
    bank = await response.json();
    game = Game.restore(store.get(KEYS.game), {level, bank, language});
    handleEvents(game.drainEvents());
  } catch (error) {
    console.error('Parcels could not load its words', error);
    loadFailed = true;
  }
}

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

// ---- Tapping: one finger on a chute sorts the front parcel there. A second finger (palm, thumb) is ignored. ----
function fieldPoint(event) {
  const rect = canvas.getBoundingClientRect();
  return {x:(event.clientX - rect.left) / rect.width * W, y:(event.clientY - rect.top) / rect.height * H};
}
stage.addEventListener('pointerdown', event => {
  sound.unlock();
  event.preventDefault();
  if (pointerId !== null || !game) return;
  pointerId = event.pointerId;
  if (paused || countdown > 0) return;
  const {x, y} = fieldPoint(event);
  const bin = game.binAt(x, y);
  if (bin !== null) pendingTap = bin;
});
for (const type of ['pointerup', 'pointercancel']) {
  stage.addEventListener(type, event => { if (event.pointerId === pointerId) pointerId = null; });
}
stage.addEventListener('contextmenu', event => event.preventDefault());

// ---- Loop: fixed game steps, drawing every frame ----
let last = performance.now(), acc = 0;
function frame(now) {
  const elapsed = Math.min((now - last) / 1000, .1);
  last = now;
  if (game) {
    if (countdown > 0) countdown -= elapsed;
    else if (!paused) {
      acc += elapsed;
      while (acc >= STEP) {
        game.update(STEP, {tap:pendingTap});
        pendingTap = null;
        acc -= STEP;
      }
      handleEvents(game.drainEvents());
    }
    if (!paused) moveEffects(elapsed);
  }
  draw();
  requestAnimationFrame(frame);
}

function handleEvents(events) {
  for (const event of events) {
    sound.play(event.type, event);
    switch (event.type) {
      case 'shiftStart': store.set(KEYS.game, game.serialize()); saveHigh(); binFx = []; binFlip = FLIP; break;
      case 'chutes': binFx = []; binFlip = FLIP; break;
      case 'sorted':
        fx(event.bin, 'right', .8);
        burst(event.x, event.y, event.express ? COLORS.express : COLORS.right, 10);
        popup(`+${event.points}`, event.x, event.y - 18, event.express ? COLORS.gold : COLORS.text);
        break;
      case 'wrong': fx(event.bin, 'wrong', TIME.wrong + .3); fx(event.right, 'show', TIME.wrong + TIME.fly + .2); break;
      case 'missed': fx(event.bin, 'show', TIME.fly + .5); break;
      case 'comboUp': popup(`×${event.multiplier}`, W / 2, BELT.top - PARCEL.h - 6, COLORS.gold, 16); break;
      case 'shiftEnd': if (event.stars === 3 && !reduceMotion) confetti(); break;
      case 'gameOver': store.remove(KEYS.game); saveHigh(); resultTimer = setTimeout(showResult, RESULT_DELAY); break;
    }
  }
  if (game.score > high) high = game.score;
}

function saveHigh() { store.set(KEYS.high, String(high)); }

// A short mark on a chute: green tick (right), red cross (wrong chute), or the green tick on the right chute
// after a mistake, so the matching picture is seen together with the word.
function fx(bin, kind, life) {
  binFx = binFx.filter(f => f.bin !== bin);
  binFx.push({bin, kind, life, max:life});
}

// ---- Pause and resume ----
function pause() {
  if (!game || game.phase === 'over') return;
  paused = true;
  countdown = 0;
  renderControls();
}
function resume() {
  if (!paused) return;
  paused = false;
  countdown = COUNTDOWN; // 3-2-1, so no parcel slips by while the hand comes back
  acc = 0;
  renderControls();
}
document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });
matchMedia('(orientation: portrait)').addEventListener('change', pause);

function newGame() {
  if (!bank) return;
  clearTimeout(resultTimer);
  game = new Game({level, bank, language});
  highAtStart = high;
  particles = [];
  popups = [];
  binFx = [];
  pendingTap = null;
  paused = false;
  countdown = 0;
  acc = 0;
  handleEvents(game.drainEvents());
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
  if (game) game.level = level; // from the next parcel on (changing chutes too)
  store.set(KEYS.level, String(level));
  renderControls();
});
$('#hand').addEventListener('click', () => {
  hand = hand === 'right' ? 'left' : 'right';
  store.set(KEYS.hand, hand);
  renderControls();
});
$('#new-game').addEventListener('click', () => {
  if (!game) return;
  if (game.phase === 'over' || (game.score === 0 && game.shift === 0)) { newGame(); return; } // nothing to throw away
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

// Keyboard for caregivers and testing: 1–4 pick a chute (in reading order), Space or P pauses.
addEventListener('keydown', event => {
  if (document.querySelector('dialog[open]') || !game) return;
  sound.unlock();
  const key = event.key.toLowerCase();
  if (/^[1-4]$/.test(key)) { if (!event.repeat && !paused && countdown <= 0) pendingTap = Number(key) - 1; }
  else if ((key === ' ' && !event.target.closest?.('button')) || key === 'p') { if (!event.repeat) paused ? resume() : pause(); }
  else return;
  event.preventDefault();
});

// ---- Particles, rising points, chute marks ----
function burst(x, y, color, count) {
  const n = reduceMotion ? Math.ceil(count / 3) : count;
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2, speed = 20 + Math.random() * 50;
    particles.push({x, y, vx:Math.cos(a) * speed, vy:Math.sin(a) * speed, life:.6, max:.6, color, size:1.6});
  }
}
function confetti() {
  const colors = [COLORS.gold, COLORS.right, ...COLORS.binsDark];
  for (let i = 0; i < 60; i++) {
    particles.push({x:Math.random() * W, y:-10 - Math.random() * 60, vx:(Math.random() - .5) * 30, vy:60 + Math.random() * 60,
      life:2.4, max:2.4, color:colors[i % colors.length], size:2.4});
  }
}
function moveEffects(dt) {
  for (const p of particles) { p.x += p.vx * dt; p.y += p.vy * dt; p.life -= dt; }
  particles = particles.filter(p => p.life > 0);
  for (const p of popups) { p.y -= 18 * dt; p.life -= dt; }
  popups = popups.filter(p => p.life > 0);
  binFlip = Math.max(0, binFlip - dt);
  for (const f of binFx) f.life -= dt;
  binFx = binFx.filter(f => f.life > 0);
}
// Points rise from where they were won: numbers only, no words.
function popup(value, x, y, color = COLORS.text, size = 11) {
  popups.push({value, x:Math.min(W - 16, Math.max(16, x)), y, color, size, life:.9});
}

// ---- Drawing (logical units; the canvas transform scales to the screen) ----
const wall = ctx.createLinearGradient(0, 0, 0, H);
wall.addColorStop(0, COLORS.wallTop);
wall.addColorStop(1, COLORS.wallBottom);

function draw() {
  ctx.setTransform(scale * dpr, 0, 0, scale * dpr, 0, 0);
  ctx.fillStyle = wall;
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = COLORS.floor;
  ctx.fillRect(0, BELT.top + BELT.height + 22, W, H);
  if (!game) { drawLoading(); return; }
  drawBelt();
  drawProgress();
  game.rects.forEach((r, i) => drawBin(r, i));
  // Parcels on the belt (the front one at full strength), then those in the air on top.
  const front = game.front();
  for (const p of game.parcels) if (p.state === 'belt') drawParcel(p, {alpha:p === front ? 1 : .72});
  for (const p of game.parcels) if (p.state !== 'belt') drawParcel(p, {shake:p.state === 'hold'});
  for (const p of particles) { ctx.globalAlpha = Math.max(0, p.life / p.max); ctx.fillStyle = p.color; circle(p.x, p.y, p.size); }
  ctx.globalAlpha = 1;
  drawPopups();
  drawHud();
  drawOverlay();
}

function drawLoading() {
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  if (loadFailed) { // no words to show: a large warning sign and a reload arrow, no text
    ctx.font = `48px ${EMOJI}`;
    ctx.fillText('⚠️', W / 2, H / 2 - 20);
    ctx.font = '800 40px system-ui, sans-serif';
    ctx.fillStyle = COLORS.text;
    ctx.fillText('↻', W / 2, H / 2 + 40);
  } else {
    drawBox(W / 2, H / 2, .8, 1);
  }
}

function drawBelt() {
  const {top, height} = BELT;
  ctx.fillStyle = COLORS.roller; // legs
  for (const x of [24, W / 2, W - 24]) ctx.fillRect(x - 3, top + height, 6, 22);
  ctx.fillStyle = COLORS.belt;
  roundRect(-4, top, W + 8, height, 6);
  ctx.fillStyle = COLORS.beltLight;
  ctx.fillRect(0, top + 1, W, 2);
  // Ribs that move with the belt (they stand still with reduced motion).
  ctx.strokeStyle = COLORS.roller;
  ctx.lineWidth = 2;
  const offset = reduceMotion ? 0 : game.beltOffset % 14;
  ctx.beginPath();
  for (let x = offset - 14; x < W + 14; x += 14) { ctx.moveTo(x, top + 5); ctx.lineTo(x, top + height - 3); }
  ctx.stroke();
}

// One dot per parcel of the shift: green when sorted right, grey otherwise, open while still to come.
function drawProgress() {
  const y = BELT.top + BELT.height + 34, gap = 13, start = W / 2 - gap * (SHIFT_SIZE - 1) / 2;
  for (let i = 0; i < SHIFT_SIZE; i++) {
    const result = game.results[i], x = start + i * gap;
    if (result) { ctx.fillStyle = result === 'right' ? COLORS.right : COLORS.dot; circle(x, y, 4); }
    else { ctx.strokeStyle = COLORS.dot; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(x, y, 3.5, 0, Math.PI * 2); ctx.stroke(); }
  }
}

function drawBin(r, i) {
  const color = COLORS.bins[i % 4], dark = COLORS.binsDark[i % 4];
  const mark = binFx.find(f => f.bin === i);
  ctx.fillStyle = color;
  roundRect(r.x, r.y, r.w, r.h, 14);
  ctx.fillStyle = dark; // the slot the parcels drop into
  roundRect(r.x + 10, r.y + 7, r.w - 20, 9, 4.5);
  // Sorted parcels piling up at the bottom; not when the pictures change, as the pile would sit under another picture.
  const count = game.changing ? 0 : Math.min(game.binCounts[i], 6), size = Math.min(14, (r.w - 16) / 6);
  for (let k = 0; k < count; k++) drawBox(r.x + 8 + size / 2 + k * size, r.y + r.h - 6 - size * .35, size / PARCEL.w * 1.6, .9);
  // The picture in a white circle.
  // New pictures grow in quickly (they simply appear with reduced motion).
  const grow = reduceMotion ? 1 : 1 - (binFlip / FLIP) ** 2;
  const radius = Math.min(r.w, r.h) * .3 * Math.max(.05, grow), cy = r.y + r.h * .5;
  ctx.fillStyle = '#ffffff';
  circle(r.cx, cy, radius);
  ctx.font = `${Math.round(radius * 1.25)}px ${EMOJI}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = COLORS.ink;
  ctx.fillText(bank.pictures.find(p => p.id === game.bins[i]).icon, r.cx, cy + radius * .06);
  if (!mark) return;
  const strength = Math.min(1, mark.life / .25);
  ctx.save();
  ctx.globalAlpha = strength;
  ctx.strokeStyle = mark.kind === 'wrong' ? COLORS.wrong : COLORS.right;
  ctx.lineWidth = 4;
  ctx.beginPath(); ctx.roundRect(r.x + 2, r.y + 2, r.w - 4, r.h - 4, 12); ctx.stroke();
  badge(r.x + r.w - 16, r.y + r.h - 16, mark.kind === 'wrong' ? 'cross' : 'tick');
  ctx.restore();
}

function badge(x, y, kind) {
  ctx.fillStyle = kind === 'cross' ? COLORS.wrong : COLORS.right;
  circle(x, y, 10);
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 3;
  ctx.lineCap = 'round';
  ctx.beginPath();
  if (kind === 'cross') { ctx.moveTo(x - 4, y - 4); ctx.lineTo(x + 4, y + 4); ctx.moveTo(x + 4, y - 4); ctx.lineTo(x - 4, y + 4); }
  else { ctx.moveTo(x - 4.5, y); ctx.lineTo(x - 1.5, y + 3.5); ctx.lineTo(x + 5, y - 4); }
  ctx.stroke();
}

// A cardboard box without label, centred at x, y.
function drawBox(x, y, size, alpha) {
  const w = PARCEL.w * size, h = PARCEL.h * size;
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.fillStyle = COLORS.boxDark;
  roundRect(x - w / 2, y - h / 2 + 2 * size, w, h, 6 * size);
  ctx.fillStyle = COLORS.box;
  roundRect(x - w / 2, y - h / 2, w, h, 6 * size);
  ctx.fillStyle = COLORS.tape;
  ctx.fillRect(x - 6 * size, y - h / 2, 12 * size, h * .3);
  ctx.restore();
}

function drawParcel(p, {alpha = 1, shake = false} = {}) {
  const dx = shake && !reduceMotion ? Math.sin(game.time * 40) * 2 : 0;
  const x = p.x + dx, y = p.y, s = p.scale, w = PARCEL.w * s, h = PARCEL.h * s;
  drawBox(x, y, s, alpha);
  ctx.save();
  ctx.globalAlpha = alpha;
  // The label: a large white sticker with the word.
  const lw = w - 14 * s, lh = h - 22 * s, ly = y - h / 2 + 15 * s;
  ctx.fillStyle = COLORS.label;
  roundRect(x - lw / 2, ly, lw, lh, 5 * s);
  if (p.express) { // express: a gold edge and a lightning badge
    ctx.strokeStyle = COLORS.express;
    ctx.lineWidth = 3 * s;
    ctx.beginPath(); ctx.roundRect(x - lw / 2, ly, lw, lh, 5 * s); ctx.stroke();
    ctx.fillStyle = COLORS.express;
    circle(x - w / 2 + 4 * s, y - h / 2 + 4 * s, 9 * s);
    ctx.fillStyle = '#ffffff';
    polygon([[-1, -6], [-5, 1], [-1, 1], [-2, 6], [4, -2], [0, -2], [1, -6]].map(([a, b]) => [x - w / 2 + 4 * s + a * s, y - h / 2 + 4 * s + b * s]));
  }
  ctx.fillStyle = COLORS.ink;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const script = p.script ? `"${SCRIPT_FONTS[p.script]}", cursive` : null;
  fitText(p.label, x, ly + lh / 2 + (script ? 1 * s : 1 * s), lw - 8 * s, (script ? 19 : 24) * s, script ? '400' : '800', script ?? 'system-ui, sans-serif');
  ctx.restore();
}

function fitText(value, x, y, maxWidth, size, weight, family) {
  ctx.font = `${weight} ${size}px ${family}`;
  const width = ctx.measureText(value).width;
  if (width > maxWidth) ctx.font = `${weight} ${size * maxWidth / width}px ${family}`;
  ctx.fillText(value, x, y);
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

// Numbers and icons only: score with combo (left), record (centre), shift of the day (right).
function drawHud() {
  ctx.textBaseline = 'top';
  ctx.font = '800 13px system-ui, sans-serif';
  ctx.fillStyle = COLORS.text;
  ctx.textAlign = 'left';
  const scoreText = number(game.score);
  ctx.fillText(scoreText, 10, 8);
  const multiplier = game.multiplier();
  if (multiplier > 1) {
    ctx.fillStyle = COLORS.gold;
    ctx.fillText(`×${multiplier}`, 16 + ctx.measureText(scoreText).width, 8);
  }
  const highText = number(high), width = ctx.measureText(highText).width;
  starShape(W / 2 - width / 2 - 8, 14, 6, COLORS.gold);
  ctx.fillStyle = COLORS.gold;
  ctx.textAlign = 'center';
  ctx.fillText(highText, W / 2 + 3, 8);
  ctx.fillStyle = COLORS.text;
  ctx.textAlign = 'right';
  const shiftText = `${game.shift + 1}/${SHIFTS.length}`;
  ctx.fillText(shiftText, W - 10, 8);
  drawBox(W - 22 - ctx.measureText(shiftText).width, 14, .14, 1);
}

function starShape(x, y, r, color, outline = false) {
  const points = Array.from({length:10}, (_, i) => {
    const a = -Math.PI / 2 + i * Math.PI / 5, d = i % 2 ? r * .45 : r;
    return [x + Math.cos(a) * d, y + Math.sin(a) * d];
  });
  if (outline) {
    ctx.strokeStyle = color;
    ctx.lineWidth = 2;
    ctx.beginPath();
    points.forEach(([px, py], i) => (i ? ctx.lineTo(px, py) : ctx.moveTo(px, py)));
    ctx.closePath();
    ctx.stroke();
  } else { ctx.fillStyle = color; polygon(points); }
}

function centerText(value, y, size, color = COLORS.text) {
  ctx.font = `800 ${size}px system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = color;
  ctx.fillText(value, W / 2, y);
}

function drawOverlay() {
  if (paused || countdown > 0) {
    ctx.fillStyle = '#2b2f3aa8';
    ctx.fillRect(0, 0, W, H);
    const mid = H / 2 - 10;
    if (countdown > 0) { centerText(String(Math.ceil(countdown)), mid, 64, '#ffffff'); return; }
    ctx.fillStyle = '#ffffff40';
    circle(W / 2, mid, 34);
    ctx.fillStyle = '#ffffff';
    polygon([[W / 2 - 10, mid - 16], [W / 2 - 10, mid + 16], [W / 2 + 16, mid]]);
    return;
  }
  const panel = () => {
    ctx.fillStyle = '#fffdf8e8';
    roundRect(20, 36, W - 40, 112, 18);
  };
  if (game.phase === 'ready') { // the shift number with a parcel; the chutes below are already visible
    panel();
    drawBox(W / 2 - 26, 92, .5, 1);
    ctx.font = '800 44px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = COLORS.text;
    ctx.fillText(String(game.shift + 1), W / 2 + 10, 94);
  } else if (game.phase === 'cleared' && game.lastShift) {
    panel();
    const {stars, right, total} = game.lastShift;
    for (let i = 0; i < 3; i++) starShape(W / 2 + (i - 1) * 40, 74, 16, COLORS.gold, i >= stars);
    centerText(`${right} / ${total}`, 120, 22);
  } else if (game.phase === 'over') {
    ctx.fillStyle = '#2b2f3a55';
    ctx.fillRect(0, 0, W, H);
  }
}

function circle(x, y, r) { ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill(); }
function roundRect(x, y, w, h, r) { ctx.beginPath(); ctx.roundRect(x, y, w, h, r); ctx.fill(); }
function polygon(points) {
  ctx.beginPath();
  points.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  ctx.closePath();
  ctx.fill();
}

renderControls();
requestAnimationFrame(frame);
load();

if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('/parcels/sw.js').catch(error => console.error('Parcels offline registration failed', error));
}
