import { speak, available as speechAvailable, tapGuard } from '/holg/speech.js';
import { AREAS, buildRound, sayTime, outcome, shouldStop, summarise, record, validateBank } from '/holg/skills/check.js';

const text = {
  de: {
    areas:{pictures:'Bilder', numbers:'Zahlen', letters:'Buchstaben', reading:'Wörter lesen', clock:'Uhr', digital:'Digitale Uhr'},
    start:'Los geht’s', tried:'Ausprobiert', leave:'Aufhören', replay:'Nochmal hören', unknown:'Weiß ich nicht', next:'Weiter',
    progress:'Fortschritt', options:'Antworten', toOverview:'Zur Übersicht', yes:'Ja', no:'Nein',
    showMe:say => `Zeig mir ${say}.`, number:value => `Zeig mir die Zahl ${value}.`, letter:value => `Zeig mir den Buchstaben ${value}.`,
    readingPick:'Welches Bild passt zu diesem Wort?', readingMatch:'Passt das Wort zum Bild?', clock:time => `Welche Uhr zeigt ${time}?`,
    isPicture:say => `Das ist ${say}.`, isNumber:value => `Das ist die ${value}.`, isLetter:value => `Das ist das ${value}.`,
    wordIs:word => `Das Wort heißt ${word}.`, clockShows:time => `Diese Uhr zeigt ${time}.`,
    fits:'Ja, das passt.', fitsNot:'Nein, das passt nicht.',
    correct:'Genau!', wrong:'Schau mal:', unknownSaid:'Kein Problem.',
    allDone:'Super!', someDone:'Gut gemacht!', noneDone:'Danke fürs Mitmachen!',
    canDo:'Das kannst du.', solutions:'Hier sind die Lösungen.', later:'Das schauen wir uns ein anderes Mal an.', anytime:'Du kannst jederzeit weitermachen.',
    solutionsTitle:'Die Lösungen', saved:'Gespeichert ✓', pending:'Auf diesem Gerät gespeichert. Wird übertragen, sobald das Tablet verbunden ist.',
    noVoice:'Auf diesem Gerät ist keine Stimme verfügbar. Die Fragen werden nur angezeigt.',
    error:'Was ich kann konnte nicht geladen werden. Bitte versuche es erneut oder bitte jemanden um Hilfe.'
  },
  en: {
    areas:{pictures:'Pictures', numbers:'Numbers', letters:'Letters', reading:'Reading words', clock:'Clock', digital:'Digital clock'},
    start:'Let’s go', tried:'Tried', leave:'Stop', replay:'Hear again', unknown:'I don’t know', next:'Next',
    progress:'Progress', options:'Answers', toOverview:'To the overview', yes:'Yes', no:'No',
    showMe:say => `Show me ${say}.`, number:value => `Show me the number ${value}.`, letter:value => `Show me the letter ${value}.`,
    readingPick:'Which picture goes with this word?', readingMatch:'Does the word go with the picture?', clock:time => `Which clock shows ${time}?`,
    isPicture:say => `This is ${say}.`, isNumber:value => `This is ${value}.`, isLetter:value => `This is the letter ${value}.`,
    wordIs:word => `The word is ${word}.`, clockShows:time => `This clock shows ${time}.`,
    fits:'Yes, they go together.', fitsNot:'No, they do not go together.',
    correct:'Exactly!', wrong:'Look:', unknownSaid:'No problem.',
    allDone:'Great!', someDone:'Well done!', noneDone:'Thank you for trying!',
    canDo:'You can do this.', solutions:'Here are the answers.', later:'We will look at this another time.', anytime:'You can carry on at any time.',
    solutionsTitle:'The answers', saved:'Saved ✓', pending:'Saved on this device. It will be sent once the tablet is connected.',
    noVoice:'No voice is available on this device. The questions are only shown.',
    error:'What I can do could not be loaded. Please try again or ask someone for help.'
  }
};
const AREA_ICONS = {pictures:'🖼️', numbers:'🔢', letters:'🔤', reading:'📖', clock:'🕒', digital:'📟'};
const LATEST = 'holg-skills-latest';
const PENDING = 'holg-skills-pending';
const MAX_PENDING = 50;

