// HOLG Parcels (Paketzentrale) – game state without DOM: the belt, parcels with a written word, the chutes with
// pictures, sorting, showing the right chute after a mistake, combo, shifts, words that come back, save/restore.
// Runs on a fixed time step in a logical field of W × H units.
// Random numbers come from an injectable source, so a run can be repeated exactly in tests.

export const W = 240, H = 360;
export const LEVELS = [0, 1, 2];
export const SHIFT_SIZE = 10; // parcels per shift
// A day is five shifts. Each brings a little more: more chutes, words as usually written, look-alike words
// (same first letter), two parcels on the belt, and handwriting. `pace` shortens the belt time per shift.
export const SHIFTS = [
  {bins:2, styles:['upper'], similar:false, belt:1, express:0},
  {bins:3, styles:['upper'], similar:false, belt:1, express:.15},
  {bins:3, styles:['upper', 'normal'], similar:false, belt:1, express:.15},
  {bins:4, styles:['upper', 'normal'], similar:true, belt:2, express:.2},
  {bins:4, styles:['upper', 'normal', 'script'], similar:true, belt:2, express:.2}
];
export const SCRIPTS = ['va', 'sas', 'grund']; // Vereinfachte Ausgangsschrift, Schulausgangsschrift, Grundschrift
// Per level: seconds a normal parcel needs for the whole belt in the first shift, and whether the chutes keep their
// pictures for the whole shift (level 1, a gentle start) or every parcel brings new ones (levels 2 and 3).
export const TUNING = [{travel:12, changing:false}, {travel:11, changing:true}, {travel:8, changing:true}];
export const PACE = .93; // each shift's belt is this much quicker
export const PARCEL = {w:104, h:56};
export const BELT = {top:110, height:18, startX:-PARCEL.w / 2, endX:W - PARCEL.w / 2 + 10};
export const PARCEL_Y = BELT.top - PARCEL.h / 2;
export const BINS = {top:170, bottom:352, margin:10, gap:10};
export const TIME = {ready:2.2, cleared:3, fly:.45, wrong:.8, gap:.6, lock:.25};
export const POINTS = {base:10, express:20, quick:10, perfect:100};
export const EXPRESS_PACE = .7; // express parcels cross the belt in 70 % of the time
// Right sorts in a row raise the multiplier by one every `step` sorts.
export const COMBO = {step:5, max:5};
export const STAR_LIMITS = [3, 6, 9]; // right sorts in a shift for one, two and three stars
const MISSED_WEIGHT = 2, MISSED_MAX = 6, RECENT = 3;

const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
function shuffle(list, rng) {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}

// The chutes for n pictures: side by side for two and three, two rows of two for four.
export function binRects(n) {
  const {top, bottom, margin, gap} = BINS, height = bottom - top;
  const cols = n === 4 ? 2 : n, rows = n === 4 ? 2 : 1;
  const w = (W - margin * 2 - gap * (cols - 1)) / cols, h = (height - gap * (rows - 1)) / rows;
  return Array.from({length:n}, (_, i) => {
    const x = margin + (i % cols) * (w + gap), y = top + Math.floor(i / cols) * (h + gap);
    return {x, y, w, h, cx:x + w / 2, cy:y + h * .45};
  });
}

// The written label of a parcel: in capitals (HUND), as usually written (Hund), or the same in handwriting.
export function labelText(word, style) {
  return style === 'upper' ? word : word[0] + word.slice(1).toLowerCase();
}

export class Game {
  constructor({level = 0, rng = Math.random, bank, language = 'de', from = null} = {}) {
    if (!bank?.pictures?.length) throw new Error('Parcels needs the picture bank');
    this.level = LEVELS.includes(level) ? level : 0;
    this.rng = rng;
    this.language = language;
    this.pictures = new Map(bank.pictures.map(p => [p.id, p]));
    this.score = from?.score ?? 0;
    this.missed = {...(from?.missed ?? {})}; // words sorted wrongly in this game come back more often
    this.combo = 0;
    this.time = 0;
    this.beltOffset = 0;
    this.events = [];
    this.stats = {right:0, wrong:0, missed:0};
    this.recent = []; // the last words, so the same word does not come again straight away
    this.positions = []; // where the right picture was for the last parcels
    this.startShift(from?.shift ?? 0);
  }

  word(id) { return this.pictures.get(id).word[this.language]; }
  get changing() { return TUNING[this.level].changing; }
  multiplier() { return Math.min(COMBO.max, 1 + Math.floor(this.combo / COMBO.step)); }
  emit(type, data = {}) { this.events.push({type, ...data}); }
  drainEvents() { const e = this.events; this.events = []; return e; }

