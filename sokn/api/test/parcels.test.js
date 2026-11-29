import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Game, BELT, COMBO, POINTS, SHIFTS, SHIFT_SIZE, TIME, TUNING, binRects, labelText } from '../../../parcels/app/js/game.js';
import { buildServer } from '../src/server.js';
import { openDb } from '../src/db.js';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const appDir = path.join(root, 'parcels', 'app');
const bank = JSON.parse(fs.readFileSync(path.join(root, 'shell', 'app', 'skills', 'items.json'), 'utf8'));
const seeded = (seed = 1) => () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
const STEP = 1 / 60;
const run = (game, seconds, input = () => ({})) => {
  for (let i = 0; i < Math.round(seconds / STEP); i++) game.update(STEP, input(game));
};
const make = (options = {}) => new Game({bank, rng:seeded(options.seed ?? 3), ...options});
// Steps until a parcel is on the belt and can be sorted.
function untilParcel(game) {
  for (let i = 0; i < 60 * 20 && !game.front(); i++) game.update(STEP);
  assert.ok(game.front(), 'a parcel arrived');
  return game.front();
}
// Plays a whole shift, sorting every parcel right (or with `pick` choosing the chute).
function playShift(game, pick = p => p.bin) {
  const shift = game.shift;
  for (let i = 0; i < 60 * 300 && game.shift === shift && game.phase !== 'over'; i++) {
    const front = game.phase === 'play' && game.lock === 0 ? game.front() : null;
    game.update(STEP, {tap:front ? pick(front) : null});
  }
}

