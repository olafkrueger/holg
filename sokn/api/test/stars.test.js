import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Game, BOSS, COMBO, ENERGY, FORMATION_SIZE, PLAYER_Y, POWER, SHIP, SHOT, TIME, TUNING, W } from '../../../stars/app/js/game.js';
import { buildServer } from '../src/server.js';
import { openDb } from '../src/db.js';

const appDir = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..', 'stars', 'app');
const seeded = (seed = 1) => () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
const STEP = 1 / 60;
const run = (game, seconds, input = () => ({})) => {
  for (let i = 0; i < Math.round(seconds / STEP); i++) game.update(STEP, input(game));
};
// A game in play with only the given enemies, and no dives unless a test starts one.
function playing(level = 0, enemies = []) {
  const game = new Game({level, rng:seeded(3)});
  game.phase = 'play';
  game.ship.invulnerable = 0;
  game.enemies = enemies.map(kind => {
    const enemy = game.makeEnemy(kind, {slot:{row:0, col:0}, path:{pts:[{x:0, y:0}, {x:0, y:0}], at:[0, 0], length:0}});
    enemy.state = 'formation';
    return enemy;
  });
  game.diveTime = Infinity;
  return game;
}

test('offline cache lists every file the game needs, and each one is served', async t => {
  const source = fs.readFileSync(path.join(appDir, 'sw.js'), 'utf8');
  const core = new Function(`return ${source.match(/const CORE = (\[[\s\S]*?\]);/)[1]}`)();
  const appFiles = fs.readdirSync(appDir, {recursive:true})
    .map(file => file.replaceAll('\\', '/'))
    .filter(file => fs.statSync(path.join(appDir, file)).isFile() && file !== 'sw.js')
    .map(file => file === 'index.html' ? '/stars/' : `/stars/${file}`);
  assert.deepEqual(appFiles.filter(file => !core.includes(file)), [], 'files missing from the offline list in stars/app/sw.js');
  const app = await buildServer({db:openDb(':memory:'), logger:false});
  t.after(() => app.close());
  for (const url of [...core, '/stars/sw.js']) assert.equal((await app.inject(url)).statusCode, 200, url);
  assert.match((await app.inject('/stars/')).body, /<title>Sterne – HOLG<\/title>/);
  assert.match((await app.inject('/holg/play/')).body, /href="\/stars\/"/);
});

test('a new game has three lives and a full formation waiting to fly in', () => {
  const game = new Game({rng:seeded()});
  assert.equal(game.lives, 3);
  assert.equal(game.wave, 1);
  assert.equal(game.phase, 'ready');
  assert.equal(game.enemies.length, FORMATION_SIZE);
  assert.ok(game.enemies.every(e => e.state === 'wait'));
  run(game, TIME.ready + 20);
  assert.ok(game.enemies.some(e => e.state === 'formation'), 'enemies settle into the formation');
});

test('the ship glides toward the finger at a capped speed and never overshoots', () => {
  const game = playing();
  let previous = game.ship.x;
  for (let i = 0; i < 120; i++) {
    game.update(STEP, {targetX:200});
    assert.ok(game.ship.x - previous <= SHIP.speed * STEP + 1e-9, 'speed is capped');
    assert.ok(game.ship.x <= 200, 'no overshoot');
    previous = game.ship.x;
  }
  assert.equal(game.ship.x, 200);
  game.update(STEP, {targetX:200.5});
  assert.equal(game.ship.x, 200, 'tiny movements inside the dead zone are ignored');
  run(game, 3, () => ({targetX:-50}));
  assert.equal(game.ship.x, SHIP.margin, 'stays inside the field');
  run(game, .5, () => ({dir:1}));
  assert.ok(game.ship.x > SHIP.margin, 'keyboard direction moves it');
});

test('the ship fires only when tapped, and keeps to the shot limit', () => {
  const game = playing();
  run(game, 3);
  assert.equal(game.stats.shots, 0, 'no firing without a tap');
  let most = 0;
  for (let i = 0; i < 180; i++) { game.update(STEP, {fire:true}); most = Math.max(most, game.shots.length); }
  assert.equal(most, 2, 'two shots at most');
});