const $ = selector => document.querySelector(selector);
const view = {
  overview:$('.overview'), areas:$('.areas'), question:$('.question'), done:$('.done'),
  leave:$('.leave'), progress:$('.progress'), replay:$('.replay'), prompt:$('.prompt'), stimulus:$('.stimulus'),
  options:$('.options'), unknown:$('.unknown'), feedback:$('.feedback'), next:$('.next'),
  doneStars:$('.done-stars'), doneTitle:$('.done-title'), doneMessage:$('.done-message'),
  solutionsTitle:$('.solutions-title'), solutions:$('.solutions'), toOverview:$('.to-overview'), saved:$('.saved'), error:$('.items-error'), noVoice:$('.no-voice')
};

let language = document.documentElement.lang === 'en' ? 'en' : 'de';
let bank = null;
let screen = 'overview';
let round = null; // {id, area, questions, answers, index, startedAt, shownAt, answered, ending, saved}
const guard = tapGuard();
const t = () => text[language];
const pictureOf = id => bank.pictures.find(item => item.id === id);
// Words are shown in capitals but spoken in normal case, so the voice does not spell them out.
const spokenWord = id => { const word = pictureOf(id).word[language]; return word[0] + word.slice(1).toLowerCase(); };

function readStore(key, fallback) {
  try { return JSON.parse(localStorage.getItem(key)) ?? fallback; } catch { return fallback; }
}
function writeStore(key, value) {
  try { localStorage.setItem(key, JSON.stringify(value)); } catch (error) { console.warn('Could not keep skills results on this device', error); }
}

// ---- Pictures for options and stimuli ----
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
    const label = svgElement('text', {x:50 + 35 * Math.sin(angle), y:50 - 35 * Math.cos(angle), class:'numeral'}, svg);
    label.textContent = number;
  }
  const hand = (turns, length, className) => {
    const angle = turns * 2 * Math.PI;
    svgElement('line', {x1:50, y1:50, x2:50 + length * Math.sin(angle), y2:50 - length * Math.cos(angle), class:className}, svg);
  };
  hand(((hour % 12) + minute / 60) / 12, 21, 'hour-hand');
  hand(minute / 60, 31, 'minute-hand');
  svgElement('circle', {cx:50, cy:50, r:3.5, class:'pin'}, svg);
  return svg;
}
function span(className, content) {
  const element = document.createElement('span');
  element.className = className;
  if (typeof content === 'string') element.textContent = content;
  else if (content) element.append(content);
  return element;
}
function optionContent(option) {
  switch (option.type) {
    case 'picture': return span('option-picture', pictureOf(option.value).icon);
    case 'digit': return span('option-digit', option.value);
    case 'letter': return span('option-letter', option.value);
    case 'analog': return analogClock(option.value);
    case 'digital': return span('option-digital', option.value);
    case 'yes': { const holder = span('option-yesno'); holder.append(span('mark', '✓'), span('word', t().yes)); return holder; }
    case 'no': { const holder = span('option-yesno'); holder.append(span('mark', '✗'), span('word', t().no)); return holder; }
  }
}
function stimulusContent(show) {
  const holder = span(`stimulus-card stimulus-${show.type}`);
  if (show.type === 'pair') holder.append(span('pair-picture', pictureOf(show.value).icon));
  holder.append(span('stimulus-word', pictureOf(show.type === 'pair' ? show.word : show.value).word[language]));
  return holder;
}

