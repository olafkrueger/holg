import { tapGuard } from '/holg/speech.js';
import { lettersFor, scoreTrace, summarize, appendLog, stars as starsFor } from '/holg/practice/trace/tracing.js';

// Nothing on this page is spoken and nothing needs to be read to practise: a letter, a finger, stars.
// The report is for the people helping and may use text.
const text = {
  de: {
    script:'Schrift', print:'Druckschrift', cursive:'Schreibschrift', caseLabel:'Groß oder klein', upper:'Groß', lower:'Klein',
    groupTitle:(script, letterCase) => `${script} · ${letterCase === 'upper' ? 'Großbuchstaben' : 'Kleinbuchstaben'}`,
    start:'Los geht’s', letters:'Buchstaben', all:'Alle Buchstaben', clear:'Nochmal', check:'Fertig', next:'Weiter',
    board:letter => `Buchstabe ${letter} zum Nachspuren`, letterButton:(letter, count) => `${letter}, ${count} von 3 Sternen`,
    result:count => `${count} von 3 Sternen`, report:'Ergebnisse', back:'Zurück',
    reportIntro:'Punkte von 0 bis 100 je Versuch. „Vollständig“ heißt, wie viel vom Buchstaben nachgespurt wurde, „Genau“, wie viel der Linie auf dem Buchstaben blieb. Die Reihenfolge der Striche wird nicht bewertet. Die Ergebnisse liegen nur auf diesem Gerät.',
    empty:'Noch keine Buchstaben nachgespurt.',
    columns:['Buchstabe', 'Versuche', 'Bester', 'Schnitt', 'Zuletzt', 'Vollständig', 'Genau', 'Sterne', 'Zuletzt am'],
    date:iso => new Date(iso).toLocaleDateString('de-DE', {day:'numeric', month:'numeric', year:'numeric'})
  },
  en: {
    script:'Script', print:'Print', cursive:'Handwriting', caseLabel:'Capital or small', upper:'Capital', lower:'Small',
    groupTitle:(script, letterCase) => `${script} · ${letterCase === 'upper' ? 'capital letters' : 'small letters'}`,
    start:'Let’s go', letters:'Letters', all:'All letters', clear:'Again', check:'Done', next:'Next',
    board:letter => `Letter ${letter} to trace`, letterButton:(letter, count) => `${letter}, ${count} of 3 stars`,
    result:count => `${count} of 3 stars`, report:'Results', back:'Back',
    reportIntro:'Points from 0 to 100 per attempt. “Complete” is how much of the letter was traced, “Accurate” how much of the line stayed on the letter. Stroke order is not scored. Results are kept on this device only.',
    empty:'No letters traced yet.',
    columns:['Letter', 'Attempts', 'Best', 'Average', 'Latest', 'Complete', 'Accurate', 'Stars', 'Last on'],
    date:iso => new Date(iso).toLocaleDateString('en-GB', {day:'numeric', month:'short', year:'numeric'})
  }
};
const LOG = 'holg-trace-log';
const CHOICE = 'holg-trace-choice';
const GRID = 150;            // the letter is scored on a grid about this many cells high
const CURSIVE_FONT = '"Playwrite DE VA", cursive';
const PRINT_FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

const $ = selector => document.querySelector(selector);
const view = {
  choose:$('.choose'), scriptChoice:$('.script-choice'), caseChoice:$('.case-choice'), start:$('.start'), grid:$('.letter-grid'),
  openReport:$('.open-report'), trace:$('.trace'), leave:$('.leave'), position:$('.position'), board:$('.board'),
  guide:$('.guide'), ink:$('.ink'), result:$('.result'), resultStars:$('.result-stars'), status:$('.status'),
  clear:$('.clear'), check:$('.check'), next:$('.next'), report:$('.report'), closeReport:$('.close-report'),
  reportIntro:$('.report-intro'), reportBody:$('.report-body')
};