  // ---- Shifts ----
  startShift(index) {
    this.shift = index;
    this.config = SHIFTS[index];
    this.shiftBins = this.chooseBins(this.config); // the chutes while they stay the same
    this.upcoming = this.changing ? this.pickSet() : null; // with changing chutes: those of the first parcel
    this.bins = this.upcoming?.bins ?? this.shiftBins; // the pictures shown now
    this.rects = binRects(this.bins.length);
    this.binCounts = this.bins.map(() => 0);
    this.plan = this.planParcels();
    this.spawned = 0;
    this.parcels = [];
    this.results = []; // 'right' | 'wrong' | 'missed', one per decided parcel, in order
    this.sinceSpawn = Infinity;
    this.sinceEmpty = TIME.gap;
    this.lock = 0;
    this.lastShift = null;
    this.phase = 'ready';
    this.phaseTime = TIME.ready;
    this.snapshot = {shift:index, score:this.score, missed:{...this.missed}};
    this.emit('shiftStart', {shift:index});
  }

  // Missed words first, then (from shift 4) words with the same first letter, then any others; in random places.
  chooseBins({bins:n, similar}) {
    const ids = [...this.pictures.keys()];
    const chosen = shuffle(Object.keys(this.missed).filter(id => this.pictures.has(id)), this.rng)
      .sort((a, b) => this.missed[b] - this.missed[a]).slice(0, Math.min(2, n));
    if (similar) {
      const first = id => this.word(id)[0];
      const groups = new Map();
      for (const id of ids) groups.set(first(id), [...(groups.get(first(id)) ?? []), id]);
      const letter = chosen.length && groups.get(first(chosen[0])).length > 1 ? first(chosen[0])
        : shuffle([...groups.keys()].filter(l => groups.get(l).length > 1), this.rng)[0];
      for (const id of shuffle(groups.get(letter) ?? [], this.rng)) if (chosen.length < n && !chosen.includes(id)) chosen.push(id);
    }
    for (const id of shuffle(ids, this.rng)) if (chosen.length < n && !chosen.includes(id)) chosen.push(id);
    return shuffle(chosen, this.rng);
  }

  // Every chute gets its share of the ten parcels; the rest leans towards missed words. Never three in a row.
  planParcels() {
    const n = this.shiftBins.length, list = [];
    for (let i = 0; i < SHIFT_SIZE - (SHIFT_SIZE % n); i++) list.push(i % n);
    const weights = this.shiftBins.map(id => 1 + MISSED_WEIGHT * (this.missed[id] ?? 0));
    const total = weights.reduce((a, b) => a + b, 0);
    while (list.length < SHIFT_SIZE) {
      let r = this.rng() * total, bin = 0;
      while (r >= weights[bin]) r -= weights[bin++];
      list.push(Math.min(bin, n - 1));
    }
    let order = shuffle(list, this.rng);
    for (let tries = 0; tries < 50 && order.some((b, i) => i >= 2 && b === order[i - 1] && b === order[i - 2]); tries++) {
      order = shuffle(list, this.rng);
    }
    const styles = this.config.styles;
    return order.map((bin, i) => {
      const style = styles[(i + Math.floor(this.rng() * styles.length)) % styles.length];
      return {
        bin, style,
        script: style === 'script' ? SCRIPTS[Math.floor(this.rng() * SCRIPTS.length)] : null,
        express: this.rng() < this.config.express
      };
    });
  }

  // With changing chutes: a word for the next parcel (missed words more often, not one of the last few), and the
  // pictures to go with it: the right one in a random place (not three times in the same place), the others from
  // the bank – from shift 4 first those whose word starts with the same letter.
  pickSet() {
    const ids = [...this.pictures.keys()], n = this.config.bins;
    const candidates = ids.filter(id => !this.recent.includes(id));
    const weights = candidates.map(id => 1 + MISSED_WEIGHT * (this.missed[id] ?? 0));
    let r = this.rng() * weights.reduce((a, b) => a + b, 0), k = 0;
    while (k < candidates.length - 1 && r >= weights[k]) r -= weights[k++];
    const id = candidates[k], first = this.word(id)[0];
    let others = shuffle(ids.filter(other => other !== id), this.rng);
    if (this.config.similar) {
      const same = other => this.word(other)[0] === first;
      others = [...others.filter(same), ...others.filter(other => !same(other))];
    }
    const bins = others.slice(0, n - 1);
    let bin = Math.floor(this.rng() * n);
    const [a, b] = this.positions.slice(-2);
    if (a === b && bin === a) bin = (bin + 1 + Math.floor(this.rng() * (n - 1))) % n;
    bins.splice(bin, 0, id);
    this.recent = [id, ...this.recent].slice(0, Math.min(RECENT, ids.length - n));
    this.positions = [...this.positions, bin].slice(-2);
    return {id, bin, bins};
  }