test('each volley costs energy, a hit gives it back, and an empty ship only clicks', () => {
  const game = playing(0, ['drone']);
  game.update(STEP);
  assert.equal(game.energy, ENERGY.max);
  game.update(STEP, {fire:true});
  assert.equal(game.energy, ENERGY.max - 1, 'a shot costs one');
  game.shots = [];
  const drone = game.enemies[0];
  game.update(STEP, {fire:drone.x, targetX:drone.x});
  run(game, 1.5, g => ({targetX:drone.x}));
  assert.equal(game.enemies.length, 0);
  assert.equal(game.energy, ENERGY.max - 1, 'the hit gave its energy back');

  game.energy = 0;
  game.update(STEP, {fire:true});
  assert.equal(game.shots.length, 0, 'no shot without energy');
  assert.ok(game.drainEvents().some(e => e.type === 'empty'));
});

test('low energy refills slowly by itself, faster on the slow level', () => {
  const refilled = level => {
    const game = playing(level, ['drone']);
    game.enemies[0].state = 'wait';
    game.energy = 0;
    run(game, 3);
    return game.energy;
  };
  assert.equal(refilled(0), Math.floor(3 / TUNING[0].refill));
  assert.ok(refilled(0) > refilled(2));
  const game = playing(0, ['drone']);
  game.enemies[0].state = 'wait';
  game.energy = ENERGY.low;
  run(game, 5);
  assert.equal(game.energy, ENERGY.low, 'it never refills above the low mark by itself');
});

test('energy is full at each wave, after a lost ship, and not used in bonus waves', () => {
  const game = playing(0, ['drone']);
  game.enemies[0].state = 'wait';
  game.energy = 1;
  game.bullets = [{x:game.ship.x, y:PLAYER_Y, vx:0, vy:0}];
  game.update(STEP);
  run(game, TIME.respawn + .1);
  assert.equal(game.energy, ENERGY.max, 'a new ship starts full');
  const bonus = new Game({rng:seeded(4), from:{wave:4, score:0, lives:3, nextExtra:1500}});
  run(bonus, TIME.ready + .1);
  bonus.update(STEP, {fire:true});
  assert.equal(bonus.shots.length, 1);
  assert.equal(bonus.energy, ENERGY.max, 'shots are free in a bonus wave');
});

test('a tap sends the ship below the tapped place and fires once it is there', () => {
  const game = playing();
  game.update(STEP, {targetX:180, fire:180});
  assert.equal(game.shots.length, 0, 'not yet: the ship is still on its way');
  assert.equal(game.aim.x, 180);
  run(game, 1, () => ({targetX:180}));
  assert.equal(game.shots.length, 1, 'fired on arrival');
  assert.ok(Math.abs(game.shots[0].x - 180) <= SHOT.aimTolerance);
  assert.equal(game.aim, null);

  const late = playing();
  late.update(STEP, {fire:200}); // the ship is not steered there
  run(late, SHOT.aimWait + .1);
  assert.equal(late.stats.shots, 1, 'a tap the ship cannot reach still fires after a while');
});

test('hits in a row raise the combo multiplier, a miss ends it', () => {
  const game = playing(0, Array(COMBO.step * 2).fill('drone'));
  game.update(STEP);
  for (const enemy of [...game.enemies]) {
    game.shots.push({x:enemy.x, y:enemy.y + 2, vx:0, volley:{left:1, hit:false, blocked:false}});
    game.update(STEP);
  }
  assert.equal(game.combo, COMBO.step * 2);
  assert.equal(game.multiplier(), 3);
  assert.equal(game.score, 10 * (4 * 1 + 5 * 2 + 1 * 3), 'points are multiplied from the hit that raises the multiplier');
  game.update(STEP, {fire:true});
  run(game, 2);
  assert.equal(game.combo, 0, 'a shot that hits nothing ends the combo');
  assert.equal(game.multiplier(), 1);
});

