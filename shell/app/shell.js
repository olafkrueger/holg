const translations = {
  de: {
    eyebrow:'SCHÖN, DASS DU DA BIST', greeting:'Hallo', intro:'Was möchtest du heute machen?',
    heading:'Deine Welt', communicate:'Mitteilen', communicateDescription:'Sagen, was du brauchst und fühlst', communicateLabel:'Mitteilen öffnen',
    visits:'Besuche', visitsDescription:'Wer kommt vorbei?', visitsLabel:'Besuche – Sókn öffnen',
    speaking:'Sprechen', speakingDescription:'Sätze bauen', practice:'Üben', practiceDescription:'Buchstaben nachspuren', practiceLabel:'Üben öffnen',
    practiceEyebrow:'SCHRITT FÜR SCHRITT', practiceIntro:'Was möchtest du üben?', exercisesHeading:'Deine Übungen',
    trace:'Buchstaben', traceDescription:'Mit dem Finger nachspuren', traceLabel:'Buchstaben nachspuren öffnen',
    play:'Spielen', playDescription:'Zeit für Spaß', playLabel:'Spielen öffnen', coming:'Kommt später', open:'Öffnen',
    back:'Zurück', backLabel:'Zurück zum Start', playEyebrow:'ZEIT FÜR SPASS', playIntro:'Was möchtest du spielen?',
    gamesHeading:'Deine Spiele', chess:'Schach', chessDescription:'Ein Spiel zum Nachdenken', chessLabel:'Schach öffnen',
    stars:'Sterne', starsDescription:'Ein Spiel für schnelle Augen', starsLabel:'Sterne öffnen',
    parcels:'Paketzentrale', parcelsDescription:'Ein Spiel zum Sortieren', parcelsLabel:'Paketzentrale öffnen',
    skills:'Was ich kann', skillsDescription:'Lesen · Zahlen · Uhr', skillsLabel:'Was ich kann öffnen',
    skillsEyebrow:'KURZER CHECK', skillsIntro:'Passendes Bild antippen.',
    footer:'Schritt für Schritt, in deinem Tempo.',
    configError:'HOLG konnte nicht geladen werden. Bitte versuche es erneut oder bitte jemanden um Hilfe.',
    themeLabel:'Farben wählen', sand:'Sand', nacht:'Nacht', wald:'Wald', konfetti:'Konfetti', kontrast:'Kontrast',
    about:'Über HOLG', demoNote:'Demo – alles darf ausprobiert werden', demoEnd:'Demo beenden', demoAbout:'Wie funktioniert HOLG?', demoFamily:'Ansicht für Angehörige',
    today:'Heute', tomorrow:'Morgen', clock:'Uhr',
    phrases:[['Ich habe Hunger.','Ja!'],['Ich möchte raus.','Gute Idee.'],['Mir ist kalt.','Ich hole eine Decke.'],['Ich bin müde.','Ruh dich aus.']]
  },
  en: {
    eyebrow:'IT’S GOOD TO SEE YOU', greeting:'Hello', intro:'What would you like to do today?',
    heading:'Your world', communicate:'Communicate', communicateDescription:'Say what you need and how you feel', communicateLabel:'Open Communicate',
    visits:'Visits', visitsDescription:'Who is coming over?', visitsLabel:'Visits – open Sókn',
    speaking:'Talk', speakingDescription:'Build sentences', practice:'Practise', practiceDescription:'Trace letters', practiceLabel:'Open Practise',
    practiceEyebrow:'STEP BY STEP', practiceIntro:'What would you like to practise?', exercisesHeading:'Your exercises',
    trace:'Letters', traceDescription:'Trace them with your finger', traceLabel:'Open letter tracing',
    play:'Play', playDescription:'Time for fun', playLabel:'Open Play', coming:'Coming later', open:'Open',
    back:'Back', backLabel:'Back to start', playEyebrow:'TIME FOR FUN', playIntro:'What would you like to play?',
    gamesHeading:'Your games', chess:'Chess', chessDescription:'A game for thinking', chessLabel:'Open Chess',
    stars:'Stars', starsDescription:'A game for quick eyes', starsLabel:'Open Stars',
    parcels:'Parcel depot', parcelsDescription:'A game for sorting', parcelsLabel:'Open Parcel depot',
    skills:'What I can do', skillsDescription:'Reading · numbers · time', skillsLabel:'Open What I can do',
    skillsEyebrow:'QUICK CHECK', skillsIntro:'Tap the matching picture.',
    footer:'Step by step, at your own pace.',
    configError:'HOLG could not be loaded. Please try again or ask someone for help.',
    themeLabel:'Choose colours', sand:'Sand', nacht:'Night', wald:'Forest', konfetti:'Confetti', kontrast:'Contrast',
    about:'About HOLG', demoNote:'Demo – try anything you like', demoEnd:'End demo', demoAbout:'How does HOLG work?', demoFamily:'Family view',
    today:'Today', tomorrow:'Tomorrow', clock:'',
    phrases:[['I’m hungry.','Yes!'],['I’d like to go out.','Good idea.'],['I’m cold.','I’ll get a blanket.'],['I’m tired.','Have a rest.']]
  }
};

