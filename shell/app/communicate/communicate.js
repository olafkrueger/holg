import { speak, available as speechAvailable, tapGuard } from '/holg/speech.js';
import { resolve, parsePath, formatPath, validate } from '/holg/communicate/menu.js';

const text = {
  de: {home:'Mitteilen', up:'Zurück', upLabel:'Eine Ebene zurück', homeLabel:'Zurück zu allen Themen', startLabel:'Zurück zum Start',
    replay:'Nochmal sagen', hint:'Tippe auf ein Bild.', other:'Etwas anderes', otherSay:'Ich möchte etwas anderes.',
    quick:'Schnell', choices:'Auswahl', noVoice:'Auf diesem Gerät ist keine Stimme verfügbar. Der Satz wird nur angezeigt.',
    error:'Mitteilen konnte nicht geladen werden. Bitte versuche es erneut oder bitte jemanden um Hilfe.'},
  en: {home:'Communicate', up:'Back', upLabel:'Back one level', homeLabel:'Back to all topics', startLabel:'Back to start',
    replay:'Say again', hint:'Tap a picture.', other:'Something else', otherSay:'I would like something else.',
    quick:'Quick', choices:'Choices', noVoice:'No voice is available on this device. The sentence is only shown.',
    error:'Communicate could not be loaded. Please try again or ask someone for help.'}
};

const SVG = 'http://www.w3.org/2000/svg';
// A simple figure with one highlighted region, for body parts that have no clear emoji.
const BODY_SPOTS = {head:[32, 11, 8], chest:[32, 25, 6], belly:[32, 35, 6], arm:[46, 30, 6], leg:[38, 51, 6]};
function bodyIcon(part) {
  const svg = document.createElementNS(SVG, 'svg');
  svg.setAttribute('viewBox', '0 0 64 64');
  svg.classList.add('body-icon');
  const add = (tag, attributes) => {
    const element = document.createElementNS(SVG, tag);
    Object.entries(attributes).forEach(([key, value]) => element.setAttribute(key, value));
    svg.append(element);
    return element;
  };
  if (part === 'back') add('rect', {x:23, y:18, width:18, height:24, rx:6, class:'spot'});
  else if (BODY_SPOTS[part]) { const [cx, cy, r] = BODY_SPOTS[part]; add('circle', {cx, cy, r, class:'spot'}); }
  add('circle', {cx:32, cy:11, r:6});
  add('path', {d:'M25 19h14l2 22H23z'});
  add('path', {d:'M25 21 16 37M39 21l9 16M28 41l-3 17M36 41l3 17'});
  if (part === 'back') add('path', {d:'M32 21v18', class:'spine'});
  return svg;
}

function plainIcon(character, className = 'tile-icon') {
  const holder = document.createElement('span');
  holder.className = className;
  holder.setAttribute('aria-hidden', 'true');
  holder.textContent = character;
  return holder;
}

function icon(node) {
  const holder = document.createElement('span');
  holder.className = 'tile-icon';
  holder.setAttribute('aria-hidden', 'true');
  if (node.icon.startsWith('body:')) holder.append(bodyIcon(node.icon.slice(5)));
  else holder.textContent = node.icon;
  return holder;
}

const view = {
  trail: document.querySelector('.trail'),
  up: document.querySelector('.up'),
  said: document.querySelector('.said'),
  saidIcon: document.querySelector('.said-icon'),
  saidText: document.querySelector('.said-text'),
  replay: document.querySelector('.replay'),
  noVoice: document.querySelector('.no-voice'),
  grid: document.querySelector('.choices'),
  quick: document.querySelector('.quick'),
  error: document.querySelector('.menu-error')
};

let menu = null;
let language = document.documentElement.lang === 'en' ? 'en' : 'de';
let path = parsePath(location.hash);
let last = null; // {node, key, other}: what was said last, so it can be repeated and translated
const guard = tapGuard();

function sentence(entry) {
  if (!entry) return text[language].hint;
  if (entry.other) return entry.node?.other?.[language] || text[language].otherSay;
  return entry.node.say[language];
}

function say(entry) {
  last = entry;
  showSaid();
  view.said.classList.remove('just-said');
  void view.said.offsetWidth; // restart the highlight animation
  view.said.classList.add('just-said');
  const attention = entry.node?.tone === 'urgent';
  speak(sentence(entry), language, {attention, onState:speaking => view.said.classList.toggle('speaking', speaking)});
  document.querySelectorAll('[data-key]').forEach(button => button.classList.toggle('spoken', button.dataset.key === entry.key));
}

