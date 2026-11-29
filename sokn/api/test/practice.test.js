import test from 'node:test';
import assert from 'node:assert/strict';
import { UPPER, LOWER, STAR_LIMITS, MAX_LOG, distanceMap, scoreTrace, stars, summarize, appendLog }
  from '../../../shell/app/practice/trace/tracing.js';
import { buildServer } from '../src/server.js';
import { openDb } from '../src/db.js';

// A 40 x 40 grid with a letter "L": a vertical and a horizontal bar, two cells wide.
const W = 40, H = 40;
const grid = fill => { const mask = new Uint8Array(W * H); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (fill(x, y)) mask[y * W + x] = 1; return mask; };
const letter = grid((x, y) => (x >= 10 && x <= 11 && y >= 5 && y <= 34) || (y >= 33 && y <= 34 && x >= 10 && x <= 30));
const line = (points, offset = 0) => grid((x, y) => points.some(([x0, y0, x1, y1]) =>
  x >= Math.min(x0, x1) + offset && x <= Math.max(x0, x1) + offset && y >= Math.min(y0, y1) && y <= Math.max(y0, y1)));
const L = [[10, 5, 10, 34], [10, 34, 30, 34]];
const score = ink => scoreTrace({letter, ink, width:W, height:H, tolerance:3});

test('each alphabet has every German letter once', () => {
  assert.equal(new Set(UPPER).size, 29);
  assert.equal(new Set(LOWER).size, 30);
  assert.ok(UPPER.includes('Ä') && LOWER.includes('ß'));
});

test('distances on the grid are close to straight-line distances', () => {
  const dot = grid((x, y) => x === 20 && y === 20);
  const d = distanceMap(dot, W, H);
  assert.equal(d[20 * W + 20], 0);
  assert.equal(d[20 * W + 25], 5);
  assert.ok(Math.abs(d[24 * W + 23] - 5) < 0.6);
  assert.equal(distanceMap(new Uint8Array(W * H), W, H)[0], Infinity);
});

test('a careful trace gets three stars, a partial or sloppy one fewer', () => {
  const careful = score(line(L));
  assert.equal(careful.coverage, 1);
  assert.equal(careful.accuracy, 1);
  assert.equal(careful.stars, 3);
  // Slightly off but within reach of the letter still counts.
  assert.equal(score(line(L, 2)).stars, 3);
  // Only the vertical bar: about half the letter.
  const half = score(line([L[0]]));
  assert.ok(half.coverage < 0.7 && half.accuracy === 1 && half.stars < 3, JSON.stringify(half));
  // Scribbling over the whole board covers the letter but is not accurate.
  const scribble = score(grid(() => true));
  assert.equal(scribble.coverage, 1);
  assert.ok(scribble.accuracy < 0.3 && scribble.stars === 0, JSON.stringify(scribble));
  // Drawing beside the letter misses it.
  assert.equal(score(line(L, 12)).stars, 0);
  assert.deepEqual(score(new Uint8Array(W * H)), {coverage:0, accuracy:0, score:0, stars:0});
});

test('stars follow the score limits', () => {
  assert.equal(stars(0), 0);
  STAR_LIMITS.forEach((limit, i) => { assert.equal(stars(limit - 1), i); assert.equal(stars(limit), i + 1); });
  assert.equal(stars(100), 3);
});

test('the report sums up each letter per script and case, in alphabet order', () => {
  const entry = (letter, score, at, more = {}) => ({letter, script:'print', case:'upper', score, coverage:score / 100, accuracy:1, ms:3000, strokes:2, at, ...more});
  const log = [
    entry('B', 50, '2026-11-29T10:00:00Z'), entry('A', 40, '2026-11-29T10:01:00Z'), entry('A', 90, '2026-11-29T10:02:00Z'),
    entry('A', 70, '2026-11-29T10:03:00Z'), entry('a', 60, '2026-11-29T10:04:00Z', {case:'lower'}),
    entry('A', 80, '2026-11-29T10:05:00Z', {script:'cursive'})
  ];
  const rows = summarize(log);
  assert.deepEqual(rows.map(row => `${row.script} ${row.case} ${row.letter}`), ['print upper A', 'print upper B', 'print lower a', 'cursive upper A']);
  assert.deepEqual(rows[0], {letter:'A', script:'print', case:'upper', attempts:3, best:90, average:67, latest:70,
    lastAt:'2026-11-29T10:03:00Z', coverage:67, accuracy:100});
});

test('the log on the device stays bounded', () => {
  let log = [];
  for (let i = 0; i < MAX_LOG + 5; i++) log = appendLog(log, {i});
  assert.equal(log.length, MAX_LOG);
  assert.equal(log[0].i, 5);
});

test('Üben is linked from the start page and lists letter tracing', async t => {
  const app = await buildServer({db:openDb(':memory:'), logger:false});
  t.after(() => app.close());
  assert.match((await app.inject('/holg/')).body, /href="\/holg\/practice\/"/);
  const practice = await app.inject('/holg/practice/');
  assert.equal(practice.statusCode, 200);
  assert.match(practice.body, /data-page-section="practice"/);
  assert.match(practice.body, /href="\/holg\/practice\/trace\/"/);
  const trace = await app.inject('/holg/practice/trace/');
  assert.equal(trace.statusCode, 200);
  assert.match(trace.body, /data-page-section="practice"/);
  assert.equal((await app.inject('/holg/skills/fonts/playwrite-de-va.woff2')).statusCode, 200);
});