// Swatch colours for the picker: page, card and accent of each theme (see /css/tokens.css).
const SWATCHES = {
  sand:['#f5f0e6','#f8d9cc','#e4572e'], nacht:['#0f1118','#2c3770','#ff8a5c'], wald:['#ecf0e8','#cde3cc','#2b6a4d'],
  konfetti:['#fff5ef','#ffcfbd','#ff3d7f'], kontrast:['#ffffff','#000000','#fff36b']
};
// The palette button opens big swatches; the choice is kept on this device and applies to all HOLG pages.
function addThemePicker() {
  const theme = window.holgTheme;
  const language = document.querySelector('.topbar .language');
  if (!theme || !language) return;
  const wrap = document.createElement('div');
  wrap.className = 'theme-switch';
  wrap.innerHTML = `<button type="button" class="theme-toggle" aria-expanded="false" aria-controls="theme-menu" data-label="themeLabel" aria-label="Farben wählen">
      <svg viewBox="0 0 32 32" aria-hidden="true"><path d="M16 3a13 13 0 0 0 0 26c2 0 3-1.2 3-2.6 0-1.8-1.6-2.4-1.6-4 0-1.5 1.2-2.4 2.8-2.4H24a5 5 0 0 0 5-5C29 8.4 23.2 3 16 3z" fill="var(--holg-tint-sun)" stroke="currentColor" stroke-width="2"/><circle cx="9.5" cy="15" r="2.4" fill="var(--holg-accent)"/><circle cx="13" cy="9" r="2.4" fill="var(--holg-tint-sky-ink)"/><circle cx="20" cy="8.5" r="2.4" fill="var(--holg-tint-sage-ink)"/></svg>
    </button>
    <div class="theme-menu" id="theme-menu" role="group" hidden>${theme.list.map(name => `
      <button type="button" class="swatch" data-theme-choice="${name}" aria-pressed="false">
        <span class="swatch-dot" aria-hidden="true">${SWATCHES[name].map(colour => `<i style="background:${colour}"></i>`).join('')}</span>
        <span data-text="${name}">${name}</span>
      </button>`).join('')}
    </div>`;
  language.before(wrap);
  const toggle = wrap.querySelector('.theme-toggle');
  const menu = wrap.querySelector('.theme-menu');
  const mark = () => wrap.querySelectorAll('[data-theme-choice]').forEach(button => button.setAttribute('aria-pressed', String(button.dataset.themeChoice === theme.get())));
  const open = show => {
    menu.hidden = !show;
    toggle.setAttribute('aria-expanded', String(show));
    if (show) { mark(); menu.querySelector('[aria-pressed="true"]')?.focus(); }
  };
  toggle.addEventListener('click', () => open(menu.hidden));
  menu.addEventListener('click', event => {
    const button = event.target.closest('[data-theme-choice]');
    if (!button) return;
    theme.set(button.dataset.themeChoice);
    mark();
    setTimeout(() => { open(false); toggle.focus(); }, 180);
  });
  document.addEventListener('click', event => { if (!wrap.contains(event.target)) open(false); });
  document.addEventListener('keydown', event => { if (event.key === 'Escape' && !menu.hidden) { open(false); toggle.focus(); } });
}
addThemePicker();