test('a splitter breaks into two shards that rush down and leave', () => {
  const game = playing(0, ['splitter']);
  game.update(STEP);
  const splitter = game.enemies[0];
  game.shots = [{x:splitter.x, y:splitter.y + 2, vx:0, volley:{left:1, hit:false, blocked:false}}];
  game.update(STEP);
  assert.equal(game.enemies.length, 2);
  assert.ok(game.enemies.every(e => e.kind === 'shard' && e.state === 'dive'));
  game.ship.invulnerable = 99;
  run(game, 5);
  assert.equal(game.enemies.length, 0, 'shards fly off at the bottom and do not come back');
  assert.equal(new Game({rng:seeded(), from:{wave:2, score:0, lives:3, nextExtra:1500}}).enemies.filter(e => e.kind === 'splitter').length, 8,
    'from wave 2 the middle wing row are splitters');
});

test('power-ups fall, are caught by flying below them and work', () => {
  const game = playing();
  game.drops = [{x:game.ship.x, y:PLAYER_Y - 30, kind:'triple'}];
  run(game, 1);
  assert.equal(game.drops.length, 0);
  assert.ok(game.power.triple > 0);
  game.update(STEP, {fire:true});
  assert.equal(game.shots.length, 3, 'three shots fan out');
  run(game, POWER.triple);
  assert.equal(game.power.triple, 0, 'it runs out');

  game.drops = [{x:game.ship.x, y:PLAYER_Y - 2, kind:'shield'}];
  game.update(STEP);
  assert.equal(game.ship.shield, true);
  game.ship.invulnerable = 0;
  game.bullets = [{x:game.ship.x, y:PLAYER_Y, vx:0, vy:0}];
  game.update(STEP);
  assert.equal(game.lives, 3, 'the shield takes the hit');
  assert.equal(game.ship.shield, false);

  game.energy = 2;
  game.drops = [{x:game.ship.x, y:PLAYER_Y - 2, kind:'battery'}];
  game.update(STEP);
  assert.equal(game.energy, ENERGY.max, 'the battery fills the energy');

  game.drops = [{x:game.ship.x, y:PLAYER_Y - 2, kind:'slow'}];
  game.update(STEP);
  const pace = game.pace();
  assert.ok(game.power.slow > 0);
  game.power.slow = 0;
  assert.ok(game.pace() > pace, 'enemies are slower while it lasts');

  game.drops = [{x:20, y:PLAYER_Y - 30, kind:'slow'}];
  game.ship.x = 200;
  run(game, 3);
  assert.equal(game.drops.length, 0, 'a missed power-up falls out of the field');
  assert.equal(game.power.slow, 0);
});

test('every sixth wave brings the mothership: its cores must be shot out, its hull swallows shots', () => {
  const game = new Game({rng:seeded(5), from:{wave:6, score:0, lives:3, nextExtra:100000}});
  assert.equal(game.bossWave, true);
  assert.equal(game.bonus, false);
  assert.ok(game.boss);
  game.enemies = [];
  run(game, 7, g => { g.ship.invulnerable = 1; return {}; });
  const boss = game.boss;
  assert.equal(boss.state, 'fight');
  game.shots = [{x:boss.x + 10, y:boss.y - 6, vx:0, volley:{left:1, hit:false, blocked:false}}];
  game.update(STEP);
  assert.equal(game.shots.length, 0, 'a hull hit is swallowed');
  assert.ok(boss.cores.every(c => c.hp === c.max), 'without damage');
  for (let i = 0; i < 200 && boss.state !== 'down'; i++) {
    const core = boss.cores.find(c => c.hp > 0);
    game.shots = [{x:boss.x + core.dx, y:boss.y + BOSS.coreY + 1, vx:0, volley:{left:1, hit:false, blocked:false}}];
    game.ship.invulnerable = 1;
    game.update(STEP);
  }
  assert.equal(boss.state, 'down');
  assert.ok(game.score >= BOSS.corePoints * 3 + BOSS.points);
  assert.ok(game.stats.enemyShots > 0, 'the mothership fires salvos');
  run(game, BOSS.down + .1);
  assert.equal(game.phase, 'cleared');
  assert.equal(new Game({from:{wave:12, score:0, lives:3, nextExtra:1500}}).bonus, false, 'the mothership wins over a bonus wave');
});

