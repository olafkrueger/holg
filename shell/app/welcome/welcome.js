// Landing page: texts in both languages, saying the name aloud, the live theme cards and starting the demo.
// Language buttons and the theme picker in the header come from /holg/shell.js.
const text = {
  de: {
    sayLabel:'Aussprache anhören',
    navFeatures:'Funktionen', navHow:'Einrichtung', navThemes:'Farben', navFaq:'Fragen',
    heroPill:'Läuft im Browser auf jedem Tablet', heroTitle1:'Apps für Menschen mit', heroTitle2:'Sprach- und Leseschwierigkeiten.',
    heroLead:'HOLG wird mit Bildern bedient, nicht mit Text. Ein Bild antippen, und das Tablet spricht den Satz aus. Angehörige planen Besuche über ihr eigenes Handy.',
    ctaDemo:'Demo starten', ctaHow:'So funktioniert es', heroNote:'Ohne Anmeldung. Die Demo wird nach 24 Stunden gelöscht.',
    forPersonTitle:'Betroffene', forPersonText:'Große Bilder, kein Text zum Lesen, mit einer Hand bedienbar.',
    forFamilyTitle:'Angehörige', forFamilyText:'Besuche eintragen und sehen, was gebraucht wird.',
    forCareTitle:'Therapie und Pflege', forCareText:'Sehen, was die Person kann, und zwischen den Terminen üben.',
    featuresKicker:'Funktionen', featuresTitle:'Was HOLG enthält',
    fCommunicate:'Mitteilen', fCommunicateText:'Ein Bild antippen: Das Tablet spricht den Satz laut aus und zeigt ihn groß an. Höchstens drei Tipps bis zum genauen Satz. Ja, Nein und Hilfe sind immer sichtbar.',
    fVisits:'Besuche', fVisitsText:'Angehörige und Freunde tragen ihre Besuche ein. Das Tablet zeigt, wer wann kommt, mit Foto und Tageszeit statt Text.',
    fSkills:'Test', fSkillsText:'Ein Test mit Bildaufgaben zu Wörtern, Schreibschrift, Zahlen, Buchstaben und Uhrzeit. Zeigt, was die Person lesen und erkennen kann.',
    fPractice:'Üben', fPracticeText:'Buchstaben mit dem Finger nachfahren, in Druck- oder Schreibschrift. Jeder Versuch wird bewertet und auf dem Tablet gespeichert.',
    fPlay:'Spielen', fChess:'Schach', fChessText:'Schach gegen den Computer, mit einer Hand spielbar, in drei Stufen.',
    fStars:'Sterne', fStarsText:'Ein Weltraum-Spiel, das mit einem Finger gesteuert wird.',
    tryIt:'In der Demo öffnen',
    principlesKicker:'Grundsätze', principlesTitle:'Wie HOLG gebaut ist',
    p1Title:'Kein Text zum Lesen', p1Text:'Alle Funktionen sind über Bilder erreichbar. Bilder bleiben immer an derselben Stelle.',
    p2Title:'Sprachausgabe', p2Text:'Das Tablet spricht mit seiner eigenen Stimme, auch offline, wenn eine deutsche Stimme installiert ist.',
    p3Title:'Große Schaltflächen', p3Text:'Alles ist mit einer Hand bedienbar, mit links wie mit rechts.',
    p4Title:'Keine Noten', p4Text:'Ergebnisse erscheinen als Sterne. „Weiß ich nicht“ ist immer eine erlaubte Antwort.',
    p5Title:'Offline nutzbar', p5Text:'Als App installiert funktionieren Mitteilen, Üben und die Spiele ohne Internet.',
    p6Title:'Eigene Installation', p6Text:'Jede Person bekommt eine eigene Installation mit eigener Datenbank. Kein Tracking.',
    howKicker:'Einrichtung', howTitle:'In drei Schritten einrichten',
    s1Title:'Installieren', s1Text:'HOLG auf einem eigenen Server starten, Name, Sprache und Bereiche festlegen und auf dem Tablet als App installieren.',
    s2Title:'Tablet koppeln', s2Text:'Ein Angehöriger legt den Besuchskalender an und verbindet das Tablet über einen Einmal-Link.',
    s3Title:'Freunde einladen', s3Text:'Familie und Freunde bekommen den Link zum Kalender und tragen ihre Besuche ein.',
    themesKicker:'Farben', themesTitle:'Fünf Farbschemata',
    themesLead:'Hell, dunkel, grün, bunt oder hoher Kontrast für schlechtes Sehen. Die Auswahl gilt für alle HOLG-Seiten auf diesem Gerät.',
    tSand:'Sand', tSandText:'Hell und warm', tNacht:'Nacht', tNachtText:'Dunkel', tWald:'Wald', tWaldText:'Grün',
    tKonfetti:'Konfetti', tKonfettiText:'Bunt', tKontrast:'Kontrast', tKontrastText:'Schwarz auf Weiß',
    demoKicker:'Demo', demoTitle:'HOLG ausprobieren',
    d1:'Beispiel-Kalender mit vier Besuchern', d2:'Alle Bereiche freigeschaltet, auch die Ansicht für Angehörige',
    d3:'Keine Anmeldung, keine E-Mail-Adresse', d4:'Wird nach 24 Stunden automatisch gelöscht',
    demoContinue:'Zur laufenden Demo', demoRestart:'Demo neu starten', demoRunning:'Deine Demo läuft.',
    demoStarting:'Demo wird vorbereitet …', demoUnavailable:'Auf dieser Installation ist die Demo ausgeschaltet.',
    demoPaired:'Dieses Gerät ist schon mit einem echten Kalender verbunden. Öffne die Demo bitte in einem privaten Fenster oder auf einem anderen Gerät.',
    demoSignedIn:'Du bist mit einem echten Konto angemeldet. Öffne die Demo bitte in einem privaten Fenster.',
    demoFull:'Gerade laufen sehr viele Demos. Bitte versuche es später noch einmal.',
    demoBusy:'Zu viele Versuche in kurzer Zeit. Bitte warte eine Minute.',
    demoError:'Die Demo konnte nicht gestartet werden. Bitte prüfe die Verbindung.',
    faqKicker:'Fragen', faqTitle:'Häufige Fragen',
    q1:'Welche Geräte brauche ich?', a1:'Ein Tablet mit aktuellem Browser, Android oder iPad. HOLG lässt sich wie eine App auf den Startbildschirm legen. Angehörige nutzen ihr eigenes Handy.',
    q2:'Wer sieht die Daten?', a2:'Besuche sehen nur Mitglieder des Kalenders und das gekoppelte Tablet. Testergebnisse liegen in der eigenen Datenbank, Übungsergebnisse nur auf dem Tablet. Was bei „Mitteilen“ getippt wird, wird nicht gespeichert.',
    q3:'Kann ich Bilder und Sätze anpassen?', a3:'Ja. Bilder und Sätze für „Mitteilen“ stehen in einer Datei, auf Deutsch und Englisch. Bereiche lassen sich pro Installation ein- und ausblenden.',
    q4:'Ersetzt HOLG eine Therapie?', a4:'Nein. HOLG unterstützt im Alltag und beim Üben zwischen den Terminen. Empfehlungen aus Logopädie und Medizin gehen vor.',
    q5:'Was passiert mit meiner Demo?', a5:'Die Demo legt einen Beispiel-Kalender an, der nur in diesem Browser sichtbar ist. Er wird mit „Demo beenden“ oder nach 24 Stunden gelöscht.',
    footer:'HOLG – Apps für Menschen mit Sprach- und Leseschwierigkeiten.', footerApp:'Zur App', footerFamily:'Für Angehörige'
  },
  en: {
    sayLabel:'Listen to the pronunciation',
    navFeatures:'Features', navHow:'Setup', navThemes:'Colours', navFaq:'Questions',
    heroPill:'Runs in the browser on any tablet', heroTitle1:'Apps for people with', heroTitle2:'speech and reading difficulties.',
    heroLead:'HOLG is used with pictures, not text. Tap a picture and the tablet says the sentence aloud. Family members plan visits on their own phone.',
    ctaDemo:'Start the demo', ctaHow:'How it works', heroNote:'No sign-up. The demo is deleted after 24 hours.',
    forPersonTitle:'People affected', forPersonText:'Large pictures, nothing to read, usable with one hand.',
    forFamilyTitle:'Family', forFamilyText:'Add visits and see what is needed.',
    forCareTitle:'Therapy and care', forCareText:'See what the person can do, and practise between appointments.',
    featuresKicker:'Features', featuresTitle:'What HOLG includes',
    fCommunicate:'Communicate', fCommunicateText:'Tap a picture: the tablet says the sentence aloud and shows it in large letters. At most three taps to the exact sentence. Yes, No and Help are always visible.',
    fVisits:'Visits', fVisitsText:'Family and friends add their visits. The tablet shows who is coming when, with a photo and time of day instead of text.',
    fSkills:'Test', fSkillsText:'A test with picture tasks on words, handwriting, numbers, letters and clock times. Shows what the person can read and recognise.',
    fPractice:'Practise', fPracticeText:'Trace letters with a finger, in print or handwriting. Every attempt is scored and saved on the tablet.',
    fPlay:'Play', fChess:'Chess', fChessText:'Chess against the computer, playable with one hand, in three levels.',
    fStars:'Stars', fStarsText:'A space game steered with one finger.',
    tryIt:'Open in the demo',
    principlesKicker:'Principles', principlesTitle:'How HOLG is built',
    p1Title:'Nothing to read', p1Text:'Every feature can be reached through pictures. Pictures always stay in the same place.',
    p2Title:'Speech output', p2Text:'The tablet speaks with its own voice, offline too if a voice is installed.',
    p3Title:'Large buttons', p3Text:'Everything works with one hand, left or right.',
    p4Title:'No marks', p4Text:'Results appear as stars. “I don’t know” is always an allowed answer.',
    p5Title:'Works offline', p5Text:'Installed as an app, Communicate, Practise and the games work without internet.',
    p6Title:'Own installation', p6Text:'Each person gets their own installation with its own database. No tracking.',
    howKicker:'Setup', howTitle:'Set up in three steps',
    s1Title:'Install', s1Text:'Start HOLG on your own server, set name, language and sections, and install it on the tablet as an app.',
    s2Title:'Pair the tablet', s2Text:'A family member creates the visit calendar and connects the tablet with a one-time link.',
    s3Title:'Invite friends', s3Text:'Family and friends get the calendar link and add their visits.',
    themesKicker:'Colours', themesTitle:'Five colour schemes',
    themesLead:'Light, dark, green, colourful or high contrast for poor eyesight. The choice applies to all HOLG pages on this device.',
    tSand:'Sand', tSandText:'Light and warm', tNacht:'Night', tNachtText:'Dark', tWald:'Forest', tWaldText:'Green',
    tKonfetti:'Confetti', tKonfettiText:'Colourful', tKontrast:'Contrast', tKontrastText:'Black on white',
    demoKicker:'Demo', demoTitle:'Try HOLG',
    d1:'Example calendar with four visitors', d2:'Every section unlocked, including the family view',
    d3:'No sign-up, no email address', d4:'Deleted automatically after 24 hours',
    demoContinue:'Continue the demo', demoRestart:'Restart the demo', demoRunning:'Your demo is running.',
    demoStarting:'Preparing the demo …', demoUnavailable:'The demo is switched off on this installation.',
    demoPaired:'This device is already connected to a real calendar. Please open the demo in a private window or on another device.',
    demoSignedIn:'You are signed in with a real account. Please open the demo in a private window.',
    demoFull:'A lot of demos are running right now. Please try again later.',
    demoBusy:'Too many attempts in a short time. Please wait a minute.',
    demoError:'The demo could not be started. Please check your connection.',
    faqKicker:'Questions', faqTitle:'Frequently asked questions',
    q1:'What devices do I need?', a1:'A tablet with a current browser, Android or iPad. HOLG can be added to the home screen like an app. Family members use their own phone.',
    q2:'Who can see the data?', a2:'Only members of the calendar and the paired tablet see visits. Test results stay in your own database, practice results only on the tablet. Nothing tapped in Communicate is stored.',
    q3:'Can I change the pictures and sentences?', a3:'Yes. The pictures and sentences for Communicate are in one file, in German and English. Sections can be shown or hidden per installation.',
    q4:'Does HOLG replace therapy?', a4:'No. HOLG supports everyday life and practice between appointments. Advice from speech therapists and doctors comes first.',
    q5:'What happens to my demo?', a5:'The demo creates an example calendar that only this browser can see. It is deleted with End demo or after 24 hours.',
    footer:'HOLG – apps for people with speech and reading difficulties.', footerApp:'Open the app', footerFamily:'For family'
  }
};

