// HOLG Stars – game state without DOM: ship, enemy flights, formation, dives, capture and rescue,
// collisions, waves, scoring and save/restore. Runs on a fixed time step in a logical field of W × H units.
// Random numbers come from an injectable source, so a run can be repeated exactly in tests.

export const W = 224, H = 288, PLAYER_Y = 262;
export const LEVELS = [0, 1, 2];
export const BONUS_EVERY = 4; // every 4th wave only flies past and never shoots
export const KINDS = {
  drone: {hp:1, points:10, r:7},
  wing: {hp:1, points:20, r:7},
  leader: {hp:2, points:40, r:8}
};
// Per speed level. Level 0 is meant for slow reactions: one diver at a time, few and slow bullets.
export const TUNING = [
  {pace:.55, diveEvery:4.5, divers:1, shootChance:.35, shots:1, bulletSpeed:55, bullets:2, captureChance:.3},
  {pace:.75, diveEvery:3, divers:2, shootChance:.65, shots:1, bulletSpeed:75, bullets:4, captureChance:.3},
  {pace:1, diveEvery:1.8, divers:3, shootChance:.9, shots:2, bulletSpeed:100, bullets:6, captureChance:.35}
];
// The ship is hit only inside a box smaller than its drawing; enemies are hit generously.
export const SHIP = {speed:130, deadZone:1, margin:12, twinGap:8, hitX:4, hitY:5};
export const TIME = {ready:2, cleared:2.2, respawn:2, invulnerable:3, twinHit:1.5, beam:3, beamOpen:.6, beamClose:.3};
const SHOT = {speed:260, every:.3, perShip:2};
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
    this.ship = {x:W / 2, state:'alive', twin:!!from?.twin, invulnerable:0, respawn:0};
    this.time = 0;
    this.sway = 0;
    this.fireTime = 0;
    this.nextId = 1;
    this.stats = {shots:0, enemyShots:0, hits:0};
    this.events = [];
    this.startWave();
  }

  tuning() { return TUNING[this.level] || TUNING[0]; }
  waveFactor() { return 1 + Math.min(this.wave - 1, 10) * .04; }
  pace() { return this.tuning().pace * this.waveFactor(); }
  emit(type, data = {}) { this.events.push({type, ...data}); }
  drainEvents() { const events = this.events; this.events = []; return events; }
  slotPos(slot) { return {x:W / 2 + slot.col * COL + this.sway, y:TOP + slot.row * ROW}; }
  shipXs() {
    const {x, twin} = this.ship;
    return twin ? [x - SHIP.twinGap, x + SHIP.twinGap] : [x];
  }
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
    this.bonus = this.wave % BONUS_EVERY === 0;
    this.enemies = this.bonus ? this.bonusFlights() : this.formationFlights();
    this.total = this.enemies.length;
    this.bonusHits = 0;
    this.lastBonus = null;
    this.shots = [];
    this.bullets = [];
    this.carry = null;
    this.rescue = null;
    this.phase = 'ready';
    this.phaseTime = TIME.ready;
    this.diveTime = this.tuning().diveEvery;
    Object.assign(this.ship, {state:'alive', invulnerable:TIME.ready + 1, respawn:0});
    this.snapshot = {wave:this.wave, score:this.score, lives:this.lives, twin:this.ship.twin, nextExtra:this.nextExtra};
    this.emit('waveStart', {wave:this.wave, bonus:this.bonus});
  }

  formationFlights() {
    const list = [];
    GROUPS.forEach((group, g) => {
      const members = [];
      for (const row of group.rows) for (const col of cols(ROWS[row][1])) members.push({row, col, kind:ROWS[row][0]});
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

  clearWave() {
    this.phase = 'cleared';
    this.phaseTime = TIME.cleared;
    if (this.bonus) {
      const perfect = this.bonusHits === this.total;
      if (perfect) this.addScore(PERFECT_BONUS);
      this.lastBonus = {hits:this.bonusHits, total:this.total, perfect};
    }
    this.emit('waveClear', {wave:this.wave, bonus:this.lastBonus});
  }

  // ---- One time step ----
  update(dt, input = {}) {
    if (this.phase === 'over') return;
    this.time += dt;
    this.sway = Math.sin(this.time * .7) * 8;
    if (this.phase === 'ready' && (this.phaseTime -= dt) <= 0) this.phase = 'play';
    if (this.phase === 'cleared' && (this.phaseTime -= dt) <= 0) { this.wave++; this.startWave(); return; }
    this.moveShip(dt, input);
    this.fire(dt);
    this.moveShots(dt);
    if (this.phase === 'play') this.scheduleDives(dt);
    this.moveEnemies(dt);
    this.moveBullets(dt);
    this.moveCarry(dt);
    this.moveRescue(dt);
    this.collide();
    if (this.phase === 'play' && !this.enemies.length && !this.carry && !this.rescue) this.clearWave();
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
    const edge = SHIP.margin + (s.twin ? SHIP.twinGap : 0);
    s.x = clamp(s.x, edge, W - edge);
  }

  // Firing is automatic: a volley whenever the cooldown allows and the shot limit is not reached.
  fire(dt) {
    this.fireTime = Math.max(0, this.fireTime - dt);
    if (this.ship.state !== 'alive' || this.phase === 'ready' || this.fireTime > 0) return;
    const xs = this.shipXs();
    if (this.shots.length + xs.length > SHOT.perShip * xs.length) return;
    for (const x of xs) this.shots.push({x, y:PLAYER_Y - 9});
    this.fireTime = SHOT.every;
    this.stats.shots++;
    this.emit('shot');
  }

  moveShots(dt) {
    for (const shot of this.shots) shot.y -= SHOT.speed * dt;
    this.shots = this.shots.filter(shot => shot.y > -10);
  }

  loseShip() {
    this.lives--;
    Object.assign(this.ship, {state:'dead', respawn:TIME.respawn, twin:false});
    this.shots = [];
    this.emit('shipLost', {lives:this.lives});
    if (this.lives <= 0) {
      this.lives = 0;
      this.phase = 'over';
      this.emit('gameOver', {score:this.score, wave:this.wave});
    }
  }

  shipHit(index) {
    const s = this.ship, x = this.shipXs()[index];
    this.emit('shipHit', {x, y:PLAYER_Y});
    if (s.twin) { // the other ship flies on alone
      s.x = this.shipXs()[1 - index];
      s.twin = false;
      s.invulnerable = TIME.twinHit;
      return;
    }
    this.loseShip();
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
    if (this.enemies.filter(e => e.state === 'dive' || e.state === 'beam').length >= tune.divers) return;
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
          if (this.follow(enemy, 100 * pace * dt)) {
            if (enemy.capture) Object.assign(enemy, {state:'beam', beam:0, angle:Math.PI / 2});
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
    for (const b of this.bullets) { b.x += b.vx * dt; b.y += b.vy * dt; }
    this.bullets = this.bullets.filter(b => b.y < H + 10);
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
      const enemy = this.enemies.find(e => this.visible(e) &&
        Math.abs(e.x - shot.x) < KINDS[e.kind].r && Math.abs(e.y - shot.y) < KINDS[e.kind].r + 3);
      if (!enemy) continue;
      this.shots.splice(this.shots.indexOf(shot), 1);
      this.damage(enemy);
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
      if (body) { body.hp = 1; this.damage(body); }
      this.shipHit(i);
      return;
    }
  }

  damage(enemy) {
    enemy.hp--;
    this.stats.hits++;
    if (enemy.hp > 0) { enemy.hit = true; this.emit('enemyHit', {x:enemy.x, y:enemy.y, kind:enemy.kind}); return; }
    // Enemies are worth double while they are out of the formation.
    this.addScore(KINDS[enemy.kind].points * (enemy.state === 'formation' ? 1 : 2));
    if (this.bonus) this.bonusHits++;
    if (enemy.captive) this.rescue = {x:enemy.x, y:enemy.y - 12};
    this.remove(enemy);
    this.emit('enemyDown', {x:enemy.x, y:enemy.y, kind:enemy.kind, captive:enemy.captive});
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
