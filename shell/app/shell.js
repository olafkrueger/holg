const translations = {
  de: {
    home:'Start', navLabel:'Bereiche', homeLabel:'Zum Start', menuLabel:'Menü',
    eyebrow:'Schön, dass du da bist', greeting:'Hallo', intro:'Was möchtest du heute machen?',
    heading:'Deine Welt', communicate:'Mitteilen', communicateDescription:'Sagen, was du brauchst und fühlst', communicateLabel:'Mitteilen öffnen',
    visits:'Besuche', visitsDescription:'Wer kommt vorbei?', visitsLabel:'Besuche – Sókn öffnen',
    speaking:'Sprechen', speakingDescription:'Sätze bauen', practice:'Üben', practiceDescription:'Buchstaben nachspuren', practiceLabel:'Üben öffnen',
    practiceEyebrow:'Schritt für Schritt', practiceIntro:'Was möchtest du üben?', exercisesHeading:'Deine Übungen',
    trace:'Buchstaben', traceDescription:'Mit dem Finger nachspuren', traceLabel:'Buchstaben nachspuren öffnen',
    play:'Spielen', playDescription:'Zeit für Spaß', playLabel:'Spielen öffnen', coming:'Kommt später', open:'Öffnen',
    back:'Zurück', backLabel:'Zurück zum Start', playEyebrow:'Zeit für Spaß', playIntro:'Was möchtest du spielen?',
    gamesHeading:'Deine Spiele', chess:'Schach', chessDescription:'Ein Spiel zum Nachdenken', chessLabel:'Schach öffnen',
    stars:'Sterne', starsDescription:'Ein Spiel für schnelle Augen', starsLabel:'Sterne öffnen',
    parcels:'Paketzentrale', parcelsDescription:'Ein Spiel zum Sortieren', parcelsLabel:'Paketzentrale öffnen',
    skills:'Test', skillsDescription:'Lesen · Zahlen · Uhr', skillsLabel:'Test öffnen',
    settings:'Einstellungen', profileTitle:'Mein Profil', profileNote:'Name und Foto sehen die Menschen in deinen Kalendern.',
    profileSignedOut:'Öffne zuerst deinen Kalender-Link. Danach kannst du hier Name und Foto ändern.', profileName:'Name',
    profileSaveName:'Name speichern', profilePhoto:'Foto auswählen', profileSavePhoto:'Foto speichern', profileRemovePhoto:'Foto entfernen',
    skillsEyebrow:'Kurzer Check', skillsIntro:'Passendes Bild antippen.',
    footer:'Schritt für Schritt, in deinem Tempo.',
    configError:'HOLG konnte nicht geladen werden. Bitte versuche es erneut oder bitte jemanden um Hilfe.',
    themeLabel:'Farben wählen', sand:'Sand', nacht:'Nacht', wald:'Wald', konfetti:'Konfetti', kontrast:'Kontrast',
    about:'Über HOLG', demoNote:'Demo – alles darf ausprobiert werden', demoEnd:'Demo beenden', demoAbout:'Wie funktioniert HOLG?', demoFamily:'Ansicht für Angehörige',
    today:'Heute', tomorrow:'Morgen', clock:'Uhr'
  },
  en: {
    home:'Home', navLabel:'Sections', homeLabel:'Go to start', menuLabel:'Menu',
    eyebrow:'Good to see you', greeting:'Hello', intro:'What would you like to do today?',
    heading:'Your world', communicate:'Communicate', communicateDescription:'Say what you need and how you feel', communicateLabel:'Open Communicate',
    visits:'Visits', visitsDescription:'Who is coming over?', visitsLabel:'Visits – open Sókn',
    speaking:'Talk', speakingDescription:'Build sentences', practice:'Practise', practiceDescription:'Trace letters', practiceLabel:'Open Practise',
    practiceEyebrow:'Step by step', practiceIntro:'What would you like to practise?', exercisesHeading:'Your exercises',
    trace:'Letters', traceDescription:'Trace them with your finger', traceLabel:'Open letter tracing',
    play:'Play', playDescription:'Time for fun', playLabel:'Open Play', coming:'Coming later', open:'Open',
    back:'Back', backLabel:'Back to start', playEyebrow:'Time for fun', playIntro:'What would you like to play?',
    gamesHeading:'Your games', chess:'Chess', chessDescription:'A game for thinking', chessLabel:'Open Chess',
    stars:'Stars', starsDescription:'A game for quick eyes', starsLabel:'Open Stars',
    parcels:'Parcel depot', parcelsDescription:'A game for sorting', parcelsLabel:'Open Parcel depot',
    skills:'Test', skillsDescription:'Reading · numbers · time', skillsLabel:'Open the test',
    settings:'Settings', profileTitle:'My profile', profileNote:'People in your calendars see this name and photo.',
    profileSignedOut:'Open your calendar link first. Then you can change your name and photo here.', profileName:'Name',
    profileSaveName:'Save name', profilePhoto:'Choose a photo', profileSavePhoto:'Save photo', profileRemovePhoto:'Remove photo',
    skillsEyebrow:'Quick check', skillsIntro:'Tap the matching picture.',
    footer:'Step by step, at your own pace.',
    configError:'HOLG could not be loaded. Please try again or ask someone for help.',
    themeLabel:'Choose colours', sand:'Sand', nacht:'Night', wald:'Forest', konfetti:'Confetti', kontrast:'Contrast',
    about:'About HOLG', demoNote:'Demo – try anything you like', demoEnd:'End demo', demoAbout:'How does HOLG work?', demoFamily:'Family view',
    today:'Today', tomorrow:'Tomorrow', clock:''
  }
};