// Before the first tap: a drawn "tap here" mark.
const TAP_ICON = '<svg class="tap-icon" viewBox="0 0 48 48"><circle cx="24" cy="24" r="6" class="tap-dot"/><circle cx="24" cy="24" r="13"/><circle cx="24" cy="24" r="20" class="tap-ring"/></svg>';
function showSaid() {
  view.saidIcon.replaceChildren();
  if (last?.other) view.saidIcon.textContent = '❓';
  else if (last) view.saidIcon.append(icon(last.node));
  else view.saidIcon.innerHTML = TAP_ICON;
  view.saidText.textContent = sentence(last);
  view.said.classList.toggle('empty', !last);
  view.said.classList.toggle('urgent', last?.node?.tone === 'urgent');
  view.replay.hidden = !last;
}

function tile(node, key, {onSelect, hasMore = false, className = 'tile'}) {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = className;
  button.dataset.key = key;
  if (node?.tone) button.classList.add(`tone-${node.tone}`);
  if (hasMore) button.classList.add('has-more');
  if (last?.key === key) button.classList.add('spoken');
  button.append(node ? icon(node) : plainIcon('❓'));
  const label = document.createElement('span');
  label.className = 'tile-label';
  label.textContent = node ? node.label[language] : text[language].other;
  button.append(label);
  if (hasMore) button.append(plainIcon('›', 'more'));
  button.addEventListener('click', () => { if (guard()) onSelect(); });
  return button;
}

function navigate(next) {
  if (formatPath(next) === formatPath(path)) return;
  path = next;
  history.pushState(null, '', formatPath(path) || location.pathname);
  render();
}

function render() {
  if (!menu) return;
  const t = text[language];
  const chain = resolve(menu, path);
  if (!chain) { path = []; history.replaceState(null, '', location.pathname); return render(); }
  const current = chain.at(-1);
  const items = current ? current.items : menu.items;

  // Trail: home, then one crumb per level, each with its icon so it can be recognised without reading.
  const crumbs = [{label:t.home, icon:'💬', target:[]}, ...chain.map((node, index) => ({node, label:node.label[language], target:path.slice(0, index + 1)}))];
  view.trail.replaceChildren(...crumbs.map((crumb, index) => {
    const item = document.createElement('li');
    const isCurrent = index === crumbs.length - 1;
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'crumb';
    if (isCurrent) button.setAttribute('aria-current', 'page');
    if (index === 0) button.setAttribute('aria-label', t.homeLabel);
    button.append(crumb.node ? icon(crumb.node) : plainIcon(crumb.icon));
    button.append(Object.assign(document.createElement('span'), {className:'crumb-label', textContent:crumb.label}));
    button.addEventListener('click', () => { if (!isCurrent && guard()) navigate(crumb.target); });
    item.append(button);
    return item;
  }));
  view.up.querySelector('.up-label').textContent = t.up;
  view.up.setAttribute('aria-label', path.length ? t.upLabel : t.startLabel);
  view.replay.setAttribute('aria-label', t.replay);
  view.replay.querySelector('.replay-label').textContent = t.replay;
  view.grid.setAttribute('aria-label', t.choices);
  view.quick.setAttribute('aria-label', t.quick);

  const base = path.join('/');
  const tiles = items.map(node => {
    const key = `menu:${base ? `${base}/` : ''}${node.id}`;
    return tile(node, key, {hasMore:Boolean(node.items), onSelect:() => {
      say({node, key});
      if (node.items) navigate([...path, node.id]);
    }});
  });
  if (current) {
    const key = `other:${base}`;
    tiles.push(tile(null, key, {className:'tile tile-other', onSelect:() => say({node:current, key, other:true})}));
  }
  view.grid.replaceChildren(...tiles);
  view.quick.replaceChildren(...menu.quick.map(node => tile(node, `quick:${node.id}`, {className:'quick-button', onSelect:() => say({node, key:`quick:${node.id}`})})));
  showSaid();
  view.noVoice.textContent = t.noVoice;
  view.error.textContent = t.error;
}

view.up.addEventListener('click', () => {
  if (!guard()) return;
  if (path.length) navigate(path.slice(0, -1));
  else location.href = '/holg/';
});
view.replay.addEventListener('click', () => { if (last && guard()) say(last); });
window.addEventListener('popstate', () => { path = parsePath(location.hash); render(); });
document.addEventListener('holg:language', event => { language = event.detail; render(); });

async function load() {
  view.noVoice.hidden = speechAvailable();
  try {
    const response = await fetch('/holg/communicate/menu.json');
    if (!response.ok) throw new Error(`Menu request failed: ${response.status}`);
    const data = await response.json();
    const problems = validate(data);
    if (problems.length) throw new Error(`Invalid menu: ${problems.join('; ')}`);
    menu = data;
    render();
  } catch (error) {
    console.error('Mitteilen menu unavailable', error);
    view.error.textContent = text[language].error;
    view.error.hidden = false;
  }
}
load();