// Every hero panel gets the moving colour light (the start page has it in its markup).
document.querySelectorAll('.intro:not(:has(.aurora))').forEach(intro => intro.insertAdjacentHTML('afterbegin', '<span class="aurora" aria-hidden="true"><i></i><i></i><i></i></span>'));

// Shown on every page while this device runs a demo (the server says so in config.json).
function addDemoBar() {
  if (document.querySelector('.demo-bar')) return;
  const bar = document.createElement('div');
  bar.className = 'demo-bar';
  let family = null;
  try { family = JSON.parse(localStorage.getItem('holg-demo') || 'null')?.visitorUrl; } catch (error) { /* no links saved */ }
  const familyLink = /^\/c\/[A-Za-z0-9_-]+$/.test(family || '')
    ? `<a href="${family}?view=visitor" data-text="demoFamily">Ansicht für Angehörige</a>` : '';
  bar.innerHTML = `<span><span aria-hidden="true">✨</span> <span data-text="demoNote">Demo</span></span>
    <a href="/holg/welcome/" data-text="demoAbout">Wie funktioniert HOLG?</a>
    ${familyLink}
    <button type="button" class="demo-end" data-text="demoEnd">Demo beenden</button>`;
  document.body.prepend(bar);
  bar.querySelector('.demo-end').addEventListener('click', async () => {
    try { await fetch('/api/demo', {method:'DELETE'}); } catch (error) { console.warn('Demo could not be ended on the server', error); }
    try { localStorage.removeItem('holg-demo'); } catch (error) { /* private mode */ }
    location.href = '/holg/welcome/';
  });
  setLanguage(language);
}

let profile = null;
function setLanguage(language) {
  const text = translations[language];
  document.documentElement.lang = language;
  document.querySelectorAll('[data-text]').forEach(element => {
    if (element.dataset.text === 'greeting') {
      element.firstChild.textContent = text.greeting + (profile ? `, ${profile.displayName}` : '') + ' ';
    } else {
      element.textContent = text[element.dataset.text];
    }
  });
  document.querySelectorAll('[data-label]').forEach(element => element.setAttribute('aria-label', text[element.dataset.label]));
  document.querySelectorAll('[data-language]').forEach(button => button.setAttribute('aria-pressed', String(button.dataset.language === language)));
  const visits = document.querySelector('[data-section="visits"]');
  if (visits) visits.href = `/?from=holg&lang=${language}`;
  document.title = document.body.dataset.title ? `${text[document.body.dataset.title]} – HOLG` : 'HOLG';
  document.dispatchEvent(new CustomEvent('holg:language', {detail:language}));
}

let savedLanguage = null;
try { savedLanguage = localStorage.getItem('holg-language'); } catch (error) { console.warn('Language preference unavailable', error); }
let language = ['de','en'].includes(savedLanguage) ? savedLanguage : 'de';
setLanguage(language);
document.querySelectorAll('[data-language]').forEach(button => button.addEventListener('click', () => {
  language = button.dataset.language;
  savedLanguage = language;
  setLanguage(language);
  try { localStorage.setItem('holg-language', language); } catch (error) { console.warn('Language preference could not be saved', error); }
}));

async function loadProfile() {
  try {
    const response = await fetch('/holg/config.json');
    if (!response.ok) throw new Error(`Configuration request failed: ${response.status}`);
    profile = await response.json();
    window.holgTheme?.setDefault(profile.theme || null);
    if (profile.demo) addDemoBar();
    if (!savedLanguage) language = profile.defaultLanguage;
    setLanguage(language);
    const pageSection = document.body.dataset.pageSection;
    if (pageSection && !profile.sections[pageSection]) { location.replace('/holg/'); return; }
    document.querySelectorAll('[data-section]').forEach(card => { card.hidden = !profile.sections[card.dataset.section]; });
  } catch (error) {
    console.error('HOLG configuration unavailable', error);
    const message = document.querySelector('.config-error');
    if (message) message.hidden = false;
  }
}
loadProfile();

// Start page: a large clock, example sentences on Mitteilen, the next visit on Besuche, and cards that tilt towards the pointer.
const calm = matchMedia('(prefers-reduced-motion: reduce)');
const pad = n => String(n).padStart(2, '0');
const dateKey = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