  setBins(bins) {
    if (bins === this.bins) return;
    this.bins = bins;
    this.emit('chutes');
  }

  // ---- Parcels ----
  travelTime(express) {
    return TUNING[this.level].travel * PACE ** this.shift * (express ? EXPRESS_PACE : 1);
  }
  onBelt() { return this.parcels.filter(p => p.state === 'belt'); }
  // The parcel a tap sorts: the one furthest along the belt.
  front() { return this.onBelt().reduce((best, p) => (!best || p.x > best.x ? p : best), null); }

  spawn() {
    const planned = this.plan[this.spawned++];
    const express = planned.express && this.onBelt().length === 0; // a fast parcel never runs into a slow one
    let id, bin;
    if (this.changing) {
      const set = this.upcoming ?? this.pickSet();
      this.upcoming = null;
      this.setBins(set.bins);
      ({id, bin} = set);
    } else {
      this.upcoming = null;
      this.setBins(this.shiftBins);
      bin = planned.bin;
      id = this.shiftBins[bin];
    }
    const parcel = {
      n:this.spawned, id, bin, style:planned.style, script:planned.script, express,
      label:labelText(this.word(id), planned.style === 'upper' ? 'upper' : 'normal'),
      x:BELT.startX, y:PARCEL_Y, speed:(BELT.endX - BELT.startX) / this.travelTime(express),
      state:'belt', scale:1, points:0
    };
    this.parcels.push(parcel);
    this.sinceSpawn = 0;
    this.emit('parcelIn', {express});
  }

  maybeSpawn(dt) {
    this.sinceSpawn += dt;
    const belt = this.onBelt();
    if (belt.length === 0) this.sinceEmpty += dt; else this.sinceEmpty = 0;
    if (this.spawned >= SHIFT_SIZE) return;
    // The chutes only change when no parcel is left on the belt or in the air, so every parcel lands where it belongs.
    if ((this.changing || this.bins !== this.shiftBins) && this.parcels.length > 0) { this.sinceEmpty = 0; return; }
    if (belt.length === 0) { if (this.sinceEmpty >= TIME.gap) this.spawn(); return; }
    const last = belt.reduce((a, p) => (p.x < a.x ? p : a));
    if (belt.length < this.config.belt && this.sinceSpawn >= this.travelTime(false) * .5 &&
        last.x > BELT.startX + PARCEL.w + 16 && !last.express) this.spawn();
  }

  // Sends a parcel through the air into chute `bin`; `then` says what happens when it lands.
  fly(parcel, bin, then) {
    const r = this.rects[bin];
    Object.assign(parcel, {state:'fly', then, to:bin, t:0, fromX:parcel.x, fromY:parcel.y, toX:r.cx, toY:r.cy});
  }

  // A tap on a chute while the front parcel is on the belt.
  sort(bin) {
    const parcel = this.front();
    if (!parcel || this.lock > 0 || bin < 0 || bin >= this.bins.length) return;
    this.lock = TIME.lock; // a trembling double tap counts once
    this.emit('tap', {bin});
    if (bin === parcel.bin) {
      this.combo++;
      if (this.combo % COMBO.step === 0 && this.multiplier() > 1 && this.combo <= COMBO.step * (COMBO.max - 1)) {
        this.emit('comboUp', {multiplier:this.multiplier()});
      }
      const left = clamp(1 - (parcel.x - BELT.startX) / (BELT.endX - BELT.startX), 0, 1);
      parcel.points = (parcel.express ? POINTS.express : POINTS.base) + Math.round(POINTS.quick * left);
      parcel.points *= this.multiplier();
      this.results.push('right');
      this.stats.right++;
      if (this.missed[parcel.id]) { if (--this.missed[parcel.id] <= 0) delete this.missed[parcel.id]; }
      this.fly(parcel, bin, 'right');
    } else {
      this.breakCombo();
      this.results.push('wrong');
      this.stats.wrong++;
      this.remember(parcel.id);
      this.fly(parcel, bin, 'wrong');
    }
  }

  breakCombo() {
    if (this.combo > 0) this.emit('comboLost');
    this.combo = 0;
  }
  remember(id) { this.missed[id] = Math.min(MISSED_MAX, (this.missed[id] ?? 0) + 1); }