test('offline cache lists every file the game needs, and each one is served', async t => {
  const source = fs.readFileSync(path.join(appDir, 'sw.js'), 'utf8');
  const core = new Function(`return ${source.match(/const CORE = (\[[\s\S]*?\]);/)[1]}`)();
  const appFiles = fs.readdirSync(appDir, {recursive:true})
    .map(file => file.replaceAll('\\', '/'))
    .filter(file => fs.statSync(path.join(appDir, file)).isFile() && file !== 'sw.js')
    .map(file => file === 'index.html' ? '/parcels/' : `/parcels/${file}`);
  assert.deepEqual(appFiles.filter(file => !core.includes(file)), [], 'files missing from the offline list in parcels/app/sw.js');
  const screen = fs.readFileSync(path.join(appDir, 'js', 'parcels.js'), 'utf8');
  for (const url of screen.match(/\/holg\/skills\/[^`'")]+/g)) {
    const urls = url.includes('${script}') ? ['va', 'sas', 'grund'].map(s => url.replace('${script}', s)) : [url];
    for (const u of urls) assert.ok(core.includes(u), `${u} is used by the screen but not cached`);
  }
  const app = await buildServer({db:openDb(':memory:'), logger:false});
  t.after(() => app.close());
  for (const url of [...core, '/parcels/sw.js']) assert.equal((await app.inject(url)).statusCode, 200, url);
  assert.match((await app.inject('/parcels/')).body, /<title>Paketzentrale – HOLG<\/title>/);
  assert.match((await app.inject('/holg/play/')).body, /href="\/parcels\/"/);
});

test('chutes fit the field and do not overlap; every chute can be tapped', () => {
  for (const n of [2, 3, 4]) {
    const rects = binRects(n);
    assert.equal(rects.length, n);
    for (const r of rects) assert.ok(r.x >= 0 && r.y > BELT.top + BELT.height && r.x + r.w <= 240 && r.y + r.h <= 360);
    for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) {
      const a = rects[i], b = rects[j];
      assert.ok(a.x + a.w <= b.x || b.x + b.w <= a.x || a.y + a.h <= b.y || b.y + b.h <= a.y, 'no overlap');
    }
  }
  const game = make();
  game.rects.forEach((r, i) => assert.equal(game.binAt(r.cx, r.y + r.h / 2), i));
  assert.equal(game.binAt(120, 40), null, 'the belt is not a chute');
});

test('labels are in capitals or as usually written', () => {
  assert.equal(labelText('SCHLÜSSEL', 'upper'), 'SCHLÜSSEL');
  assert.equal(labelText('SCHLÜSSEL', 'normal'), 'Schlüssel');
});

test('a shift has ten parcels, every chute gets some, and never three in a row go to the same chute', () => {
  for (let seed = 1; seed < 40; seed++) {
    const game = make({seed, from:{shift:3, score:0}});
    assert.equal(game.plan.length, SHIFT_SIZE);
    assert.equal(new Set(game.plan.map(p => p.bin)).size, game.bins.length);
    assert.ok(!game.plan.some((p, i) => i >= 2 && p.bin === game.plan[i - 1].bin && p.bin === game.plan[i - 2].bin));
    assert.equal(new Set(game.bins).size, game.bins.length, 'no picture twice');
  }
});

test('the day grows: more chutes, usual spelling, look-alike words, handwriting', () => {
  const first = make();
  assert.equal(first.bins.length, 2);
  assert.ok(first.plan.every(p => p.style === 'upper'));
  for (let seed = 1; seed < 20; seed++) {
    const similar = make({seed, from:{shift:3, score:0}});
    const letters = similar.bins.map(id => similar.word(id)[0]);
    assert.ok(letters.filter(l => l === letters[0]).length >= 2 || new Set(letters).size < letters.length,
      `from shift 4 at least two chutes share a first letter (${similar.bins})`);
  }
  const last = make({seed:5, from:{shift:4, score:0}});
  assert.ok(last.plan.some(p => p.style === 'script' && p.script), 'handwriting in the last shift');
  assert.equal(SHIFTS.length, 5);
});

test('sorting right gives points, more for a quick sort, and the parcel lands in its chute', () => {
  const game = make();
  const parcel = untilParcel(game);
  game.update(STEP, {tap:parcel.bin});
  assert.equal(parcel.state, 'fly');
  run(game, TIME.fly + .1);
  assert.ok(game.score >= POINTS.base + POINTS.quick - 1, 'quick sort earns nearly the full bonus');
  assert.equal(game.binCounts[parcel.bin], 1);
  assert.deepEqual(game.results, ['right']);
  const slow = make();
  const late = untilParcel(slow);
  run(slow, 8, () => ({}));
  slow.update(STEP, {tap:late.bin});
  run(slow, TIME.fly + .1);
  assert.ok(slow.score < game.score, 'a late sort earns less');
});

test('a wrong chute shows the right one: the parcel goes there by itself, no points, combo ends', () => {
  const game = make();
  const parcel = untilParcel(game);
  game.combo = 7;
  game.update(STEP, {tap:1 - parcel.bin});
  run(game, TIME.fly + .05);
  const events = game.drainEvents();
  assert.ok(events.some(e => e.type === 'wrong' && e.right === parcel.bin));
  assert.ok(events.some(e => e.type === 'comboLost'));
  run(game, TIME.wrong + TIME.fly + .1);
  assert.ok(game.drainEvents().some(e => e.type === 'shown' && e.bin === parcel.bin));
  assert.equal(game.score, 0);
  assert.equal(game.combo, 0);
  assert.equal(game.binCounts[parcel.bin], 1, 'it ends up in the right chute');
  assert.equal(game.missed[parcel.id], 1, 'the word is remembered');
});

test('a parcel that reaches the end of the belt goes to its chute by itself', () => {
  const game = make();
  const parcel = untilParcel(game);
  run(game, 14);
  assert.ok(game.results.includes('missed'));
  assert.equal(game.binCounts[parcel.bin], 1);
  assert.equal(game.missed[parcel.id], 1);
});

test('a trembling double tap counts once', () => {
  const game = make({from:{shift:3, score:0}});
  untilParcel(game);
  game.update(STEP, {tap:0});
  game.update(STEP, {tap:0});
  assert.equal(game.results.length, 1);
});

test('right sorts in a row raise the multiplier', () => {
  const game = make({from:{shift:1, score:0}});
  playShift(game);
  assert.equal(game.lastShift?.right ?? game.stats.right, SHIFT_SIZE);
  assert.equal(game.combo, SHIFT_SIZE);
  assert.equal(game.multiplier(), 1 + Math.floor(SHIFT_SIZE / COMBO.step));
});

test('a shift ends with stars, and a perfect shift gives a bonus; after five shifts the day is over', () => {
  const game = make();
  playShift(game);
  assert.equal(game.shift, 1, 'the next shift started');
  const perfect = make();
  for (let i = 0; i < 60 * 300 && perfect.phase !== 'cleared'; i++) {
    const front = perfect.phase === 'play' && perfect.lock === 0 ? perfect.front() : null;
    perfect.update(STEP, {tap:front ? front.bin : null});
  }
  assert.deepEqual({...perfect.lastShift}, {right:10, total:10, stars:3, perfect:true});

  const poor = make();
  for (let i = 0; i < 60 * 300 && poor.phase !== 'cleared'; i++) {
    const front = poor.phase === 'play' && poor.lock === 0 ? poor.front() : null;
    poor.update(STEP, {tap:front ? (front.n % 3 ? 1 - front.bin : front.bin) : null});
  }
  assert.ok(poor.lastShift.stars < 3 && poor.lastShift.right < 10);

  const day = make();
  for (let s = 0; s < SHIFTS.length; s++) playShift(day);
  assert.equal(day.phase, 'over');
  assert.ok(day.drainEvents().some(e => e.type === 'gameOver'));
  assert.equal(day.serialize(), null, 'a finished day is not saved');
});

test('words sorted wrongly come back: in the next shift\'s chutes and more often', () => {
  let found = 0;
  for (let seed = 1; seed < 15; seed++) {
    const game = make({seed, from:{shift:1, score:0, missed:{dog:3}}});
    if (game.bins.includes('dog')) found++;
    const dogs = game.plan.filter(p => game.bins[p.bin] === 'dog').length;
    assert.ok(dogs >= Math.floor(SHIFT_SIZE / game.bins.length));
  }
  assert.equal(found, 14, 'a missed word is always among the chutes');
  const game = make({from:{shift:0, score:0, missed:{[make().bins[0]]:1}}});
  const id = Object.keys(game.missed)[0];
  for (let i = 0; i < 60 * 300 && game.missed[id]; i++) {
    const front = game.phase === 'play' && game.lock === 0 ? game.front() : null;
    game.update(STEP, {tap:front ? front.bin : null});
  }
  assert.equal(game.missed[id], undefined, 'sorting it right lets it go');
});

test('express parcels are faster and worth more, and only start on an empty belt', () => {
  const game = make({from:{shift:3, score:0}});
  game.plan.forEach((p, i) => { p.express = i < 2; });
  const express = untilParcel(game);
  assert.equal(express.express, true);
  assert.ok(express.speed > (BELT.endX - BELT.startX) / game.travelTime(false));
  run(game, game.travelTime(false) * .6);
  assert.equal(game.onBelt().length, 1, 'no second parcel behind an express one');
  game.update(STEP, {tap:express.bin});
  run(game, TIME.fly + .1);
  assert.ok(game.score >= POINTS.express, 'express is worth more');
  const second = untilParcel(game);
  assert.equal(second.express, true, 'the next one may be express again, because the belt was empty');
  run(game, .2);
  game.plan[game.spawned].express = true;
  run(game, game.travelTime(false) * .6);
  const behind = game.onBelt().find(p => p !== second);
  if (behind) assert.equal(behind.express, false, 'an express parcel behind another becomes a normal one');
});

test('level 1 keeps the chutes for the shift; from level 2 every parcel brings new pictures', () => {
  assert.deepEqual(TUNING.map(t => t.changing), [false, true, true]);
  const fixed = make();
  const shown = new Set();
  for (let i = 0; i < 60 * 300 && fixed.phase !== 'cleared'; i++) {
    const front = fixed.phase === 'play' && fixed.lock === 0 ? fixed.front() : null;
    fixed.update(STEP, {tap:front ? front.bin : null});
    shown.add(fixed.bins.join());
  }
  assert.equal(shown.size, 1, 'the same chutes all shift long');

  for (const seed of [1, 2, 3]) {
    const game = make({level:1, seed, from:{shift:3, score:0}});
    const sets = [], places = [];
    for (let i = 0; i < 60 * 300 && game.phase !== 'cleared'; i++) {
      const front = game.phase === 'play' && game.lock === 0 ? game.front() : null;
      if (front && !sets.length || front && sets.at(-1).parcel !== front) {
        assert.equal(game.bins[front.bin], front.id, 'the right picture is among the chutes');
        assert.equal(new Set(game.bins).size, game.bins.length, 'no picture twice');
        const letters = game.bins.map(id => game.word(id)[0]);
        const partners = [...game.pictures.keys()].filter(id => id !== front.id && game.word(id)[0] === game.word(front.id)[0]);
        if (partners.length) assert.ok(letters.filter(l => l === game.word(front.id)[0]).length >= 2, 'from shift 4 a look-alike word');
        sets.push({parcel:front, bins:game.bins.join()});
        places.push(front.bin);
      }
      game.update(STEP, {tap:front ? front.bin : null});
    }
    assert.equal(sets.length, SHIFT_SIZE);
    assert.ok(new Set(sets.map(x => x.bins)).size >= 8, 'the pictures change from parcel to parcel');
    assert.ok(!places.some((b, i) => i >= 2 && b === places[i - 1] && b === places[i - 2]), 'not three times in the same place');
    const words = sets.map(x => x.parcel.id);
    assert.ok(!words.some((w, i) => i >= 1 && w === words[i - 1]), 'never the same word twice in a row');
  }
});

test('with changing chutes the pictures never change while a parcel is still in the air', () => {
  const game = make({level:2, seed:4, from:{shift:2, score:0}});
  let flying = null;
  for (let i = 0; i < 60 * 300 && game.phase !== 'cleared'; i++) {
    const front = game.phase === 'play' && game.lock === 0 ? game.front() : null;
    game.update(STEP, {tap:front ? (front.n % 2 ? 1 - front.bin + (front.bin > 1 ? 2 : 0) : front.bin) : null});
    const inAir = game.parcels.find(p => p.state !== 'belt');
    if (inAir) {
      if (flying?.parcel === inAir) assert.equal(game.bins.join(), flying.bins, 'same chutes until it has landed');
      flying = {parcel:inAir, bins:game.bins.join()};
      assert.equal(game.bins[inAir.bin], inAir.id);
    }
    assert.ok(game.onBelt().length <= 1, 'one parcel at a time');
  }
  assert.equal(game.phase, 'cleared');
});

test('with changing chutes a missed word comes back more often', () => {
  const count = missed => {
    const game = make({level:1, seed:7, from:{shift:0, score:0, missed}});
    let dogs = 0;
    for (let k = 0; k < 400; k++) if (game.pickSet().id === 'dog') dogs++;
    return dogs;
  };
  assert.ok(count({dog:3}) > count({}) * 2);
});

test('switching the level mid-shift switches between fixed and changing chutes at the next parcel', () => {
  const game = make();
  untilParcel(game);
  game.level = 1;
  const first = game.front();
  game.update(STEP, {tap:first.bin});
  for (let i = 0; i < 60 * 10 && (!game.front() || game.front() === first); i++) game.update(STEP);
  assert.notEqual(game.bins, game.shiftBins, 'changing chutes now');
  game.level = 0;
  const second = game.front();
  game.update(STEP, {tap:second.bin});
  for (let i = 0; i < 60 * 10 && (!game.front() || game.front() === second); i++) game.update(STEP);
  assert.equal(game.bins, game.shiftBins, 'back to the chutes of the shift');
  assert.equal(game.bins[game.front().bin], game.front().id);
});

test('save and restore resume at the start of the current shift', () => {
  const game = make();
  playShift(game);
  game.missed = {dog:2};
  game.snapshot.missed = {dog:2};
  const restored = Game.restore(game.serialize(), {bank, rng:seeded(2)});
  assert.equal(restored.shift, 1);
  assert.equal(restored.score, game.snapshot.score);
  assert.deepEqual(restored.missed, {dog:2});
  assert.equal(restored.phase, 'ready');
  assert.equal(Game.restore('not json', {bank}).shift, 0);
  assert.equal(Game.restore(null, {bank}).shift, 0);
  assert.equal(Game.restore('{"version":1,"shift":9,"score":5,"missed":{}}', {bank}).shift, 0, 'invalid save ignored');
  assert.equal(Game.restore('{"version":1,"shift":1,"score":5,"missed":{"unicorn":1}}', {bank}).shift, 0, 'unknown word ignored');
});