let language = document.documentElement.lang === 'en' ? 'en' : 'de';
let demoState = {available:true, active:false};
const status = document.querySelector('.demo-status');
let statusKey = '';

function translate() {
  const words = text[language];
  document.querySelectorAll('[data-w]').forEach(element => { element.textContent = words[element.dataset.w]; });
  document.querySelectorAll('[data-wl]').forEach(element => element.setAttribute('aria-label', words[element.dataset.wl]));
  showDemoState();
}
document.addEventListener('holg:language', event => { language = event.detail === 'en' ? 'en' : 'de'; translate(); });

function say(key) { statusKey = key; status.textContent = key ? text[language][key] : ''; }

function showDemoState() {
  const words = text[language];
  document.querySelectorAll('[data-demo-start]').forEach(button => {
    button.disabled = !demoState.available;
    button.textContent = demoState.active ? words.demoRestart : words.ctaDemo;
  });
  document.querySelector('.demo-continue').hidden = !demoState.active;
  if (!demoState.available) say('demoUnavailable');
  else if (demoState.active && (!statusKey || statusKey === 'demoUnavailable')) say('demoRunning');
  else if (statusKey) say(statusKey);
}

async function checkDemo() {
  try {
    const response = await fetch('/api/demo', {cache:'no-store'});
    if (response.ok) demoState = await response.json();
  } catch (error) { console.warn('Demo status unavailable', error); }
  showDemoState();
}

