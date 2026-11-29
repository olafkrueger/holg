// HOLG Stars – game state without DOM: ship, aimed shots, enemy flights, formation, dives, capture and rescue,
// splitters, the mothership, power-ups, combo, collisions, waves, scoring and save/restore.
// Runs on a fixed time step in a logical field of W × H units.
// Random numbers come from an injectable source, so a run can be repeated exactly in tests.

export const W = 224, H = 288, PLAYER_Y = 262;
export const LEVELS = [0, 1, 2];
export const BONUS_EVERY = 4; // every 4th wave only flies past and never shoots
export const BOSS_EVERY = 6; // every 6th wave brings the mothership (it wins over a bonus wave)
export const SPLITTERS_FROM = 2; // from this wave on, the middle wing row are splitters
export const KINDS = {
  drone: {hp:1, points:10, r:7},
  wing: {hp:1, points:20, r:7},
  leader: {hp:2, points:40, r:8},
  splitter: {hp:1, points:30, r:7}, // breaks into two shards when shot
  shard: {hp:1, points:15, r:5}
};
// Per speed level. Level 0 is meant for slow reactions: one diver at a time, few and slow bullets.
export const TUNING = [
  {pace:.55, diveEvery:4.5, divers:1, shootChance:.35, shots:1, bulletSpeed:55, bullets:2, captureChance:.3, coreHp:3, salvoEvery:3.4, salvo:3},
  {pace:.75, diveEvery:3, divers:2, shootChance:.65, shots:1, bulletSpeed:75, bullets:4, captureChance:.3, coreHp:4, salvoEvery:2.5, salvo:4},
  {pace:1, diveEvery:1.8, divers:3, shootChance:.9, shots:2, bulletSpeed:100, bullets:6, captureChance:.35, coreHp:5, salvoEvery:1.8, salvo:5}
];
// The ship is hit only inside a box smaller than its drawing; enemies are hit generously.
export const SHIP = {speed:130, deadZone:1, margin:12, twinGap:8, hitX:4, hitY:5};
export const TIME = {ready:2, cleared:2.2, respawn:2, invulnerable:3, twinHit:1.5, shieldHit:1.2, beam:3, beamOpen:.6, beamClose:.3};
// A tap asks for one shot at the tapped place: it is fired once the ship is below it (or after `aimWait`).
// At most `volleys` volleys are in the air at once, so wild tapping does not help, aiming does.
export const SHOT = {speed:260, every:.12, volleys:2, aimTolerance:3, aimWait:2, spread:55};
// Falling power-ups: caught by flying below them.
export const POWER = {kinds:['triple', 'shield', 'slow'], chance:.08, leaderChance:.3, fall:42, catchX:12, catchY:10, triple:10, slow:6, slowFactor:.5};
// Hits in a row without a miss raise the multiplier by one every `step` hits.
export const COMBO = {step:5, max:5};
export const BOSS = {y:70, enterSpeed:40, sway:62, swaySpeed:.55, cores:[-20, 0, 20], coreY:7, coreR:6, hullX:32, hullY:13,
  corePoints:100, points:500, down:1.4};
const LIVES = 3, MAX_LIVES = 6, FIRST_EXTRA = 1500, EXTRA_EVERY = 5000, PERFECT_BONUS = 300;
const BEAM_Y = 160, BEAM_HALF = 22, TOP = 44, COL = 18, ROW = 18;
const VISIBLE = new Set(['enter', 'home', 'formation', 'dive', 'beam']);

const cols = n => Array.from({length:n}, (_, i) => i - (n - 1) / 2);
const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
// Formation rows from the top: [kind, count].
const ROWS = [['leader', 4], ['wing', 6], ['wing', 8], ['drone', 8], ['drone', 8]];
export const FORMATION_SIZE = ROWS.reduce((n, [, count]) => n + count, 0);
// Which rows fly in together, and along which path. Members alternate between the left path and its mirror.
const GROUPS = [{rows:[3], path:'loop'}, {rows:[0, 1], path:'sweep'}, {rows:[2], path:'sweep'}, {rows:[4], path:'loop'}];
const BOSS_GROUPS = [{rows:[4], path:'loop'}]; // the mothership's escort
const ENTRY = {
  loop: [[90,-14],[90,40],[60,110],[34,160],[56,200],[96,190],[104,150]],
  sweep: [[-14,236],[40,222],[90,184],[96,136],[70,112],[46,130],[60,160]]
};
const BONUS_PATHS = [
  [[-14,70],[60,96],[112,150],[164,110],[176,60],[134,40],[100,70],[96,140],[120,220],[238,250]],
  [[90,-14],[80,80],[40,140],[60,190],[112,200],[164,170],[180,110],[150,70],[110,90],[90,160],[-14,250]],
  [[-14,200],[70,190],[120,150],[130,100],[100,64],[60,80],[60,130],[112,170],[180,140],[238,90]]
];
const BONUS_KINDS = ['drone', 'wing', 'leader'];