// ---- What is said ----
function promptFor(question) {
  const value = question.target;
  switch (question.area) {
    case 'pictures': return t().showMe(pictureOf(value).say[language]);
    case 'numbers': return t().number(value);
    case 'letters': return t().letter(value);
    case 'reading': return question.kind === 'pick' ? t().readingPick : t().readingMatch; // the word itself is never spoken
    case 'clock': return t().clock(sayTime(value, language, 'analog'));
    case 'digital': return t().clock(sayTime(value, language, 'digital'));
  }
}
function solutionFor(question) {
  const value = question.target;
  switch (question.area) {
    case 'pictures': return t().isPicture(pictureOf(value).say[language]);
    case 'numbers': return t().isNumber(value);
    case 'letters': return t().isLetter(value);
    case 'reading':
      if (question.kind === 'pick') return t().wordIs(spokenWord(value));
      return `${question.answer === 0 ? t().fits : t().fitsNot} ${t().wordIs(spokenWord(question.show.word))}`;
    case 'clock': return t().clockShows(sayTime(value, language, 'analog'));
    case 'digital': return t().clockShows(sayTime(value, language, 'digital'));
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

function renderOverview() {
  view.noVoice.textContent = t().noVoice;
  view.noVoice.hidden = speechAvailable();
  const latest = readStore(LATEST, {});
  view.areas.replaceChildren(...AREAS.map(area => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = `area area-${area}`;
    button.setAttribute('role', 'listitem');
    button.append(span('area-icon', AREA_ICONS[area]), span('area-name', t().areas[area]));
    const result = latest[area];
    // Only what went well is shown: stars for correct answers, otherwise just that it was tried.
    const badge = span('area-result', result ? (result.correct ? '⭐'.repeat(result.correct) : `✓ ${t().tried}`) : '');
    badge.setAttribute('aria-hidden', String(!result));
    button.append(badge, span('area-start', `${t().start} →`));
    button.addEventListener('click', () => { if (guard()) startRound(area); });
    return button;
  }));
}

function startRound(area) {
  round = {id:crypto.randomUUID?.() || `${Date.now()}-${Math.random().toString(36).slice(2)}`, area,
    questions:buildRound(bank, area), answers:[], index:0, startedAt:new Date().toISOString(), answered:false};
  show('question');
  renderQuestion(true);
  round.shownAt = performance.now(); // the time to answer is measured from when the question is shown
}

function renderProgress() {
  view.progress.setAttribute('aria-label', t().progress);
  view.progress.replaceChildren(...round.questions.map((question, index) => {
    const item = document.createElement('li');
    const result = round.answers[index] && outcome(question, round.answers[index].chosen);
    item.className = result === 'correct' ? 'star' : result ? 'seen' : index === round.index ? 'current' : '';
    item.textContent = result === 'correct' ? '⭐' : '';
    return item;
  }));
}

function renderQuestion(speakNow = false) {
  const question = round.questions[round.index];
  view.leave.querySelector('.leave-label').textContent = t().leave;
  view.replay.querySelector('.replay-label').textContent = t().replay;
  view.unknown.querySelector('.unknown-label').textContent = t().unknown;
  view.next.querySelector('.next-label').textContent = t().next;
  view.options.setAttribute('aria-label', t().options);
  renderProgress();
  view.prompt.textContent = promptFor(question);
  view.stimulus.hidden = !question.show;
  view.stimulus.replaceChildren(...(question.show ? [stimulusContent(question.show)] : []));
  view.options.className = `options options-${question.options.length} options-${question.options[0].type}`;
  const answer = round.answered ? round.answers[round.index] : null;
  view.options.replaceChildren(...question.options.map((option, index) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'option';
    button.append(optionContent(option));
    if (answer) {
      button.disabled = true;
      if (index === question.answer) button.classList.add('is-answer');
      else if (index === answer.chosen) button.classList.add('was-chosen');
    }
    button.addEventListener('click', () => { if (!round.answered && guard()) answerWith(index); });
    return button;
  }));
  view.unknown.hidden = Boolean(answer);
  view.next.hidden = !answer;
  view.feedback.hidden = !answer;
  if (answer) view.feedback.textContent = feedbackFor(question, answer.chosen);
  if (speakNow) speak(view.prompt.textContent, language);
}

function feedbackFor(question, chosen) {
  const result = outcome(question, chosen);
  const lead = result === 'correct' ? t().correct : result === 'unknown' ? t().unknownSaid : t().wrong;
  return `${lead} ${solutionFor(question)}`;
}

function answerWith(chosen) {
  round.answers.push({chosen, ms:Math.max(0, Math.round(performance.now() - round.shownAt))});
  round.answered = true;
  renderQuestion();
  speak(view.feedback.textContent, language);
  view.next.focus({preventScroll:true});
}