function showClock() {
  const time = document.querySelector('.now-time');
  if (!time) return;
  const now = new Date();
  time.textContent = `${pad(now.getHours())}:${pad(now.getMinutes())}`;
  time.dateTime = now.toISOString();
  document.querySelector('.now-date').textContent = now.toLocaleDateString(language === 'en' ? 'en-GB' : 'de-DE', {weekday:'long', day:'numeric', month:'long'});
}

let phraseIndex = 0;
function showPhrase(animate) {
  const [a, b] = [document.querySelector('.phrase-a'), document.querySelector('.phrase-b')];
  if (!a) return;
  const pair = translations[language].phrases[phraseIndex % translations[language].phrases.length];
  a.textContent = pair[0];
  b.textContent = pair[1];
  if (animate) for (const [element, delay] of [[a, 0], [b, 450]]) {
    element.classList.remove('pop');
    element.style.animationDelay = `${delay}ms`;
    void element.offsetWidth;
    element.classList.add('pop');
  }
}

let nextVisit = null;
async function loadNextVisit() {
  if (!document.querySelector('.next-visit')) return;
  try {
    const device = await fetch('/api/device').then(response => response.ok ? response.json() : null);
    if (!device) return;
    const {visits} = await fetch(`/api/circles/${device.circle.id}/visits`).then(response => response.json());
    const now = new Date(), today = dateKey(now), time = `${pad(now.getHours())}:${pad(now.getMinutes())}`;
    nextVisit = visits.filter(v => v.date > today || (v.date === today && v.end_time >= time))
      .sort((x, y) => (x.date + x.start_time).localeCompare(y.date + y.start_time))[0] || null;
    showNextVisit();
  } catch (error) { console.warn('Next visit unavailable', error); }
}
function showNextVisit() {
  const box = document.querySelector('.next-visit');
  if (!box || !nextVisit) return;
  const words = translations[language];
  const people = nextVisit.people?.length ? nextVisit.people : [{display_name:nextVisit.display_name}];
  const faces = box.querySelector('.next-faces');
  faces.replaceChildren(...people.slice(0, 3).map(person => {
    const face = document.createElement('span');
    face.textContent = (person.display_name || '?').trim().charAt(0).toUpperCase();
    return face;
  }));
  box.querySelector('.next-name').textContent = people.map(person => person.display_name).join(' + ');
  const tomorrow = new Date(); tomorrow.setDate(tomorrow.getDate() + 1);
  const day = nextVisit.date === dateKey(new Date()) ? words.today : nextVisit.date === dateKey(tomorrow) ? words.tomorrow
    : new Date(`${nextVisit.date}T12:00:00`).toLocaleDateString(language === 'en' ? 'en-GB' : 'de-DE', {weekday:'long'});
  box.querySelector('.next-when').textContent = `${day} · ${nextVisit.start_time}${words.clock ? ` ${words.clock}` : ''}`;
  box.hidden = false;
  box.closest('.card')?.classList.add('has-next');
}

function tiltCards() {
  if (!matchMedia('(hover: hover)').matches) return;
  document.querySelectorAll('a.card').forEach(card => {
    card.addEventListener('pointermove', event => {
      const box = card.getBoundingClientRect();
      const x = (event.clientX - box.left) / box.width, y = (event.clientY - box.top) / box.height;
      card.style.setProperty('--mx', `${x * 100}%`);
      card.style.setProperty('--my', `${y * 100}%`);
      if (calm.matches) return;
      card.style.setProperty('--rx', `${(0.5 - y) * 6}deg`);
      card.style.setProperty('--ry', `${(x - 0.5) * 8}deg`);
    });
    card.addEventListener('pointerleave', () => { card.style.setProperty('--rx', '0deg'); card.style.setProperty('--ry', '0deg'); });
  });
}

document.addEventListener('holg:language', () => { showClock(); showPhrase(false); showNextVisit(); });
showClock();
setInterval(showClock, 15_000);
showPhrase(true);
if (document.querySelector('.phrases') && !calm.matches) setInterval(() => { phraseIndex++; showPhrase(true); }, 4200);
loadNextVisit();
tiltCards();

if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('/holg/sw.js').catch(error => console.error('HOLG offline registration failed', error));
}