// A smooth path (Catmull-Rom) through the points, sampled and measured so it can be followed at any speed.
function route(points, mirror = false) {
  const p = points.map(([x, y]) => ({x: mirror ? W - x : x, y}));
  const pts = [p[0]];
  for (let i = 0; i < p.length - 1; i++) {
    const a = p[i - 1] || p[i], b = p[i], c = p[i + 1], d = p[i + 2] || c;
    for (let s = 1; s <= 8; s++) {
      const t = s / 8, t2 = t * t, t3 = t2 * t;
      const f = (A, B, C, D) => .5 * (2 * B + (C - A) * t + (2 * A - 5 * B + 4 * C - D) * t2 + (3 * B - A - 3 * C + D) * t3);
      pts.push({x:f(a.x, b.x, c.x, d.x), y:f(a.y, b.y, c.y, d.y)});
    }
  }
  const at = [0];
  for (let i = 1; i < pts.length; i++) at.push(at[i - 1] + Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y));
  return {pts, at, length:at[at.length - 1]};
}

export class Game {
  constructor({level = 0, rng = Math.random, from = null} = {}) {
    this.level = LEVELS.includes(level) ? level : 0;
    this.rng = rng;
    this.score = from?.score ?? 0;
    this.lives = from?.lives ?? LIVES;
    this.wave = from?.wave ?? 1;
    this.nextExtra = from?.nextExtra ?? FIRST_EXTRA;
    this.ship = {x:W / 2, state:'alive', twin:!!from?.twin, shield:false, invulnerable:0, respawn:0};
    this.time = 0;
    this.sway = 0;
    this.fireTime = 0;
    this.aim = null;
    this.combo = 0;
    this.power = {triple:0, slow:0};
    this.nextId = 1;
    this.stats = {shots:0, enemyShots:0, hits:0, misses:0};
    this.events = [];
    this.startWave();
  }

  tuning() { return TUNING[this.level] || TUNING[0]; }
  waveFactor() { return 1 + Math.min(this.wave - 1, 10) * .04; }
  slowFactor() { return this.power.slow > 0 ? POWER.slowFactor : 1; }
  pace() { return this.tuning().pace * this.waveFactor() * this.slowFactor(); }
  multiplier() { return Math.min(COMBO.max, 1 + Math.floor(this.combo / COMBO.step)); }
  emit(type, data = {}) { this.events.push({type, ...data}); }
  drainEvents() { const events = this.events; this.events = []; return events; }
  slotPos(slot) { return {x:W / 2 + slot.col * COL + this.sway, y:TOP + slot.row * ROW}; }
  shipXs() {
    const {x, twin} = this.ship;
    return twin ? [x - SHIP.twinGap, x + SHIP.twinGap] : [x];
  }
  shipEdge() { return SHIP.margin + (this.ship.twin ? SHIP.twinGap : 0); }
  visible(enemy) { return VISIBLE.has(enemy.state); }

  // Half-width of a leader's beam at the ship's height; 0 while closed.
  beamWidth(enemy) {
    if (enemy.state !== 'beam') return 0;
    if (this.carry?.leader === enemy.id) return BEAM_HALF;
    const open = clamp(enemy.beam / TIME.beamOpen, 0, 1), close = clamp((TIME.beam - enemy.beam) / TIME.beamClose, 0, 1);
    return BEAM_HALF * Math.min(open, close);
  }

