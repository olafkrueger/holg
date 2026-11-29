import { tapGuard } from '/holg/speech.js';
import { AREAS, isNight, buildTest, outcome, areaResults, nextIndex, remaining, record, validateBank } from '/holg/skills/check.js';

// Nothing on this page is spoken: every task can be solved by looking. Text is only a help for people who read along.
const text = {
  de: {
    areas:{pictures:'Bilder', cursive:'Schreibschrift', reading:'Wörter', numbers:'Zahlen', letters:'Buchstaben', analog:'Uhr', digital:'Digitale Uhr'},
    start:'Los geht’s', pause:'Pause', unknown:'Weiß ich nicht', next:'Weiter', options:'Antworten', progress:'Fortschritt',
    correct:'Richtig.', look:'Nicht richtig. Die passende Antwort ist grün markiert.', unknownSaid:'Die passende Antwort ist grün markiert.',
    doneTitle:'Geschafft!', pausedTitle:'Gut gemacht!', pausedMessage:'Du kannst jederzeit neu anfangen.', none:'Nicht dabei',
    canDo:'Kann ich!', finish:'Fertig', latest:date => `Zuletzt am ${date}`,
    saved:'Gespeichert ✓', pending:'Auf diesem Gerät gespeichert. Wird übertragen, sobald das Tablet verbunden ist.',
    error:'Was ich kann konnte nicht geladen werden. Bitte versuche es erneut oder bitte jemanden um Hilfe.'
  },
  en: {
    areas:{pictures:'Pictures', cursive:'Handwriting', reading:'Words', numbers:'Numbers', letters:'Letters', analog:'Clock', digital:'Digital clock'},
    start:'Let’s go', pause:'Pause', unknown:'I don’t know', next:'Next', options:'Answers', progress:'Progress',
    correct:'Right.', look:'Not right. The match is marked green.', unknownSaid:'The match is marked green.',
    doneTitle:'Done!', pausedTitle:'Well done!', pausedMessage:'You can start again at any time.', none:'Not here',
    canDo:'I can do this!', finish:'Done', latest:date => `Last time on ${date}`,
    saved:'Saved ✓', pending:'Saved on this device. It will be sent once the tablet is connected.',
    error:'What I can do could not be loaded. Please try again or ask someone for help.'
  }
};
const AREA_ICONS = {pictures:'🖼️', cursive:'✍️', reading:'📖', numbers:'🔢', letters:'🔤', analog:'🕒', digital:'📟'};
const RESULT = 'holg-skills-result';
const QUEUE = 'holg-skills-queue';
const MAX_QUEUE = 30;
try { localStorage.removeItem('holg-skills-latest'); localStorage.removeItem('holg-skills-pending'); } catch {} // from the earlier version with separate rounds

const $ = selector => document.querySelector(selector);
const view = {
  overview:$('.overview'), start:$('.start'), latest:$('.latest'), latestTitle:$('.latest-title'), latestResults:$('.latest .area-results'),
  question:$('.question'), leave:$('.leave'), progress:$('.progress'), progressFill:$('.progress-fill'), stimulus:$('.stimulus'),
  options:$('.options'), unknown:$('.unknown'), feedback:$('.feedback'), next:$('.next'),
  done:$('.done'), doneTitle:$('.done-title'), doneMessage:$('.done-message'), doneResults:$('.done-results'),
  toOverview:$('.to-overview'), saved:$('.saved'), error:$('.items-error')
};

let language = document.documentElement.lang === 'en' ? 'en' : 'de';
let bank = null;
let screen = 'overview';
let run = null; // {id, test, index, answers:[{index, chosen, ms}], startedAt, shownAt, answered, ending, results, saved}
// Double taps are ignored per control (answers, "Next", the rest), so "Next" right after an answer works on the first tap.
const guard = tapGuard();
const guardNext = tapGuard();
const guardOther = tapGuard();
const t = () => text[language];
const pictureOf = id => bank.pictures.find(item => item.id === id);

function readStore(key, fallback) {
  try { return JSON.parse(localStorage.getItem(key)) ?? fallback; } catch { return fallback; }
}
function writeStore(key, value) {
  try { localStorage.setItem(key, JSON.stringify(value)); } catch (error) { console.warn('Could not keep the result on this device', error); }
}