  moveParcel(p, dt) {
    if (p.state === 'belt') {
      p.x += p.speed * dt;
      if (p.x >= BELT.endX) { // fell off the end: the parcel goes to its chute by itself, to show where it belongs
        this.breakCombo();
        this.results.push('missed');
        this.stats.missed++;
        this.remember(p.id);
        this.emit('missed', {bin:p.bin});
        this.fly(p, p.bin, 'show');
      }
    } else if (p.state === 'fly') {
      p.t = Math.min(1, p.t + dt / TIME.fly);
      const t = p.t, ease = t * t * (3 - 2 * t);
      p.x = p.fromX + (p.toX - p.fromX) * ease;
      p.y = p.fromY + (p.toY - p.fromY) * ease - Math.sin(Math.PI * t) * 36; // a small arc
      p.scale = 1 - .45 * ease;
      if (t >= 1) this.land(p);
    } else if (p.state === 'hold') {
      p.t -= dt;
      if (p.t <= 0) this.fly(p, p.bin, 'show');
    }
  }

  land(p) {
    const at = {bin:p.to, x:p.toX, y:p.toY};
    if (p.then === 'right') {
      this.score += p.points;
      this.binCounts[p.to]++;
      p.state = 'gone';
      this.emit('sorted', {...at, points:p.points, express:p.express});
    } else if (p.then === 'wrong') { // stays a moment on the wrong chute, then goes to the right one
      Object.assign(p, {state:'hold', t:TIME.wrong});
      this.emit('wrong', {...at, right:p.bin});
    } else {
      this.binCounts[p.to]++;
      p.state = 'gone';
      this.emit('shown', at);
    }
  }

  endShift() {
    const right = this.results.filter(r => r === 'right').length;
    const stars = STAR_LIMITS.filter(limit => right >= limit).length;
    const perfect = right === SHIFT_SIZE;
    if (perfect) this.score += POINTS.perfect * (this.shift + 1);
    this.lastShift = {right, total:SHIFT_SIZE, stars, perfect};
    this.phase = 'cleared';
    this.phaseTime = TIME.cleared;
    this.emit('shiftEnd', {...this.lastShift});
  }

  update(dt, {tap = null} = {}) {
    this.time += dt;
    this.lock = Math.max(0, this.lock - dt);
    if (this.phase === 'over') return;
    if (this.phase === 'ready' || this.phase === 'cleared') {
      this.phaseTime -= dt;
      if (this.phaseTime > 0) return;
      if (this.phase === 'ready') { this.phase = 'play'; return; }
      if (this.shift + 1 >= SHIFTS.length) { this.phase = 'over'; this.emit('gameOver', {score:this.score}); return; }
      this.startShift(this.shift + 1);
      return;
    }
    this.beltOffset += (BELT.endX - BELT.startX) / this.travelTime(false) * dt;
    if (tap !== null) this.sort(tap);
    this.maybeSpawn(dt);
    for (const p of this.parcels) this.moveParcel(p, dt);
    this.parcels = this.parcels.filter(p => p.state !== 'gone');
    if (this.spawned >= SHIFT_SIZE && this.parcels.length === 0) this.endShift();
  }

  // Which chute is at a place on the field (logical units), or null.
  binAt(x, y) {
    const pad = BINS.gap / 2; // the gaps between chutes count for the nearer one
    const i = this.rects.findIndex(r => x >= r.x - pad && x <= r.x + r.w + pad && y >= r.y - pad && y <= r.y + r.h + pad);
    return i < 0 ? null : i;
  }

  // ---- Save: the running game at the start of its current shift ----
  serialize() {
    return this.phase === 'over' ? null : JSON.stringify({version:1, ...this.snapshot});
  }

  static restore(json, options = {}) {
    try {
      const d = JSON.parse(json);
      const whole = n => Number.isInteger(n) && n >= 0;
      const ids = new Set(options.bank?.pictures?.map(p => p.id) ?? []);
      const missedOk = d?.missed && typeof d.missed === 'object' && !Array.isArray(d.missed) &&
        Object.entries(d.missed).every(([id, n]) => ids.has(id) && whole(n) && n >= 1 && n <= MISSED_MAX);
      if (d?.version === 1 && whole(d.shift) && d.shift < SHIFTS.length && whole(d.score) && missedOk) {
        return new Game({...options, from:{shift:d.shift, score:d.score, missed:d.missed}});
      }
    } catch { /* unreadable save: start fresh */ }
    return new Game(options);
  }
}
