import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Game, FORMATION_SIZE, PLAYER_Y, SHIP, TIME, W } from '../../../stars/app/js/game.js';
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

test('firing is automatic and keeps to the shot limit', () => {
  const game = playing();
  let most = 0;
  for (let i = 0; i < 180; i++) { game.update(STEP); most = Math.max(most, game.shots.length); }
  assert.equal(most, 2, 'two shots at most for one ship');
  assert.ok(game.stats.shots >= 5, 'keeps firing without any input');
  game.ship.twin = true;
  most = 0;
  for (let i = 0; i < 180; i++) { game.update(STEP); most = Math.max(most, game.shots.length); }
  assert.equal(most, 4, 'twin ship fires two at a time');
});

test('one shot takes a drone, a leader needs two and changes colour after the first', () => {
  const drone = playing(0, ['drone']);
  run(drone, 1.5, g => ({targetX:g.enemies[0]?.x ?? W / 2}));
  assert.equal(drone.enemies.length, 0);
  assert.equal(drone.score, 10);

  const leader = playing(0, ['leader']);
  const boss = leader.enemies[0];
  leader.update(STEP); // settles into its formation place
  leader.shots = [{x:boss.x, y:boss.y + 2}];
  leader.update(STEP);
  assert.equal(boss.hp, 1);
  assert.equal(boss.hit, true);
  assert.equal(leader.enemies.length, 1, 'still flying after one hit');
  run(leader, 1.5, g => ({targetX:g.enemies[0]?.x ?? W / 2}));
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

test('a leader can capture the ship, and shooting it frees the ship as a twin', () => {
  const game = playing(0, ['leader']);
  const boss = game.enemies[0];
  Object.assign(boss, {state:'beam', beam:1, capture:true, x:game.ship.x, y:160});
  game.update(STEP);
  assert.equal(game.ship.state, 'captured');
  run(game, 4);
  assert.equal(boss.captive, true, 'the leader holds the captured ship');
  assert.equal(game.lives, 2, 'the captured ship counts as lost');
  for (let i = 0; i < 60 * 25 && !game.ship.twin; i++) game.update(STEP, {targetX:game.enemies[0]?.x ?? W / 2});
  assert.ok(!game.enemies.includes(boss), 'leader shot down');
  assert.equal(game.ship.twin, true, 'freed ship joined as a twin');
  assert.equal(game.shipXs().length, 2);

  game.phase = 'play';
  game.ship.invulnerable = 0;
  game.bullets = [{x:game.shipXs()[0], y:PLAYER_Y, vx:0, vy:0}];
  game.update(STEP);
  assert.equal(game.ship.twin, false, 'a hit on the twin loses only one ship');
  assert.equal(game.lives, 2);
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
  for (let i = 0; i < 60 * 60 && game.phase !== 'cleared'; i++) game.update(STEP, {targetX:W / 2});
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