// ---- Pictures ----
const SVG = 'http://www.w3.org/2000/svg';
function svgElement(tag, attributes, parent) {
  const element = document.createElementNS(SVG, tag);
  Object.entries(attributes).forEach(([key, value]) => element.setAttribute(key, value));
  parent?.append(element);
  return element;
}
function analogClock(value) {
  const [hour, minute] = value.split(':').map(Number);
  const svg = svgElement('svg', {viewBox:'0 0 100 100', class:'analog', 'aria-hidden':'true'});
  svgElement('circle', {cx:50, cy:50, r:46, class:'face'}, svg);
  for (let number = 1; number <= 12; number++) {
    const angle = number * Math.PI / 6;
    svgElement('text', {x:50 + 36 * Math.sin(angle), y:50 - 36 * Math.cos(angle), class:'numeral'}, svg).textContent = number;
  }
  const hand = (turns, length, className) => {
    const angle = turns * 2 * Math.PI;
    svgElement('line', {x1:50, y1:50, x2:50 + length * Math.sin(angle), y2:50 - length * Math.cos(angle), class:className}, svg);
  };
  hand(((hour % 12) + minute / 60) / 12, 20, 'hour-hand');
  hand(minute / 60, 30, 'minute-hand');
  svgElement('circle', {cx:50, cy:50, r:3.5, class:'pin'}, svg);
  return svg;
}
// One hour of the day as a sun picture, laid out like the sun view in the visits calendar: the day runs from
// midnight on the left to midnight on the right. The sun climbs its arc from 6 to 18 o'clock. At night the moon
// runs a schematic arc of its own, like a full moon: it rises on the right at 18 o'clock, is highest at midnight,
// where the picture wraps from the right edge to the left, and sets on the left at 6 o'clock.
const SUN_RAYS = 'M0-19v-5M0 19v5M-19 0h-5M19 0h5M-13.4-13.4l-3.5-3.5M13.4 13.4l3.5 3.5M13.4-13.4l3.5-3.5M-13.4 13.4l-3.5 3.5';
const GROUND = 100;
const arcY = t => (1 - t) ** 2 * GROUND + 2 * (1 - t) * t * -4 + t ** 2 * GROUND; // t from 0 (rise) to 1 (set)
const STARS = [[70, 20], [96, 34], [58, 56], [108, 66], [84, 82]];
function moonArc(from, to, shift) {
  // Part of the moon's arc: x runs from 120 (18 o'clock) to 200 (6 o'clock); the part after midnight is drawn
  // shifted left by the width of the picture, so it continues at the left edge.
  const points = [];
  for (let step = 0; step <= 12; step++) {
    const t = from + (to - from) * step / 12;
    points.push(`${(120 + 80 * t - shift).toFixed(1)} ${arcY(t).toFixed(1)}`);
  }
  return `M${points.join('L')}`;
}
function dayScene(value) {
  const hour = Number(value.split(':')[0]);
  const night = isNight(hour);
  const part = night ? 'night' : hour <= 8 ? 'dawn' : hour >= 16 ? 'dusk' : 'day';
  const svg = svgElement('svg', {viewBox:'0 0 160 120', class:`day-scene day-${part}`, 'aria-hidden':'true'});
  svgElement('rect', {width:160, height:120, class:'sky'}, svg);
  svgElement('path', {d:`M0 0H40V${GROUND}H0zM120 0H160V${GROUND}H120z`, class:'night-side'}, svg);
  svgElement('path', {d:`M40 ${GROUND}Q80-4 120 ${GROUND}`, class:'arc'}, svg);
  if (night) {
    svgElement('path', {d:`${moonArc(0, 0.5, 0)}${moonArc(0.5, 1, 160)}`, class:'moon-arc'}, svg);
    for (const [cx, cy] of STARS) svgElement('circle', {cx, cy, r:1.8, class:'star'}, svg);
  }
  svgElement('path', {d:`M0 ${GROUND}H160`, class:'ground'}, svg);
  const x = hour / 24 * 160; // exactly on the time axis, so sun and moon always sit on their arcs
  if (night) {
    const t = ((hour - 18 + 24) % 24) / 12;
    svgElement('path', {d:'M9 6A11 11 0 0 1-6-9 11.5 11.5 0 1 0 9 6Z', class:'moon', transform:`translate(${x} ${arcY(t) - 4})`}, svg);
    return svg;
  }
  const t = (x - 40) / 80; // the arc is a curve from 6 to 18 o'clock; x runs evenly along it
  const sun = svgElement('g', {transform:`translate(${x} ${arcY(t) - 6})`, class:'sun'}, svg);
  svgElement('path', {d:SUN_RAYS, class:'rays'}, sun);
  svgElement('circle', {r:13, class:'disc'}, sun);
  return svg;
}