async function startDemo(target = '/holg/') {
  const buttons = document.querySelectorAll('[data-demo-start]');
  buttons.forEach(button => { button.disabled = true; });
  say('demoStarting');
  try {
    const response = await fetch('/api/demo', {method:'POST', headers:{'content-type':'application/json'}, body:JSON.stringify({language})});
    const body = await response.json().catch(() => ({}));
    if (!response.ok) {
      const keys = {device_paired:'demoPaired', signed_in:'demoSignedIn', demo_full:'demoFull', demo_unavailable:'demoUnavailable'};
      say(response.status === 429 ? 'demoBusy' : keys[body.error] || 'demoError');
      buttons.forEach(button => { button.disabled = body.error === 'demo_unavailable'; });
      return;
    }
    try { localStorage.setItem('holg-demo', JSON.stringify({visitorUrl:body.visitorUrl, adminUrl:body.adminUrl})); } catch (error) { /* private mode */ }
    location.href = target;
  } catch (error) {
    console.error('Demo could not be started', error);
    say('demoError');
    buttons.forEach(button => { button.disabled = false; });
  }
}

document.querySelectorAll('[data-demo-start]').forEach(button => button.addEventListener('click', () => startDemo()));
// "Try it" links open that part of the demo, starting a demo first when none is running.
document.querySelectorAll('[data-demo-target]').forEach(link => link.addEventListener('click', event => {
  if (demoState.active || !demoState.available) return;
  event.preventDefault();
  startDemo(link.getAttribute('href'));
}));