test('one shot takes a drone, a leader needs two and changes colour after the first', () => {
  const drone = playing(0, ['drone']);
  run(drone, 1.5, g => ({targetX:g.enemies[0]?.x ?? W / 2, fire:g.enemies[0]?.x}));
  assert.equal(drone.enemies.length, 0);
  assert.equal(drone.score, 10);

  const leader = playing(0, ['leader']);
  const boss = leader.enemies[0];
  leader.update(STEP); // settles into its formation place
  leader.shots = [{x:boss.x, y:boss.y + 2, vx:0, volley:{left:1, hit:false, blocked:false}}];
  leader.update(STEP);
  assert.equal(boss.hp, 1);
  assert.equal(boss.hit, true);
  assert.equal(leader.enemies.length, 1, 'still flying after one hit');
  run(leader, 1.5, g => ({targetX:g.enemies[0]?.x ?? W / 2, fire:g.enemies[0]?.x}));
  assert.equal(leader.enemies.length, 0);
});

test('losing a ship costs a life, then the new ship cannot be hit for a while', () => {
  const game = playing(0, ['drone']);
  game.enemies[0].state = 'wait';
  game.bullets = [{x:game.ship.x, y:PLAYER_Y, vx:0, vy:0}];
  game.update(STEP);
  assert.equal(game.lives, 2);
  assert.equal(game.ship.state, 'dead');
  run(game, TIME.respawn + .1);
  assert.equal(game.ship.state, 'alive');
  assert.ok(game.ship.invulnerable > 0);
  game.bullets = [{x:game.ship.x, y:PLAYER_Y, vx:0, vy:0}];
  game.update(STEP);
  assert.equal(game.lives, 2, 'not hit while invulnerable');
  assert.equal(game.ship.state, 'alive');
});

test('a wave is cleared when every enemy is gone, then the next one starts', () => {
  const game = playing();
  game.update(STEP);
  assert.equal(game.phase, 'cleared');
  run(game, TIME.cleared + STEP);
  assert.equal(game.wave, 2);
  assert.equal(game.phase, 'ready');
  assert.equal(game.enemies.length, FORMATION_SIZE);
});

test('every fourth wave is a bonus wave that only flies past and counts the hits', () => {
  const game = new Game({rng:seeded(4), from:{wave:4, score:0, lives:3, nextExtra:1500}});
  assert.equal(game.bonus, true);
  for (let i = 0; i < 60 * 60 && game.phase !== 'cleared'; i++) game.update(STEP, {targetX:W / 2, fire:true});
  assert.equal(game.phase, 'cleared', 'the wave ends by itself');
  assert.equal(game.stats.enemyShots, 0, 'bonus enemies never shoot');
  assert.equal(game.lastBonus.total, 24);
  assert.equal(game.lastBonus.hits, game.stats.hits);
});

test('the slowest speed level fires far fewer enemy bullets', () => {
  const shots = level => {
    const game = new Game({level, rng:seeded(11)});
    run(game, 90, g => { g.ship.invulnerable = 1; return {targetX:W / 2 + Math.sin(g.time) * 60}; });
    return game.stats.enemyShots;
  };
  const slow = shots(0), fast = shots(2);
  assert.ok(slow < fast, `level 1: ${slow}, level 3: ${fast}`);
});

test('save and restore resume at the start of the current wave', () => {
  const game = playing();
  game.score = 120;
  run(game, TIME.cleared + .1);
  assert.equal(game.wave, 2);
  const restored = Game.restore(game.serialize(), {rng:seeded(2)});
  assert.equal(restored.wave, 2);
  assert.equal(restored.score, 120);
  assert.equal(restored.lives, 3);
  assert.equal(restored.phase, 'ready');
  assert.equal(Game.restore('not json').wave, 1);
  assert.equal(Game.restore(null).wave, 1);
  assert.equal(Game.restore('{"version":1,"wave":3,"score":5,"lives":99,"nextExtra":1500}').wave, 1, 'invalid save ignored');
  game.lives = 1;
  game.loseShip();
  assert.equal(game.phase, 'over');
  assert.equal(game.serialize(), null, 'a finished game is not saved');
});