function span(className, content) {
  const element = document.createElement('span');
  element.className = className;
  if (typeof content === 'string') element.textContent = content;
  else if (content) element.append(content);
  return element;
}
function stimulusContent(show) {
  switch (show.type) {
    case 'picture': return span('show-picture', pictureOf(show.value).icon);
    case 'word': {
      const word = pictureOf(show.value).word[language];
      return span(show.script ? `show-word cursive script-${show.script}` : 'show-word', show.case === 'normal' ? word[0] + word.slice(1).toLowerCase() : word);
    }
    case 'digit': return span('show-big', show.value);
    case 'letter': return span('show-big', show.value);
    case 'time': return span('show-time', show.value);
    case 'digital': return span('show-digital', show.value);
  }
}
function optionContent(option, question) {
  switch (option.type) {
    case 'picture': return span('option-picture', pictureOf(option.value).icon);
    case 'count': {
      const group = span(`option-count count-${option.value}`);
      for (let index = 0; index < Number(option.value); index++) group.append(span('counter', question.symbol));
      return group;
    }
    case 'letter': return span('option-letter', option.value);
    case 'none': {
      // The picture from the top, faded and crossed out: "this picture is not here".
      const holder = span('option-none');
      const crossed = span('none-picture');
      crossed.append(span('none-icon', pictureOf(question.show.value).icon));
      const svg = svgElement('svg', {viewBox:'0 0 64 64', class:'none-strike', 'aria-hidden':'true'});
      svgElement('path', {d:'M10 54 54 10'}, svg);
      crossed.append(svg);
      holder.append(crossed, span('none-label', t().none));
      return holder;
    }
    case 'analog': return analogClock(option.value);
    case 'sun': return dayScene(option.value);
  }
}

// ---- Screens ----
function show(next) {
  screen = next;
  view.overview.hidden = next !== 'overview';
  view.question.hidden = next !== 'question';
  view.done.hidden = next !== 'done';
  window.scrollTo(0, 0);
}

// Only what went well is shown to the person: a star for each right answer, and "I can do this!" where it is clear.
function renderResults(list, results) {
  list.replaceChildren(...AREAS.map(area => {
    const result = results[area];
    const item = document.createElement('li');
    item.className = `area-result area-${area}`;
    item.append(span('area-icon', AREA_ICONS[area]), span('area-name', t().areas[area]),
      span('area-stars', result?.correct ? '⭐'.repeat(result.correct) : '🌱'));
    if (result?.level === 'can') item.append(span('area-can', t().canDo));
    return item;
  }));
}

function renderOverview() {
  view.start.querySelector('.start-label').textContent = t().start;
  const latest = readStore(RESULT, null);
  view.latest.hidden = !latest;
  if (latest) {
    view.latestTitle.textContent = t().latest(new Date(latest.at).toLocaleDateString(language === 'de' ? 'de-DE' : 'en-GB'));
    renderResults(view.latestResults, latest.results);
  }
}

function startTest() {
  run = {id:crypto.randomUUID?.() || `${Date.now()}-${Math.random().toString(36).slice(2)}`,
    test:buildTest(bank), index:0, answers:[], startedAt:new Date().toISOString(), answered:false};
  show('question');
  renderQuestion();
  run.shownAt = performance.now(); // the time to answer is measured from when the task is shown
}

const outcomes = () => run.answers.map(answer => ({area:run.test[answer.index].area, outcome:outcome(run.test[answer.index], answer.chosen)}));

function renderQuestion() {
  const question = run.test[run.index];
  const answer = run.answered ? run.answers.at(-1) : null;
  view.leave.querySelector('.leave-label').textContent = t().pause;
  view.unknown.querySelector('.unknown-label').textContent = t().unknown;
  view.next.querySelector('.next-label').textContent = t().next;
  view.options.setAttribute('aria-label', t().options);
  view.progress.setAttribute('aria-label', t().progress);
  const done = run.answers.length;
  const percent = Math.round(100 * done / (done + remaining(run.test, outcomes(), run.index + (answer ? 1 : 0))));
  view.progress.setAttribute('aria-valuenow', String(percent));
  view.progressFill.style.width = `${percent}%`;
  view.stimulus.replaceChildren(stimulusContent(question.show));
  view.options.className = `options options-${question.options[0].type} options-${question.options.length}`;
  view.options.replaceChildren(...question.options.map((option, index) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'option';
    button.append(optionContent(option, question));
    if (answer) {
      button.disabled = true;
      if (index === question.answer) button.classList.add('is-answer');
      else if (index === answer.chosen) button.classList.add('is-wrong');
    }
    button.addEventListener('click', () => { if (!run.answered && guard()) answerWith(index); });
    return button;
  }));
  view.options.classList.toggle('revealed', Boolean(answer));
  // The "?" button stays in place after answering, so it is marked like a card: chosen, or green when nothing fits.
  view.unknown.disabled = Boolean(answer);
  view.unknown.classList.toggle('chosen', answer?.chosen === null);
  view.unknown.classList.toggle('faded', Boolean(answer) && answer.chosen !== null);
  view.next.hidden = !answer;
  view.feedback.hidden = !answer;
  if (answer) {
    const result = outcome(question, answer.chosen);
    view.feedback.textContent = result === 'correct' ? t().correct : result === 'unknown' ? t().unknownSaid : t().look;
  }
}