// Swatch colours for the picker: page, card and accent of each theme (see /css/tokens.css).
const SWATCHES = {
  sand:['#f6f5f1','#d3ecef','#1a8597'], nacht:['#0d0f12','#143a41','#5cc6d6'], wald:['#ecf0e8','#cde3cc','#2b6a4d'],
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

// Navigation between the sections (Material 3): on wide screens a rail on the left that the menu button opens to show
// icon and name side by side, remembered on this device; on narrow ones a tab bar at the bottom (shell.css).
// Always visible, so nothing has to be found in a hidden menu. Sections the installation hides are hidden here too.
const LOGO = '<svg viewBox="18 13 100 100" fill="none" stroke="currentColor" stroke-width="9" stroke-linecap="round" aria-hidden="true"><path d="M78 31.2A34 34 0 1 0 78 88.8"/><path d="M34 82 24 102 48 92Z" fill="currentColor" stroke-width="4" stroke-linejoin="round"/><path d="M73.8 48.4a18 18 0 0 1 0 23.2M88.2 41a34 34 0 0 1 0 38M98.3 27.9a50 50 0 0 1 0 64.2"/></svg>';
const NAV_ICONS = {
  home:'<path d="M4 11.5 12 4.5l8 7V20a1 1 0 0 1-1 1h-4.5v-6h-5v6H5a1 1 0 0 1-1-1z"/>',
  communicate:'<path d="M4.5 5h15a1.5 1.5 0 0 1 1.5 1.5v9a1.5 1.5 0 0 1-1.5 1.5H11l-5 4v-4H4.5A1.5 1.5 0 0 1 3 15.5v-9A1.5 1.5 0 0 1 4.5 5z"/><path d="M8 11h.01M12 11h.01M16 11h.01"/>',
  visits:'<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M3 10h18M8 3v4M16 3v4"/><circle cx="12" cy="14.5" r="1.8"/><path d="M8.5 19c.8-1.6 2-2.3 3.5-2.3s2.7.7 3.5 2.3"/>',
  skills:'<rect x="4.5" y="4.5" width="15" height="17" rx="2.5"/><rect x="9" y="2.5" width="6" height="4" rx="1.5"/><path d="m8.5 13.5 2.5 2.5 4.5-5"/>',
  practice:'<path d="M4 20 9 5h1.5l5 15M6.3 14h7.4"/><path d="m16.5 20.5 4-4 1.5 1.5-4 4h-1.5z"/>',
  settings:'<circle cx="12" cy="12" r="3"/><path d="M12 2.8v2.4M12 18.8v2.4M2.8 12h2.4M18.8 12h2.4M5.5 5.5l1.7 1.7M16.8 16.8l1.7 1.7M5.5 18.5l1.7-1.7M16.8 7.2l1.7-1.7"/><circle cx="12" cy="12" r="6.5"/>',
  play:'<path d="M7.5 8h9a4.5 4.5 0 0 1 4.4 3.6l.8 4.2a2.6 2.6 0 0 1-4.5 2.2L15.5 16h-7l-1.7 2a2.6 2.6 0 0 1-4.5-2.2l.8-4.2A4.5 4.5 0 0 1 7.5 8z"/><path d="M8 10.5v3.5M6.25 12.25h3.5M16 11h.01M17.8 13.2h.01"/>'
};
function addNavigation() {
  if (document.body.classList.contains('welcome-page')) return;
  const here = document.body.dataset.navItem || document.body.dataset.pageSection || (location.pathname.replace(/\/+$/, '/') === '/holg/' ? 'home' : '');
  const items = [['home','/holg/',null],['communicate','/holg/communicate/','communicate'],['visits','/?from=holg','visits'],
    ['skills','/holg/skills/','skills'],['practice','/holg/practice/','practice'],['play','/holg/play/','play'],['settings','/holg/settings/',null]];
  const nav = document.createElement('nav');
  nav.className = 'app-nav';
  nav.setAttribute('data-label', 'navLabel');
  nav.innerHTML = `<button type="button" class="app-nav-toggle" aria-expanded="false" data-label="menuLabel" aria-label="Menü"><svg viewBox="0 0 24 24" aria-hidden="true"><path class="when-closed" d="M4 7h16M4 12h16M4 17h16"/><path class="when-open" d="M4 7h11M4 12h8M4 17h11M20 9l-3 3 3 3"/></svg></button>
    <a class="app-nav-brand" href="/holg/" data-label="homeLabel" aria-label="HOLG Start"><span class="app-nav-logo">${LOGO}</span><span class="app-nav-name" aria-hidden="true">hølg</span></a>
    <ul>${items.map(([key, href, section]) => `<li data-nav="${key}"${section ? ` data-section="${section}" hidden` : ''}>
      <a href="${href}"${key === here ? ' aria-current="page"' : ''}${key === 'visits' ? ' data-visits-link' : ''}>
        <span class="app-nav-icon"><svg viewBox="0 0 24 24" aria-hidden="true">${NAV_ICONS[key]}</svg></span>
        <span class="app-nav-label" data-text="${key}">${key}</span>
      </a></li>`).join('')}</ul>`;
  const scrim = document.createElement('div');
  scrim.className = 'app-nav-scrim';
  document.body.prepend(nav, scrim);
  document.body.classList.add('has-nav');
  const toggle = nav.querySelector('.app-nav-toggle');
  const wide = matchMedia('(min-width:1200px)');
  let remembered = false;
  try { remembered = localStorage.getItem('holg-nav-expanded') === '1'; } catch (error) { /* private mode */ }
  const expand = (open, remember = true) => {
    document.body.classList.toggle('nav-expanded', open);
    toggle.setAttribute('aria-expanded', String(open));
    if (remember && wide.matches) {
      remembered = open;
      try { localStorage.setItem('holg-nav-expanded', open ? '1' : '0'); } catch (error) { /* private mode */ }
    }
  };
  expand(wide.matches && remembered, false);
  toggle.addEventListener('click', () => expand(!document.body.classList.contains('nav-expanded')));
  scrim.addEventListener('click', () => expand(false, false));
  wide.addEventListener('change', () => expand(wide.matches && remembered, false));
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && !wide.matches && document.body.classList.contains('nav-expanded')) { expand(false, false); toggle.focus(); }
  });
}
addNavigation();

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
  document.querySelectorAll('a[data-section="visits"], [data-visits-link]').forEach(link => { link.href = `/?from=holg&lang=${language}`; });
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

// Start page: the clock and date, and the next visit on Besuche.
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

document.addEventListener('holg:language', () => { showClock(); showNextVisit(); });
showClock();
setInterval(showClock, 15_000);
loadNextVisit();

if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('/holg/sw.js').catch(error => console.error('HOLG offline registration failed', error));
}