  // ---- Waves ----
  startWave() {
    this.bossWave = this.wave % BOSS_EVERY === 0;
    this.bonus = !this.bossWave && this.wave % BONUS_EVERY === 0;
    this.boss = this.bossWave ? this.makeBoss() : null;
    this.enemies = this.bonus ? this.bonusFlights() : this.formationFlights(this.bossWave ? BOSS_GROUPS : GROUPS);
    this.total = this.enemies.length;
    this.bonusHits = 0;
    this.lastBonus = null;
    this.shots = [];
    this.bullets = [];
    this.drops = [];
    this.aim = null;
    this.carry = null;
    this.rescue = null;
    this.phase = 'ready';
    this.phaseTime = TIME.ready;
    this.diveTime = this.tuning().diveEvery;
    Object.assign(this.ship, {state:'alive', invulnerable:TIME.ready + 1, respawn:0});
    this.snapshot = {wave:this.wave, score:this.score, lives:this.lives, twin:this.ship.twin, nextExtra:this.nextExtra};
    this.emit('waveStart', {wave:this.wave, bonus:this.bonus, boss:this.bossWave});
  }

  rowKind(row) { return row === 2 && this.wave >= SPLITTERS_FROM ? 'splitter' : ROWS[row][0]; }

  formationFlights(groups) {
    const list = [];
    groups.forEach((group, g) => {
      const members = [];
      for (const row of group.rows) for (const col of cols(ROWS[row][1])) members.push({row, col, kind:this.rowKind(row)});
      members.sort((a, b) => a.row - b.row || Math.abs(a.col) - Math.abs(b.col));
      members.forEach((m, i) => list.push(this.makeEnemy(m.kind, {
        slot:{row:m.row, col:m.col}, path:route(ENTRY[group.path], m.col >= 0), delay:g * 2.4 + Math.floor(i / 2) * .28
      })));
    });
    return list;
  }

  bonusFlights() {
    const list = [];
    BONUS_PATHS.forEach((points, g) => {
      for (let i = 0; i < 8; i++) {
        list.push(this.makeEnemy(BONUS_KINDS[g], {path:route(points, i % 2 === 1), delay:g * 3.2 + Math.floor(i / 2) * .3, hp:1}));
      }
    });
    return list;
  }

  makeEnemy(kind, {slot = null, path, delay = 0, hp = KINDS[kind].hp}) {
    return {
      id:this.nextId++, kind, hp, hit:false, slot, x:path.pts[0].x, y:path.pts[0].y, angle:Math.PI / 2,
      state:'wait', wait:delay, path, dist:0, seg:0, exit:!slot, captive:false, capture:false, beam:0, shotsLeft:0, fireY:0
    };
  }

  // The mothership: three cores to shoot out; its hull swallows shots. Tougher on faster levels and later visits.
  makeBoss() {
    const hp = this.tuning().coreHp + Math.max(0, Math.floor(this.wave / BOSS_EVERY) - 1);
    return {x:W / 2, y:-30, t:0, state:'enter', fireTime:2, downTime:0,
      cores:BOSS.cores.map(dx => ({dx, hp, max:hp, hit:0}))};
  }

  clearWave() {
    this.phase = 'cleared';
    this.phaseTime = TIME.cleared;
    if (this.bonus) {
      const perfect = this.bonusHits === this.total;
      if (perfect) this.addScore(PERFECT_BONUS);
      this.lastBonus = {hits:this.bonusHits, total:this.total, perfect};
    }
    this.emit('waveClear', {wave:this.wave, bonus:this.lastBonus, boss:this.bossWave});
  }

  // ---- One time step ----
  // input: {targetX, dir, fire}. fire is a field x (a tap: shoot there) or true (shoot where the ship is).
  update(dt, input = {}) {
    if (this.phase === 'over') return;
    this.time += dt;
    this.sway = Math.sin(this.time * .7) * 8;
    if (this.phase === 'ready' && (this.phaseTime -= dt) <= 0) this.phase = 'play';
    if (this.phase === 'cleared' && (this.phaseTime -= dt) <= 0) { this.wave++; this.startWave(); return; }
    this.tickPowers(dt);
    if (input.fire !== undefined && input.fire !== null && input.fire !== false) this.requestFire(input.fire);
    this.moveShip(dt, input);
    this.fire(dt);
    this.moveShots(dt);
    if (this.phase === 'play') this.scheduleDives(dt);
    this.moveEnemies(dt);
    this.moveBoss(dt);
    this.moveBullets(dt);
    this.moveDrops(dt);
    this.moveCarry(dt);
    this.moveRescue(dt);
    this.collide();
    if (this.phase === 'play' && !this.enemies.length && !this.boss && !this.carry && !this.rescue) this.clearWave();
  }