function answerWith(chosen) {
  run.answers.push({index:run.index, chosen, ms:Math.max(0, Math.round(performance.now() - run.shownAt))});
  run.answered = true;
  renderQuestion();
  view.next.focus({preventScroll:true});
}

function nextQuestion() {
  if (!run?.answered) return;
  const next = nextIndex(run.test, outcomes(), run.index + 1);
  if (next < 0) return finish('done');
  run.index = next;
  run.answered = false;
  renderQuestion();
  run.shownAt = performance.now();
}

async function finish(ending) {
  if (!run.answers.length) { run = null; show('overview'); renderOverview(); return; }
  run.ending = ending;
  run.results = areaResults(outcomes());
  writeStore(RESULT, {at:new Date().toISOString(), results:run.results});
  const entry = record({id:run.id, language, startedAt:run.startedAt, finishedAt:new Date().toISOString(), ending, test:run.test, answers:run.answers});
  writeStore(QUEUE, [...readStore(QUEUE, []), entry].slice(-MAX_QUEUE));
  run.saved = null;
  show('done');
  renderDone();
  if (ending === 'done') confetti();
  run.saved = await sync();
  if (screen === 'done') renderDone();
}

// A short burst of confetti when the whole test is done. Left out when the device asks for less motion.
const CONFETTI_COLOURS = ['#e0b84a', '#e9a293', '#4c63b8', '#3e7a5c', '#cc6550', '#9fb6e8'];
function confetti() {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const layer = document.createElement('div');
  layer.className = 'confetti';
  layer.setAttribute('aria-hidden', 'true');
  for (let index = 0; index < 90; index++) {
    const piece = document.createElement('span');
    piece.style.setProperty('--x', `${Math.random() * 100}vw`);
    piece.style.setProperty('--drift', `${(Math.random() - 0.5) * 30}vw`);
    piece.style.setProperty('--turn', `${(Math.random() - 0.5) * 1440}deg`);
    piece.style.setProperty('--delay', `${Math.random() * 0.6}s`);
    piece.style.setProperty('--fall', `${2.2 + Math.random() * 1.6}s`);
    piece.style.background = CONFETTI_COLOURS[index % CONFETTI_COLOURS.length];
    if (index % 3 === 0) piece.style.borderRadius = '50%';
    layer.append(piece);
  }
  document.body.append(layer);
  setTimeout(() => layer.remove(), 4800);
}

function renderDone() {
  const paused = run.ending === 'left';
  view.doneTitle.textContent = paused ? t().pausedTitle : t().doneTitle;
  view.doneMessage.textContent = paused ? t().pausedMessage : '';
  view.doneMessage.hidden = !paused;
  renderResults(view.doneResults, run.results);
  view.toOverview.querySelector('.to-overview-label').textContent = t().finish;
  view.saved.textContent = run.saved === null ? '' : run.saved ? t().saved : t().pending;
}

// Sends finished tests to the paired calendar. What cannot be sent yet stays on the device and is tried again later.
async function sync() {
  let queue = readStore(QUEUE, []);
  while (queue.length) {
    let response;
    try {
      response = await fetch('/api/skills/tests', {method:'POST', headers:{'content-type':'application/json'}, body:JSON.stringify(queue[0])});
    } catch (error) {
      console.warn('Test result could not be sent yet', error);
      return false;
    }
    if (response.status === 400) console.error('Test result rejected by the server', await response.text());
    else if (!response.ok) return false;
    const sent = queue[0].id;
    queue = readStore(QUEUE, []).filter(entry => entry.id !== sent);
    writeStore(QUEUE, queue);
  }
  return true;
}

view.start.addEventListener('click', () => { if (bank && guardOther()) startTest(); });
view.leave.addEventListener('click', () => { if (guardOther()) finish('left'); });
view.unknown.addEventListener('click', () => { if (run && !run.answered && guard()) answerWith(null); });
view.next.addEventListener('click', () => { if (guardNext()) nextQuestion(); });
view.toOverview.addEventListener('click', () => { if (!guardOther()) return; run = null; show('overview'); renderOverview(); });
document.addEventListener('holg:language', event => {
  language = event.detail;
  if (!bank) return;
  if (screen === 'overview') renderOverview();
  if (screen === 'question') renderQuestion();
  if (screen === 'done') renderDone();
});

async function load() {
  try {
    const response = await fetch('/holg/skills/items.json');
    if (!response.ok) throw new Error(`Items request failed: ${response.status}`);
    const data = await response.json();
    const problems = validateBank(data);
    if (problems.length) throw new Error(`Invalid items: ${problems.join('; ')}`);
    bank = data;
    renderOverview();
    sync();
  } catch (error) {
    console.error('Was ich kann unavailable', error);
    view.error.textContent = t().error;
    view.error.hidden = false;
  }
}
load();