function nextQuestion() {
  const outcomes = round.questions.slice(0, round.answers.length).map((question, index) => outcome(question, round.answers[index].chosen));
  if (shouldStop(outcomes)) return finish(outcomes.length === round.questions.length ? 'done' : 'misses');
  round.index++;
  round.answered = false;
  renderQuestion(true);
  round.shownAt = performance.now();
}

async function finish(ending) {
  if (!round.answers.length) { round = null; show('overview'); renderOverview(); return; }
  round.ending = ending;
  const asked = round.questions.slice(0, round.answers.length);
  const summary = summarise(asked.map((question, index) => outcome(question, round.answers[index].chosen)));
  const latest = readStore(LATEST, {});
  latest[round.area] = {correct:summary.correct, asked:summary.asked, at:new Date().toISOString()};
  writeStore(LATEST, latest);
  const entry = {...record({id:round.id, area:round.area, language, startedAt:round.startedAt, finishedAt:new Date().toISOString(),
    questions:asked, answers:round.answers}), ending};
  writeStore(PENDING, [...readStore(PENDING, []), entry].slice(-MAX_PENDING));
  round.summary = summary;
  round.saved = null;
  show('done');
  renderDone(true);
  round.saved = await sync();
  if (screen === 'done') renderDone();
}

function renderDone(speakNow = false) {
  const {summary, ending} = round;
  const asked = round.questions.slice(0, round.answers.length);
  view.doneStars.textContent = summary.correct ? '⭐'.repeat(summary.correct) : '🌱';
  view.doneTitle.textContent = summary.correct === summary.asked && ending === 'done' ? t().allDone : summary.correct ? t().someDone : t().noneDone;
  view.doneMessage.textContent = ending === 'left' ? t().anytime : ending === 'misses' ? t().later
    : summary.correct === summary.asked ? t().canDo : t().solutions;
  view.solutionsTitle.textContent = t().solutionsTitle;
  view.solutions.replaceChildren(...asked.map((question, index) => {
    const item = document.createElement('li');
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'solution';
    if (question.show) button.append(stimulusContent(question.show));
    button.append(span('solution-answer', optionContent(question.options[question.answer])));
    if (outcome(question, round.answers[index].chosen) === 'correct') button.append(span('solution-star', '⭐'));
    button.setAttribute('aria-label', solutionFor(question));
    button.addEventListener('click', () => { if (guard()) speak(solutionFor(question), language); });
    item.append(button);
    return item;
  }));
  view.toOverview.querySelector('.to-overview-label').textContent = t().toOverview;
  view.saved.textContent = round.saved === null ? '' : round.saved ? t().saved : t().pending;
  if (speakNow) speak(`${view.doneTitle.textContent} ${view.doneMessage.textContent}`, language);
}

// Sends finished rounds to the paired calendar. What cannot be sent yet stays on the device and is tried again later.
async function sync() {
  let pending = readStore(PENDING, []);
  while (pending.length) {
    let response;
    try {
      response = await fetch('/api/skills/rounds', {method:'POST', headers:{'content-type':'application/json'}, body:JSON.stringify(pending[0])});
    } catch (error) {
      console.warn('Skills results could not be sent yet', error);
      return false;
    }
    if (response.status === 400) console.error('Skills result rejected by the server', await response.text());
    else if (!response.ok) return false;
    pending = readStore(PENDING, []).filter(entry => entry.id !== pending[0].id);
    writeStore(PENDING, pending);
  }
  return true;
}

view.leave.addEventListener('click', () => { if (guard()) finish('left'); });
view.replay.addEventListener('click', () => { if (guard()) speak(round.answered ? view.feedback.textContent : view.prompt.textContent, language); });
view.unknown.addEventListener('click', () => { if (!round.answered && guard()) answerWith(null); });
view.next.addEventListener('click', () => { if (guard()) nextQuestion(); });
view.toOverview.addEventListener('click', () => { if (!guard()) return; round = null; show('overview'); renderOverview(); });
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