// Theme cards apply the theme straight away.
function markThemes() {
  const current = window.holgTheme?.get();
  document.querySelectorAll('[data-pick-theme]').forEach(card => card.setAttribute('aria-pressed', String(card.dataset.pickTheme === current)));
}
document.querySelectorAll('[data-pick-theme]').forEach(card => card.addEventListener('click', () => { window.holgTheme?.set(card.dataset.pickTheme); markThemes(); }));
document.addEventListener('holg:theme', markThemes);
markThemes();

// The speaker next to /hœlɡ/ says the name with the device's own voice; hidden where there is no voice.
const sayButton = document.querySelector('[data-say]');
if (sayButton && 'speechSynthesis' in window) {
  sayButton.hidden = false;
  sayButton.addEventListener('click', () => {
    speechSynthesis.cancel();
    const name = new SpeechSynthesisUtterance('Hölg');
    name.lang = 'de-DE';
    name.rate = 0.8;
    const voice = speechSynthesis.getVoices().find(item => item.lang?.toLowerCase().startsWith('de'));
    if (voice) name.voice = voice;
    sayButton.classList.add('speaking');
    name.onend = name.onerror = () => sayButton.classList.remove('speaking');
    speechSynthesis.speak(name);
  });
}

// Gentle reveal while scrolling (skipped when the device asks for less motion).
if ('IntersectionObserver' in window && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
  const observer = new IntersectionObserver(entries => entries.forEach(entry => {
    if (entry.isIntersecting) { entry.target.classList.add('shown'); observer.unobserve(entry.target); }
  }), {rootMargin:'0px 0px -10% 0px'});
  document.querySelectorAll('.block, .audience, .demo-panel').forEach(section => { section.classList.add('reveal'); observer.observe(section); });
}

translate();
checkDemo();