  // ---- Ship ----
  moveShip(dt, {targetX = null, dir = 0} = {}) {
    const s = this.ship;
    s.invulnerable = Math.max(0, s.invulnerable - dt);
    if (s.state === 'dead' && (s.respawn -= dt) <= 0) {
      Object.assign(s, {state:'alive', x:W / 2, invulnerable:TIME.invulnerable});
      this.bullets = [];
      this.emit('respawn');
    }
    if (s.state !== 'alive') return;
    const max = SHIP.speed * dt;
    if (dir) s.x += Math.sign(dir) * max;
    else if (targetX !== null && targetX !== undefined) {
      const dx = targetX - s.x;
      if (Math.abs(dx) > SHIP.deadZone) s.x += Math.sign(dx) * Math.min(Math.abs(dx), max);
    }
    const edge = this.shipEdge();
    s.x = clamp(s.x, edge, W - edge);
  }

  // A tap asks for a shot; a newer tap replaces one that is still waiting.
  requestFire(at) {
    if (this.ship.state !== 'alive') return;
    const edge = this.shipEdge();
    this.aim = {x: typeof at === 'number' ? clamp(at, edge, W - edge) : null, wait:SHOT.aimWait};
  }

  // Fires the waiting shot once the ship is below the tapped place, the cooldown is over and a volley is free.
  fire(dt) {
    this.fireTime = Math.max(0, this.fireTime - dt);
    const aim = this.aim;
    if (!aim) return;
    if (this.ship.state !== 'alive' || this.phase === 'ready') { this.aim = null; return; }
    aim.wait -= dt;
    // Below the tapped place, or waited long enough: fire from where the ship is.
    if (aim.x !== null && Math.abs(this.ship.x - aim.x) > SHOT.aimTolerance && aim.wait > 0) return;
    const free = new Set(this.shots.map(shot => shot.volley)).size < SHOT.volleys;
    if (this.fireTime > 0 || !free) { // busy: the tap waits a little, then is let go
      if (aim.wait < -SHOT.aimWait / 2) this.aim = null;
      return;
    }
    this.aim = null;
    const volley = {left:0, hit:false, blocked:false};
    const spread = this.power.triple > 0 ? [-1, 0, 1] : [0];
    for (const x of this.shipXs()) for (const side of spread) {
      this.shots.push({x, y:PLAYER_Y - 9, vx:side * SHOT.spread, volley});
      volley.left++;
    }
    this.fireTime = SHOT.every;
    this.stats.shots++;
    this.emit('shot', {triple:spread.length > 1});
  }

  moveShots(dt) {
    for (const shot of this.shots) { shot.y -= SHOT.speed * dt; shot.x += shot.vx * dt; }
    for (const shot of this.shots.filter(s => s.y < -10 || s.x < -10 || s.x > W + 10)) this.spend(shot, false);
  }

  // A shot leaves play. A volley that is gone without any hit is a miss and ends the combo.
  spend(shot, hit) {
    const i = this.shots.indexOf(shot);
    if (i < 0) return;
    this.shots.splice(i, 1);
    const v = shot.volley;
    v.left--;
    if (hit) v.hit = true;
    if (v.left === 0 && !v.hit && !v.blocked) {
      this.stats.misses++;
      if (this.combo) { this.combo = 0; this.emit('comboLost'); }
    }
  }

  // A hit by the player's shot counts toward the combo.
  scoreHit() {
    const before = this.multiplier();
    this.combo++;
    const now = this.multiplier();
    if (now > before) this.emit('comboUp', {multiplier:now});
  }

  loseShip() {
    this.lives--;
    Object.assign(this.ship, {state:'dead', respawn:TIME.respawn, twin:false, shield:false});
    this.shots = [];
    this.aim = null;
    this.combo = 0;
    this.emit('shipLost', {lives:this.lives});
    if (this.lives <= 0) {
      this.lives = 0;
      this.phase = 'over';
      this.emit('gameOver', {score:this.score, wave:this.wave});
    }
  }