function readStore(key, fallback) {
  try { return JSON.parse(localStorage.getItem(key)) ?? fallback; } catch { return fallback; }
}
function writeStore(key, value) {
  try { localStorage.setItem(key, JSON.stringify(value)); } catch (error) { console.warn('Could not keep the result on this device', error); }
}

let language = document.documentElement.lang === 'en' ? 'en' : 'de';
const t = () => text[language];
const guard = tapGuard();
const saved = readStore(CHOICE, {});
let choice = {script:saved.script === 'cursive' ? 'cursive' : 'print', case:saved.case === 'lower' ? 'lower' : 'upper'};
let screen = 'choose';
// The letter being traced: index into the current letters, the finger lines in board pixels, and the layout.
let current = null; // {index, strokes:[[{x,y}]], startedAt, layout, done}
let activePointer = null;

const letters = () => lettersFor(choice.case);
const fontFor = (script, size) => script === 'cursive' ? `400 ${size}px ${CURSIVE_FONT}` : `500 ${size}px ${PRINT_FONT}`;
const starText = count => '★'.repeat(count) + '☆'.repeat(3 - count);
function bestStars() {
  const best = {};
  for (const row of summarize(readStore(LOG, []))) if (row.script === choice.script && row.case === choice.case) best[row.letter] = starsFor(row.best);
  return best;
}

function show(name) {
  screen = name;
  view.choose.hidden = name !== 'choose';
  view.trace.hidden = name !== 'trace';
  view.report.hidden = name !== 'report';
  window.scrollTo({top:0});
}

// ---- Choosing ----
function renderChoose() {
  const s = t();
  view.scriptChoice.setAttribute('aria-label', s.script);
  view.caseChoice.setAttribute('aria-label', s.caseLabel);
  view.scriptChoice.querySelectorAll('button').forEach(button => {
    button.setAttribute('aria-pressed', String(button.dataset.script === choice.script));
    button.querySelector('.choice-label').textContent = s[button.dataset.script];
  });
  view.caseChoice.querySelectorAll('button').forEach(button => {
    button.setAttribute('aria-pressed', String(button.dataset.case === choice.case));
    button.querySelector('.choice-label').textContent = s[button.dataset.case];
    button.querySelector('.sample').className = `sample script-${choice.script}`;
  });
  $('.start-label').textContent = s.start;
  $('.open-report-label').textContent = s.report;
  view.grid.setAttribute('aria-label', s.letters);
  const best = bestStars();
  view.grid.replaceChildren(...letters().map((letter, index) => {
    const count = best[letter] ?? 0;
    const button = document.createElement('button');
    button.type = 'button';
    button.className = `letter has-${count}`;
    button.setAttribute('aria-label', s.letterButton(letter, count));
    const glyph = document.createElement('span');
    glyph.className = `letter-glyph script-${choice.script}`;
    glyph.textContent = letter;
    glyph.setAttribute('aria-hidden', 'true');
    const starLine = document.createElement('span');
    starLine.className = 'letter-stars';
    starLine.textContent = letter in best ? starText(count) : '';
    starLine.setAttribute('aria-hidden', 'true');
    button.append(glyph, starLine);
    button.addEventListener('click', () => { if (guard()) startLetter(index); });
    return button;
  }));
}
function choose(next) {
  choice = {...choice, ...next};
  writeStore(CHOICE, choice);
  renderChoose();
}

// ---- Tracing ----
function boardSize() {
  const box = view.board.getBoundingClientRect();
  return {width:Math.round(box.width), height:Math.round(box.height)};
}

