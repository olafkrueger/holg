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
    configError:'HOLG konnte nicht geladen werden. Bitte versuche es erneut oder bitte jemanden um Hilfe.'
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
    configError:'HOLG could not be loaded. Please try again or ask someone for help.'
  }
};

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
    if (!savedLanguage) language = profile.defaultLanguage;
    setLanguage(language);
    const pageSection = document.body.dataset.pageSection;
    if (pageSection && !profile.sections[pageSection]) { location.replace('/holg/'); return; }
    document.querySelectorAll('[data-section]').forEach(card => { card.hidden = !profile.sections[card.dataset.section]; });
  } catch (error) {
    console.error('HOLG configuration unavailable', error);
    document.querySelector('.config-error').hidden = false;
  }
}
loadProfile();

if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('/holg/sw.js').catch(error => console.error('HOLG offline registration failed', error));
}