  shipHit(index) {
    const s = this.ship, x = this.shipXs()[index];
    if (s.shield) { // the shield takes the hit and is gone
      s.shield = false;
      s.invulnerable = TIME.shieldHit;
      this.emit('shieldHit', {x, y:PLAYER_Y});
      return;
    }
    this.emit('shipHit', {x, y:PLAYER_Y});
    if (s.twin) { // the other ship flies on alone
      s.x = this.shipXs()[1 - index];
      s.twin = false;
      s.invulnerable = TIME.twinHit;
      return;
    }
    this.loseShip();
  }

  // ---- Power-ups ----
  tickPowers(dt) {
    for (const kind of ['triple', 'slow']) {
      if (this.power[kind] > 0 && (this.power[kind] -= dt) <= 0) { this.power[kind] = 0; this.emit('powerEnd', {kind}); }
    }
  }

  maybeDrop(enemy) {
    if (this.drops.length || this.rng() >= (enemy.kind === 'leader' ? POWER.leaderChance : POWER.chance)) return;
    const kinds = POWER.kinds.filter(kind => !(kind === 'shield' && this.ship.shield));
    this.drops.push({x:enemy.x, y:enemy.y, kind:kinds[Math.floor(this.rng() * kinds.length)]});
    this.emit('drop');
  }

  moveDrops(dt) {
    const s = this.ship;
    for (const drop of [...this.drops]) {
      drop.y += POWER.fall * dt;
      const caught = s.state === 'alive' && Math.abs(drop.y - PLAYER_Y) < POWER.catchY &&
        this.shipXs().some(x => Math.abs(x - drop.x) < POWER.catchX);
      if (caught) { this.drops.splice(this.drops.indexOf(drop), 1); this.catchPower(drop); }
    }
    this.drops = this.drops.filter(drop => drop.y < H + 10);
  }

  catchPower(drop) {
    if (drop.kind === 'shield') this.ship.shield = true;
    else this.power[drop.kind] = POWER[drop.kind];
    this.emit('powerUp', {kind:drop.kind, x:drop.x, y:drop.y});
  }

  // ---- Enemies ----
  setPath(enemy, points, state) {
    Object.assign(enemy, {path:route(points), dist:0, seg:0, state});
  }

  // Moves an enemy along its path; true when the end is reached.
  follow(enemy, step) {
    const {pts, at, length} = enemy.path;
    enemy.dist = Math.min(enemy.dist + step, length);
    while (enemy.seg < at.length - 2 && at[enemy.seg + 1] < enemy.dist) enemy.seg++;
    const a = pts[enemy.seg], b = pts[enemy.seg + 1];
    const t = (enemy.dist - at[enemy.seg]) / (at[enemy.seg + 1] - at[enemy.seg] || 1);
    const x = a.x + (b.x - a.x) * t, y = a.y + (b.y - a.y) * t;
    if (x !== enemy.x || y !== enemy.y) enemy.angle = Math.atan2(y - enemy.y, x - enemy.x);
    enemy.x = x;
    enemy.y = y;
    return enemy.dist >= length;
  }

  goHome(enemy, step) {
    const p = this.slotPos(enemy.slot), dx = p.x - enemy.x, dy = p.y - enemy.y, d = Math.hypot(dx, dy);
    if (d <= step) { Object.assign(enemy, {x:p.x, y:p.y, angle:Math.PI / 2, state:'formation'}); return; }
    enemy.x += dx / d * step;
    enemy.y += dy / d * step;
    enemy.angle = Math.atan2(dy, dx);
  }

  scheduleDives(dt) {
    if (this.bonus || this.ship.state !== 'alive' || (this.diveTime -= dt) > 0) return;
    const tune = this.tuning();
    this.diveTime = tune.diveEvery * (.7 + this.rng() * .6) / (1 + Math.min(this.wave - 1, 10) * .05);
    if (this.enemies.filter(e => e.kind !== 'shard' && (e.state === 'dive' || e.state === 'beam')).length >= tune.divers) return;
    const ready = this.enemies.filter(e => e.state === 'formation');
    if (!ready.length) return;
    const enemy = ready[Math.floor(this.rng() * ready.length)];
    const canCapture = enemy.kind === 'leader' && !this.ship.twin && !this.carry && !this.rescue &&
      !this.enemies.some(e => e.captive || e.capture);
    this.dive(enemy, canCapture && this.rng() < tune.captureChance);
  }