// Every letter is drawn as large as the board allows, small letters too: big movements are easier to
// practise than true proportions. The scale is capped so that a dot-like glyph does not become huge.
function layoutLetter(letter, script, width, height) {
  const context = document.createElement('canvas').getContext('2d');
  context.font = fontFor(script, 100);
  const reference = context.measureText('H');
  const glyph = context.measureText(letter);
  const glyphWidth = glyph.actualBoundingBoxLeft + glyph.actualBoundingBoxRight;
  const glyphHeight = glyph.actualBoundingBoxAscent + glyph.actualBoundingBoxDescent;
  // How far the finger may stray, as a share of the font size: wide enough for an unsteady hand,
  // narrow enough that the shape matters. The pale track of that width must fit on the board too.
  const share = script === 'cursive' ? 0.06 : 0.075;
  const track = 2 * share * 100;
  const size = 100 * Math.min(height * 0.88 / (glyphHeight + track), width * 0.9 / (glyphWidth + track),
    height * 0.8 / reference.actualBoundingBoxAscent * 1.6);
  const scale = size / 100;
  const baseline = height / 2 + (glyph.actualBoundingBoxAscent - glyph.actualBoundingBoxDescent) * scale / 2;
  const x = width / 2 + (glyph.actualBoundingBoxLeft - glyph.actualBoundingBoxRight) * scale / 2;
  const tolerance = Math.max(12, size * share);
  return {letter, script, width, height, size, x, baseline, tolerance};
}

function setupCanvas(canvas, width, height) {
  const ratio = window.devicePixelRatio || 1;
  canvas.width = Math.round(width * ratio);
  canvas.height = Math.round(height * ratio);
  const context = canvas.getContext('2d');
  context.setTransform(ratio, 0, 0, ratio, 0, 0);
  return context;
}

// Drawing colours follow the theme (see /css/tokens.css).
function colour(name, fallback) {
  return getComputedStyle(document.documentElement).getPropertyValue(name).trim() || fallback;
}

function drawGuide() {
  const {letter, script, width, height, size, x, baseline, tolerance} = current.layout;
  const context = setupCanvas(view.guide, width, height);
  context.clearRect(0, 0, width, height);
  context.strokeStyle = colour('--md-sys-color-outline-variant', '#e3ddd0');
  context.lineWidth = 2;
  context.beginPath(); context.moveTo(24, baseline); context.lineTo(width - 24, baseline); context.stroke();
  context.font = fontFor(script, size);
  context.lineJoin = 'round';
  context.lineCap = 'round';
  // A pale track around the letter shows where the finger should go.
  context.strokeStyle = context.fillStyle = colour('--holg-tint-sun', '#f1e7cc');
  context.lineWidth = tolerance * 2;
  context.strokeText(letter, x, baseline);
  context.fillText(letter, x, baseline);
  context.fillStyle = context.strokeStyle = colour('--md-sys-color-outline', '#a7987a');
  context.lineWidth = script === 'cursive' ? 2 : 0;
  context.fillText(letter, x, baseline);
  if (script === 'cursive') context.strokeText(letter, x, baseline);
}

function drawInk() {
  const {width, height, tolerance} = current.layout;
  const context = setupCanvas(view.ink, width, height);
  context.clearRect(0, 0, width, height);
  context.strokeStyle = context.fillStyle = current.done ? colour('--holg-good', '#3e7a5c') : colour('--md-sys-color-primary', '#4c63b8');
  context.lineWidth = tolerance * 1.1;
  context.lineJoin = 'round';
  context.lineCap = 'round';
  for (const stroke of current.strokes) drawStroke(context, stroke, context.lineWidth);
}
function drawStroke(context, stroke, lineWidth) {
  if (stroke.length === 1) {
    context.beginPath(); context.arc(stroke[0].x, stroke[0].y, lineWidth / 2, 0, Math.PI * 2); context.fill();
    return;
  }
  context.beginPath();
  context.moveTo(stroke[0].x, stroke[0].y);
  for (const point of stroke.slice(1)) context.lineTo(point.x, point.y);
  context.stroke();
}

