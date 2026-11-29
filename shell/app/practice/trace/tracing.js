// Buchstaben nachspuren: the letters, how a traced letter is scored, and the per-letter report.
// Pure functions on plain arrays, so the scoring can be tested without a browser.

export const UPPER = [...'ABCDEFGHIJKLMNOPQRSTUVWXYZÄÖÜ'];
export const LOWER = [...'abcdefghijklmnopqrstuvwxyzäöüß'];
export const SCRIPTS = ['print', 'cursive'];
export const CASES = ['upper', 'lower'];
export const lettersFor = letterCase => letterCase === 'lower' ? LOWER : UPPER;

// Score bands for stars. A careful trace of the whole letter reaches 3 stars; scribbling over the
// letter fails accuracy, a single short line fails coverage.
export const STAR_LIMITS = [35, 60, 80];
export const stars = score => STAR_LIMITS.filter(limit => score >= limit).length;

// Distance (in grid cells) from every cell to the nearest set cell, using a 3-4 chamfer
// approximation of Euclidean distance. Unset everywhere gives Infinity.
export function distanceMap(mask, width, height) {
  const d = new Float64Array(width * height).fill(Infinity);
  for (let i = 0; i < mask.length; i++) if (mask[i]) d[i] = 0;
  const relax = (i, j, cost) => { if (d[j] + cost < d[i]) d[i] = d[j] + cost; };
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    const i = y * width + x;
    if (x > 0) relax(i, i - 1, 3);
    if (y > 0) {
      relax(i, i - width, 3);
      if (x > 0) relax(i, i - width - 1, 4);
      if (x < width - 1) relax(i, i - width + 1, 4);
    }
  }
  for (let y = height - 1; y >= 0; y--) for (let x = width - 1; x >= 0; x--) {
    const i = y * width + x;
    if (x < width - 1) relax(i, i + 1, 3);
    if (y < height - 1) {
      relax(i, i + width, 3);
      if (x < width - 1) relax(i, i + width + 1, 4);
      if (x > 0) relax(i, i + width - 1, 4);
    }
  }
  for (let i = 0; i < d.length; i++) d[i] /= 3;
  return d;
}

// letter: cells of the letter itself; ink: cells the finger passed through (the centre of the line).
// tolerance: how far (in cells) the finger may be from the letter and still count.
// coverage: share of the letter that was traced. accuracy: share of the drawing that stays on the letter.
export function scoreTrace({letter, ink, width, height, tolerance}) {
  const letterCells = letter.reduce((sum, cell) => sum + (cell ? 1 : 0), 0);
  const inkCells = ink.reduce((sum, cell) => sum + (cell ? 1 : 0), 0);
  if (!letterCells || !inkCells) return {coverage:0, accuracy:0, score:0, stars:0};
  const fromInk = distanceMap(ink, width, height);
  const fromLetter = distanceMap(letter, width, height);
  let covered = 0, onLetter = 0;
  for (let i = 0; i < letter.length; i++) {
    if (letter[i] && fromInk[i] <= tolerance) covered++;
    if (ink[i] && fromLetter[i] <= tolerance) onLetter++;
  }
  const coverage = covered / letterCells;
  const accuracy = onLetter / inkCells;
  // Both must be good, so they are multiplied: 90 % of the letter at 90 % accuracy gives 81 points.
  const score = Math.round(100 * coverage * accuracy);
  return {coverage:round2(coverage), accuracy:round2(accuracy), score, stars:stars(score)};
}
const round2 = value => Math.round(value * 100) / 100;

// One entry per finished letter: {letter, script, case, score, coverage, accuracy, ms, strokes, at}.
// Summary per script, case and letter: attempts, best, average and latest score, and when last practised.
export function summarize(log) {
  const groups = new Map();
  for (const entry of log) {
    const key = `${entry.script}|${entry.case}|${entry.letter}`;
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(entry);
  }
  return [...groups.values()].map(entries => {
    const sorted = [...entries].sort((a, b) => a.at.localeCompare(b.at));
    const scores = sorted.map(entry => entry.score);
    const latest = sorted.at(-1);
    const mean = values => Math.round(values.reduce((a, b) => a + b, 0) / values.length);
    return {
      letter:latest.letter, script:latest.script, case:latest.case, attempts:scores.length,
      best:Math.max(...scores), average:mean(scores), latest:latest.score, lastAt:latest.at,
      coverage:mean(sorted.map(entry => entry.coverage * 100)), accuracy:mean(sorted.map(entry => entry.accuracy * 100))
    };
  }).sort((a, b) => SCRIPTS.indexOf(a.script) - SCRIPTS.indexOf(b.script) || CASES.indexOf(a.case) - CASES.indexOf(b.case)
    || lettersFor(a.case).indexOf(a.letter) - lettersFor(b.case).indexOf(b.letter));
}

// Keeps the log bounded on the device; the oldest entries go first.
export const MAX_LOG = 3000;
export const appendLog = (log, entry) => [...log, entry].slice(-MAX_LOG);