  dive(enemy, capture = false) {
    const side = enemy.x < W / 2 ? -1 : 1, {x, y} = enemy, px = this.ship.x;
    const start = [[x, y], [x + side * 10, y - 14], [x + side * 24, y - 2], [x + side * 18, y + 30]];
    Object.assign(enemy, {capture, beam:0, shotsLeft:0});
    if (capture) {
      const bx = clamp(px, 20, W - 20);
      this.setPath(enemy, [...start, [(x + bx) / 2, BEAM_Y - 40], [bx, BEAM_Y]], 'dive');
    } else {
      const tune = this.tuning(), aim = clamp(px + (this.rng() - .5) * 50, 16, W - 16);
      this.setPath(enemy, [...start, [(x + aim) / 2, 150], [aim, 215], [aim - side * 24, 255], [aim - side * 40, H + 24]], 'dive');
      enemy.shotsLeft = this.rng() < tune.shootChance ? tune.shots : 0;
      enemy.fireY = 90 + this.rng() * 50;
    }
    this.emit('dive', {id:enemy.id, capture});
  }

  // A shot splitter breaks into two fast shards that rush past the ship on either side and leave at the bottom.
  split(enemy) {
    const {x, y} = enemy, px = this.ship.x;
    for (const side of [-1, 1]) {
      const tx = px + side * 26;
      const shard = this.makeEnemy('shard', {path:route([[x, y], [x + side * 14, y + 10], [(x + tx) / 2 + side * 16, (y + PLAYER_Y) / 2],
        [tx, PLAYER_Y], [tx + side * 10, H + 20]])});
      shard.state = 'dive';
      this.enemies.push(shard);
    }
    this.emit('split', {x, y});
  }

  moveEnemies(dt) {
    const pace = this.pace();
    for (const enemy of [...this.enemies]) {
      switch (enemy.state) {
        case 'wait':
          if (this.phase === 'play' && (enemy.wait -= dt * pace) <= 0) enemy.state = 'enter';
          break;
        case 'enter':
          if (this.follow(enemy, 120 * pace * dt)) {
            if (enemy.exit) this.remove(enemy);
            else enemy.state = 'home';
          }
          break;
        case 'home':
          this.goHome(enemy, Math.max(50, 100 * pace) * dt);
          break;
        case 'formation': {
          const p = this.slotPos(enemy.slot);
          Object.assign(enemy, {x:p.x, y:p.y, angle:Math.PI / 2});
          break;
        }
        case 'dive':
          if (this.follow(enemy, (enemy.kind === 'shard' ? 150 : 100) * pace * dt)) {
            if (enemy.exit) this.remove(enemy);
            else if (enemy.capture) Object.assign(enemy, {state:'beam', beam:0, angle:Math.PI / 2});
            else Object.assign(enemy, {x:this.slotPos(enemy.slot).x, y:-16, state:'home'}); // re-enters from the top
          } else this.enemyFire(enemy);
          break;
        case 'beam':
          this.updateBeam(enemy, dt);
          break;
      }
    }
  }

  enemyFire(enemy) {
    const tune = this.tuning();
    if (!enemy.shotsLeft || enemy.y < enemy.fireY || enemy.y > PLAYER_Y - 30 || this.ship.state !== 'alive' ||
        this.phase !== 'play' || this.bullets.length >= tune.bullets) return;
    enemy.shotsLeft--;
    enemy.fireY += 30;
    const vy = tune.bulletSpeed * Math.sqrt(this.waveFactor());
    const vx = clamp((this.ship.x - enemy.x) * vy / Math.max(PLAYER_Y - enemy.y, 40), -35, 35);
    this.bullets.push({x:enemy.x, y:enemy.y + 6, vx, vy});
    this.stats.enemyShots++;
    this.emit('enemyShot');
  }

  moveBullets(dt) {
    const f = dt * this.slowFactor();
    for (const b of this.bullets) { b.x += b.vx * f; b.y += b.vy * f; }
    this.bullets = this.bullets.filter(b => b.y < H + 10);
  }