function startLetter(index) {
  current = {index, strokes:[], startedAt:null, layout:null, done:false};
  show('trace');
  layoutCurrent();
  renderTrace();
}
function layoutCurrent() {
  const {width, height} = boardSize();
  if (!width || !height) return;
  current.layout = layoutLetter(letters()[current.index], choice.script, width, height);
  drawGuide();
  drawInk();
}
function renderTrace() {
  const s = t();
  const letter = letters()[current.index];
  $('.leave-label').textContent = s.all;
  $('.clear-label').textContent = s.clear;
  $('.check-label').textContent = s.check;
  $('.next-label').textContent = s.next;
  view.position.textContent = `${current.index + 1} / ${letters().length}`;
  view.ink.setAttribute('aria-label', s.board(letter));
  view.check.hidden = current.done;
  view.check.disabled = !current.strokes.length;
  view.next.hidden = !current.done;
  view.result.hidden = !current.done;
}

function pointFrom(event) {
  const box = view.ink.getBoundingClientRect();
  return {x:event.clientX - box.left, y:event.clientY - box.top};
}
view.ink.addEventListener('pointerdown', event => {
  if (screen !== 'trace' || !current?.layout || current.done || activePointer !== null) return;
  event.preventDefault();
  activePointer = event.pointerId;
  view.ink.setPointerCapture(event.pointerId);
  current.startedAt ??= Date.now();
  current.strokes.push([pointFrom(event)]);
  drawInk();
});
view.ink.addEventListener('pointermove', event => {
  if (event.pointerId !== activePointer) return;
  const stroke = current.strokes.at(-1);
  const events = event.getCoalescedEvents?.() ?? [event];
  for (const each of events.length ? events : [event]) stroke.push(pointFrom(each));
  drawInk();
});
const endStroke = event => {
  if (event.pointerId !== activePointer) return;
  activePointer = null;
  renderTrace();
};
view.ink.addEventListener('pointerup', endStroke);
view.ink.addEventListener('pointercancel', endStroke);

// Draws the letter and the finger lines on a small grid and compares them cell by cell.
function maskOf(draw, width, height) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext('2d', {willReadFrequently:true});
  draw(context);
  const pixels = context.getImageData(0, 0, width, height).data;
  const mask = new Uint8Array(width * height);
  for (let i = 0; i < mask.length; i++) mask[i] = pixels[i * 4 + 3] > 64 ? 1 : 0;
  return mask;
}
function evaluate() {
  const {letter, script, width, height, size, x, baseline, tolerance} = current.layout;
  const scale = GRID / height;
  const gridWidth = Math.ceil(width * scale), gridHeight = Math.ceil(height * scale);
  const letterMask = maskOf(context => {
    context.setTransform(scale, 0, 0, scale, 0, 0);
    context.font = fontFor(script, size);
    context.fillText(letter, x, baseline);
    context.lineWidth = 1 / scale; // keeps thin handwriting lines connected on the grid
    context.strokeText(letter, x, baseline);
  }, gridWidth, gridHeight);
  const inkMask = maskOf(context => {
    context.setTransform(scale, 0, 0, scale, 0, 0);
    context.lineWidth = 1.5 / scale;
    context.lineJoin = context.lineCap = 'round';
    for (const stroke of current.strokes) drawStroke(context, stroke, context.lineWidth);
  }, gridWidth, gridHeight);
  return scoreTrace({letter:letterMask, ink:inkMask, width:gridWidth, height:gridHeight, tolerance:tolerance * scale});
}

function check() {
  if (!current?.strokes.length || current.done) return;
  const result = evaluate();
  current.done = true;
  writeStore(LOG, appendLog(readStore(LOG, []), {
    letter:letters()[current.index], script:choice.script, case:choice.case,
    score:result.score, coverage:result.coverage, accuracy:result.accuracy,
    ms:Date.now() - current.startedAt, strokes:current.strokes.length, at:new Date().toISOString()
  }));
  view.resultStars.replaceChildren(...[0, 1, 2].map(i => {
    const star = document.createElement('span');
    star.textContent = '★';
    if (i >= result.stars) star.className = 'off';
    return star;
  }));
  view.status.textContent = t().result(result.stars);
  drawInk();
  renderTrace();
}
function clearLetter() {
  current.strokes = [];
  current.startedAt = null;
  current.done = false;
  view.status.textContent = '';
  drawInk();
  renderTrace();
}
function nextLetter() {
  if (current.index + 1 >= letters().length) { leave(); return; }
  startLetter(current.index + 1);
}
function leave() {
  current = null;
  activePointer = null;
  show('choose');
  renderChoose();
}