  // ---- The mothership ----
  moveBoss(dt) {
    const b = this.boss;
    if (!b) return;
    for (const core of b.cores) core.hit = Math.max(0, core.hit - dt);
    if (b.state === 'down') { if ((b.downTime -= dt) <= 0) this.boss = null; return; }
    if (b.state === 'enter') {
      b.y += BOSS.enterSpeed * dt;
      if (b.y >= BOSS.y) Object.assign(b, {y:BOSS.y, state:'fight', t:0});
      return;
    }
    const pace = this.pace();
    b.t += dt * pace;
    b.x = W / 2 + Math.sin(b.t * BOSS.swaySpeed * 2) * BOSS.sway;
    if (this.phase !== 'play' || this.ship.state !== 'alive' || (b.fireTime -= dt * this.slowFactor()) > 0) return;
    const tune = this.tuning();
    b.fireTime = tune.salvoEvery * (.8 + this.rng() * .4);
    const alive = b.cores.filter(core => core.hp > 0);
    const core = alive[Math.floor(this.rng() * alive.length)], x = b.x + core.dx, y = b.y + BOSS.coreY + 4;
    const vy = tune.bulletSpeed * Math.sqrt(this.waveFactor());
    const aim = clamp((this.ship.x - x) * vy / (PLAYER_Y - y), -30, 30);
    for (let i = 0; i < tune.salvo && this.bullets.length < tune.bullets + 5; i++) {
      const vx = aim + (i - (tune.salvo - 1) / 2) * 22;
      this.bullets.push({x, y, vx, vy});
      this.stats.enemyShots++;
    }
    this.emit('bossSalvo');
  }

  // A shot on a core damages it; on the hull it is swallowed (no hit, but no miss either).
  hitBoss(shot) {
    const b = this.boss;
    if (!b || b.state === 'down') return false;
    const core = b.cores.find(c => c.hp > 0 && Math.abs(b.x + c.dx - shot.x) < BOSS.coreR &&
      Math.abs(b.y + BOSS.coreY - shot.y) < BOSS.coreR + 3);
    if (core) {
      this.spend(shot, true);
      this.scoreHit();
      this.stats.hits++;
      core.hp--;
      core.hit = .15;
      const x = b.x + core.dx, y = b.y + BOSS.coreY;
      if (core.hp > 0) { this.emit('bossHit', {x, y}); return true; }
      const points = BOSS.corePoints * this.multiplier();
      this.addScore(points);
      this.emit('bossCore', {x, y, points});
      if (b.cores.every(c => c.hp <= 0)) {
        const bonus = BOSS.points * this.multiplier();
        this.addScore(bonus);
        Object.assign(b, {state:'down', downTime:BOSS.down});
        this.bullets = [];
        this.emit('bossDown', {x:b.x, y:b.y, points:bonus});
      }
      return true;
    }
    if (Math.abs(b.x - shot.x) < BOSS.hullX && Math.abs(b.y - shot.y) < BOSS.hullY) {
      shot.volley.blocked = true;
      this.spend(shot, false);
      this.emit('bossBlock', {x:shot.x, y:shot.y});
      return true;
    }
    return false;
  }

  // ---- Capture and rescue ----
  updateBeam(enemy, dt) {
    enemy.beam += dt;
    if (this.carry?.leader === enemy.id) return; // waits for the ship it caught
    if (enemy.beam >= TIME.beam) { enemy.capture = false; enemy.state = 'home'; return; }
    const s = this.ship;
    if (s.state === 'alive' && !s.twin && s.invulnerable <= 0 && enemy.beam > TIME.beamOpen &&
        enemy.beam < TIME.beam - TIME.beamClose && Math.abs(s.x - enemy.x) < BEAM_HALF * .8) {
      s.state = 'captured';
      this.carry = {x:s.x, y:PLAYER_Y, leader:enemy.id};
      this.shots = [];
      this.aim = null;
      this.emit('capture', {x:s.x});
    }
  }

  moveCarry(dt) {
    if (!this.carry) return;
    const c = this.carry, leader = this.enemies.find(e => e.id === c.leader);
    if (!leader) { this.carry = null; this.loseShip(); return; }
    c.y -= 50 * dt;
    c.x += clamp(leader.x - c.x, -50 * dt, 50 * dt);
    if (c.y > leader.y + 10) return;
    this.carry = null;
    Object.assign(leader, {captive:true, capture:false, state:'home'});
    this.emit('captured');
    this.loseShip();
  }

  moveRescue(dt) {
    if (!this.rescue) return;
    const r = this.rescue, s = this.ship, alive = s.state === 'alive';
    const ty = alive ? PLAYER_Y : 200;
    r.y += clamp(ty - r.y, -70 * dt, 70 * dt);
    if (!alive) return;
    const tx = s.x + SHIP.twinGap;
    r.x += clamp(tx - r.x, -70 * dt, 70 * dt);
    if (Math.abs(r.y - PLAYER_Y) < 1 && Math.abs(r.x - tx) < 2) {
      this.rescue = null;
      s.twin = true;
      s.x = clamp(s.x + SHIP.twinGap, SHIP.margin + SHIP.twinGap, W - SHIP.margin - SHIP.twinGap);
      this.emit('rescue');
    }
  }

  // ---- Hits ----
  collide() {
    for (const shot of [...this.shots]) {
      if (this.hitBoss(shot)) continue;
      const enemy = this.enemies.find(e => this.visible(e) &&
        Math.abs(e.x - shot.x) < KINDS[e.kind].r && Math.abs(e.y - shot.y) < KINDS[e.kind].r + 3);
      if (!enemy) continue;
      this.spend(shot, true);
      this.scoreHit();
      this.damage(enemy, true);
    }
    const s = this.ship;
    if (s.state !== 'alive' || s.invulnerable > 0) return;
    const xs = this.shipXs();
    for (let i = 0; i < xs.length; i++) {
      const bullet = this.bullets.find(b => Math.abs(b.x - xs[i]) < SHIP.hitX && Math.abs(b.y - PLAYER_Y) < SHIP.hitY);
      const body = this.enemies.find(e => this.visible(e) &&
        Math.abs(e.x - xs[i]) < SHIP.hitX + 5 && Math.abs(e.y - PLAYER_Y) < SHIP.hitY + 5);
      if (!bullet && !body) continue;
      if (bullet) this.bullets.splice(this.bullets.indexOf(bullet), 1);
      if (body) { body.hp = 1; this.damage(body, false); }
      this.shipHit(i);
      return;
    }
  }

  damage(enemy, byShot) {
    enemy.hp--;
    this.stats.hits++;
    if (enemy.hp > 0) { enemy.hit = true; this.emit('enemyHit', {x:enemy.x, y:enemy.y, kind:enemy.kind}); return; }
    // Enemies are worth double while they are out of the formation, times the combo multiplier for shots.
    const points = KINDS[enemy.kind].points * (enemy.state === 'formation' ? 1 : 2) * (byShot ? this.multiplier() : 1);
    this.addScore(points);
    if (this.bonus) this.bonusHits++;
    if (enemy.captive) this.rescue = {x:enemy.x, y:enemy.y - 12};
    this.remove(enemy);
    this.emit('enemyDown', {x:enemy.x, y:enemy.y, kind:enemy.kind, captive:enemy.captive, points});
    if (byShot) {
      if (enemy.kind === 'splitter') this.split(enemy);
      this.maybeDrop(enemy);
    }
  }

  remove(enemy) { this.enemies = this.enemies.filter(e => e !== enemy); }

  addScore(points) {
    this.score += points;
    while (this.score >= this.nextExtra) {
      this.nextExtra += EXTRA_EVERY;
      if (this.lives < MAX_LIVES) { this.lives++; this.emit('extraLife', {lives:this.lives}); }
    }
  }

  // ---- Save / restore: a game resumes at the start of the wave it was in ----
  serialize() {
    return this.phase === 'over' ? null : JSON.stringify({version:1, ...this.snapshot});
  }

  static restore(json, options = {}) {
    try {
      const d = JSON.parse(json);
      const whole = n => Number.isInteger(n) && n >= 0;
      if (d?.version === 1 && whole(d.wave) && d.wave >= 1 && whole(d.score) && whole(d.lives) && d.lives >= 1 &&
          d.lives <= MAX_LIVES && whole(d.nextExtra) && d.nextExtra > d.score) {
        return new Game({...options, from:{wave:d.wave, score:d.score, lives:d.lives, twin:d.twin === true, nextExtra:d.nextExtra}});
      }
    } catch { /* unreadable save: start fresh */ }
    return new Game(options);
  }
}