// ---- Report ----
function cell(tag, content, className) {
  const element = document.createElement(tag);
  element.textContent = content;
  if (className) element.className = className;
  return element;
}
function renderReport() {
  const s = t();
  $('.close-report-label').textContent = s.back;
  $('#report-title').textContent = s.report;
  view.reportIntro.textContent = s.reportIntro;
  const rows = summarize(readStore(LOG, []));
  if (!rows.length) { view.reportBody.replaceChildren(cell('p', s.empty, 'report-empty')); return; }
  const groups = [];
  for (const row of rows) {
    const key = `${row.script}|${row.case}`;
    if (groups.at(-1)?.key !== key) groups.push({key, script:row.script, case:row.case, rows:[]});
    groups.at(-1).rows.push(row);
  }
  view.reportBody.replaceChildren(...groups.map(group => {
    const section = cell('section', '', 'report-group');
    section.append(cell('h2', s.groupTitle(s[group.script], group.case)));
    const table = document.createElement('table');
    const head = table.createTHead().insertRow();
    s.columns.forEach(column => head.append(cell('th', column)));
    const body = table.createTBody();
    for (const row of group.rows) {
      const line = body.insertRow();
      line.append(cell('td', row.letter, `report-letter script-${row.script}`), cell('td', row.attempts), cell('td', row.best),
        cell('td', row.average), cell('td', row.latest), cell('td', `${row.coverage} %`), cell('td', `${row.accuracy} %`),
        cell('td', starText(starsFor(row.best)), 'report-stars'), cell('td', s.date(row.lastAt)));
    }
    section.append(table);
    return section;
  }));
}

// ---- Wiring ----
view.scriptChoice.querySelectorAll('button').forEach(button => button.addEventListener('click', () => choose({script:button.dataset.script})));
view.caseChoice.querySelectorAll('button').forEach(button => button.addEventListener('click', () => choose({case:button.dataset.case})));
view.start.addEventListener('click', () => {
  if (!guard()) return;
  const best = bestStars();
  const first = letters().findIndex(letter => (best[letter] ?? 0) < 3);
  startLetter(Math.max(0, first));
});
view.openReport.addEventListener('click', () => { if (!guard()) return; show('report'); renderReport(); });
view.closeReport.addEventListener('click', () => { if (!guard()) return; show('choose'); renderChoose(); });
view.leave.addEventListener('click', () => { if (guard()) leave(); });
view.clear.addEventListener('click', () => { if (current && guard()) clearLetter(); });
view.check.addEventListener('click', () => { if (guard()) check(); });
view.next.addEventListener('click', () => { if (current && guard()) nextLetter(); });
document.addEventListener('holg:language', event => {
  language = event.detail;
  if (screen === 'choose') renderChoose();
  if (screen === 'trace' && current) renderTrace();
  if (screen === 'report') renderReport();
});
// A new board size moves the letter, so lines drawn so far no longer fit it and are cleared.
new ResizeObserver(() => {
  if (screen !== 'trace' || !current) return;
  const {width, height} = boardSize();
  if (current.layout && current.layout.width === width && current.layout.height === height) return;
  if (!current.done) { current.strokes = []; current.startedAt = null; }
  layoutCurrent();
  renderTrace();
}).observe(view.board);

renderChoose();
// Handwriting needs its font before the letter can be drawn and scored.
document.fonts?.load(`40px ${CURSIVE_FONT}`).then(() => { if (screen === 'trace' && current?.layout?.script === 'cursive') layoutCurrent(); })
  .catch(error => console.warn('Handwriting font unavailable', error));

document.addEventListener('holg:theme', () => { if (screen === 'trace' && current?.layout) { drawGuide(); drawInk(); } });
