// Landing page: texts in both languages, the live theme cards and starting the demo.
// Language buttons and the theme picker in the header come from /holg/shell.js.
const text = {
  de: {
    stat1:'Tipps bis zum ganzen Satz', stat2:'Wörter, die man lesen muss', stat3:'Farbwelten zur Wahl', stat4:'Hand reicht für alles',
    marquee:['Bilder statt Text','Mitteilen','Besuche','Was ich kann','Üben','Schach','Sterne','Offline','Eine Hand reicht'],
    navFeatures:'Funktionen', navHow:'So geht’s', navThemes:'Farben', navFaq:'Fragen',
    heroPill:'Für das Leben nach dem Schlaganfall', heroTitle1:'Sagen, was zählt –', heroTitle2:'auch ohne Worte.',
    heroLead:'HOLG ist eine Sammlung ruhiger Apps für Menschen, die nach einem Schlaganfall nicht mehr sprechen oder lesen können – und für alle, die sie begleiten. Bilder statt Text, ein Tipp statt vieler Schritte.',
    ctaDemo:'Demo sofort starten', ctaHow:'So funktioniert’s', heroNote:'Keine Anmeldung · alle Funktionen · nach 24 Stunden gelöscht',
    mockHello:'Hallo, Alex', mockBubble:'„Ich möchte etwas Warmes essen.“',
    forPersonTitle:'Für dich', forPersonText:'Große Bilder, keine Texte zum Lesen, alles mit einer Hand.',
    forFamilyTitle:'Für Familie & Freunde', forFamilyText:'Besuche eintragen, verstehen, was gebraucht wird, zusammen spielen.',
    forCareTitle:'Für Therapie & Pflege', forCareText:'Sehen, was gerade geht – ohne Prüfungsgefühl. Üben zwischen den Terminen.',
    featuresKicker:'Funktionen', featuresTitle:'Alles, was der Tag braucht. Nichts, was ihn schwerer macht.',
    fCommunicate:'Mitteilen', fCommunicateText:'Bild antippen – das Tablet sagt den Satz laut und zeigt ihn groß. Von „Ich habe Hunger“ bis „Ich möchte eine Frikadelle“ in höchstens drei Tipps. Ja, Nein und Hilfe sind immer da.',
    fVisits:'Besuche', fVisitsText:'Wer kommt heute, wer morgen? Familie und Freunde tragen ihre Besuche ein, das Tablet zeigt sie mit Gesicht, Tageszeit und Sonnenstand – ganz ohne Lesen.',
    fSkills:'Was ich kann', fSkillsText:'Ein freundlicher Check aus Bild-Aufgaben: Wörter, Schreibschrift, Zahlen, Buchstaben, Uhr. Ergebnisse als Sterne – und für Angehörige genau genug, um weiterzuhelfen.',
    fPractice:'Üben', fPracticeText:'Buchstaben mit dem Finger nachspuren, in Druck- oder Schreibschrift. Bis zu drei Sterne pro Buchstabe und eine Übersicht, die zeigt, was besser wird.',
    fPlay:'Spielen', fChess:'Schach', fChessText:'Gegen den Computer, mit einer Hand spielbar, drei Stufen. Züge zurücknehmen ist immer erlaubt.',
    fStars:'Sterne', fStarsText:'Ein kleines Weltraum-Spiel, mit einem Finger gesteuert. Für schnelle Augen und gute Laune.',
    tryIt:'Im Demo ausprobieren',
    principlesKicker:'Was HOLG anders macht', principlesTitle:'Gebaut für Hände, Augen und Geduld.',
    p1Title:'Bilder statt Text', p1Text:'Jede Funktion ist ohne Lesen zu finden. Bilder bleiben an ihrem Platz.',
    p2Title:'Ein Tipp sagt es laut', p2Text:'Die Stimme des Geräts spricht sofort – offline, wenn eine deutsche Stimme installiert ist.',
    p3Title:'Große Flächen, eine Hand', p3Text:'Alles ist groß genug für unsichere Finger und mit links wie rechts bedienbar.',
    p4Title:'Kein Prüfungsgefühl', p4Text:'Sterne statt Noten, „Weiß ich nicht“ ist immer erlaubt, kein Urteil auf dem Bildschirm.',
    p5Title:'Läuft auch offline', p5Text:'Als App auf dem Tablet installiert, funktionieren Mitteilen, Üben und Spiele ohne Netz.',
    p6Title:'Eigene Installation', p6Text:'Jede Person bekommt ihre eigene Installation und Datenbank. Kein Werbe-Tracking.',
    howKicker:'So geht’s', howTitle:'In drei Schritten startklar.',
    s1Title:'Einrichten', s1Text:'HOLG auf einem eigenen Server starten, Namen, Sprache und Bereiche festlegen – und auf dem Tablet als App installieren.',
    s2Title:'Kalender & Tablet verbinden', s2Text:'Eine Angehörige legt den Besuchskalender an und koppelt das Tablet mit einem Einmal-Link. Danach öffnet „Besuche“ ihn direkt.',
    s3Title:'Loslegen', s3Text:'Freunde bekommen den Link zum Kalender und tragen sich ein. Auf dem Tablet ist alles nur einen Tipp entfernt.',
    themesKicker:'Farben', themesTitle:'Fünf Stimmungen. Eine tippen, alles passt sich an.',
    themesLead:'Hell und warm, dunkel für den Abend, ruhiges Grün, fröhlich bunt – oder maximaler Kontrast für schwache Augen. Die Wahl gilt auf diesem Gerät für alle HOLG-Seiten.',
    tSand:'Sand', tSandText:'Warm und hell', tNacht:'Nacht', tNachtText:'Dunkel und blendfrei', tWald:'Wald', tWaldText:'Ruhig und grün',
    tKonfetti:'Konfetti', tKonfettiText:'Bunt und fröhlich', tKontrast:'Kontrast', tKontrastText:'Schwarz auf Weiß',
    demoKicker:'Demo', demoTitle:'Probier alles aus. Jetzt gleich.',
    d1:'Ein Beispiel-Kalender mit Anna, Ben, Clara und Deniz', d2:'Alle Bereiche freigeschaltet – auch die Ansicht für Angehörige',
    d3:'Keine Anmeldung, keine E-Mail', d4:'Nach 24 Stunden wird alles gelöscht',
    demoContinue:'Zur laufenden Demo', demoRestart:'Demo neu starten', demoRunning:'Deine Demo läuft.',
    demoStarting:'Demo wird vorbereitet …', demoUnavailable:'Auf dieser Installation ist die Demo ausgeschaltet.',
    demoPaired:'Dieses Gerät ist schon mit einem echten Kalender verbunden. Öffne die Demo bitte in einem privaten Fenster oder auf einem anderen Gerät.',
    demoSignedIn:'Du bist mit einem echten Konto angemeldet. Öffne die Demo bitte in einem privaten Fenster.',
    demoFull:'Gerade laufen sehr viele Demos. Bitte versuche es später noch einmal.',
    demoBusy:'Zu viele Versuche in kurzer Zeit. Bitte warte eine Minute.',
    demoError:'Die Demo konnte nicht gestartet werden. Bitte prüfe die Verbindung.',
    faqKicker:'Fragen', faqTitle:'Gut zu wissen.',
    q1:'Welche Geräte brauche ich?', a1:'Ein Tablet mit aktuellem Browser reicht – Android oder iPad. HOLG lässt sich wie eine App auf den Startbildschirm legen. Für Angehörige genügt das eigene Handy.',
    q2:'Wer sieht die Daten?', a2:'Besuche sehen nur Mitglieder des Kalenders und das gekoppelte Tablet. Ergebnisse aus „Was ich kann“ liegen in der eigenen Datenbank, Übungsergebnisse nur auf dem Tablet. Was bei „Mitteilen“ getippt wird, wird nicht gespeichert.',
    q3:'Kann ich Bilder und Sätze anpassen?', a3:'Ja. Die Bilder und Sätze für „Mitteilen“ stehen in einer Datei, die sich auf Deutsch und Englisch anpassen lässt. Bereiche lassen sich pro Installation ein- und ausblenden.',
    q4:'Ersetzt HOLG eine Therapie?', a4:'Nein. HOLG hilft im Alltag und beim Üben zwischen den Terminen. Was eine Logopädin oder ein Arzt empfiehlt, geht immer vor.',
    q5:'Was passiert mit meiner Demo?', a5:'Die Demo legt einen Beispiel-Kalender an, der nur in diesem Browser sichtbar ist. Mit „Demo beenden“ oder spätestens nach 24 Stunden wird er samt allen Einträgen gelöscht.',
    footer:'HOLG – Schritt für Schritt, in deinem Tempo.', footerApp:'Zur App', footerFamily:'Für Angehörige'
  },
  en: {
    stat1:'taps to a whole sentence', stat2:'words you have to read', stat3:'colour worlds to choose from', stat4:'hand is enough for everything',
    marquee:['Pictures, not text','Communicate','Visits','What I can do','Practise','Chess','Stars','Offline','One hand is enough'],
    navFeatures:'Features', navHow:'How it works', navThemes:'Colours', navFaq:'Questions',
    heroPill:'For life after a stroke', heroTitle1:'Say what matters –', heroTitle2:'even without words.',
    heroLead:'HOLG is a set of calm apps for people who can no longer speak or read after a stroke – and for everyone who supports them. Pictures instead of text, one tap instead of many steps.',
    ctaDemo:'Start the demo now', ctaHow:'How it works', heroNote:'No sign-up · every feature · deleted after 24 hours',
    mockHello:'Hello, Alex', mockBubble:'“I would like something warm to eat.”',
    forPersonTitle:'For you', forPersonText:'Big pictures, nothing to read, everything with one hand.',
    forFamilyTitle:'For family & friends', forFamilyText:'Plan visits, understand what is needed, play together.',
    forCareTitle:'For therapy & care', forCareText:'See what works right now – without it feeling like an exam. Practise between appointments.',
    featuresKicker:'Features', featuresTitle:'Everything the day needs. Nothing that makes it harder.',
    fCommunicate:'Communicate', fCommunicateText:'Tap a picture – the tablet says the sentence aloud and shows it in large letters. From “I’m hungry” to “I’d like a meatball” in three taps at most. Yes, No and Help are always there.',
    fVisits:'Visits', fVisitsText:'Who is coming today, who tomorrow? Family and friends add their visits; the tablet shows them with faces, time of day and the sun’s position – no reading needed.',
    fSkills:'What I can do', fSkillsText:'A friendly check made of picture tasks: words, handwriting, numbers, letters, clocks. Results as stars – and precise enough for family to help.',
    fPractice:'Practise', fPracticeText:'Trace letters with a finger, in print or handwriting. Up to three stars per letter and an overview that shows what is getting better.',
    fPlay:'Play', fChess:'Chess', fChessText:'Against the computer, playable with one hand, three levels. Taking back a move is always allowed.',
    fStars:'Stars', fStarsText:'A small space game steered with one finger. For quick eyes and a good mood.',
    tryIt:'Try it in the demo',
    principlesKicker:'What makes HOLG different', principlesTitle:'Built for hands, eyes and patience.',
    p1Title:'Pictures, not text', p1Text:'Every feature can be found without reading. Pictures stay in their place.',
    p2Title:'One tap says it aloud', p2Text:'The device’s own voice speaks at once – offline, if a voice is installed.',
    p3Title:'Big targets, one hand', p3Text:'Everything is large enough for unsteady fingers and works with the left or right hand.',
    p4Title:'No exam feeling', p4Text:'Stars instead of marks, “I don’t know” is always allowed, no verdict on screen.',
    p5Title:'Works offline too', p5Text:'Installed as an app on the tablet, Communicate, Practise and the games work without a network.',
    p6Title:'Your own installation', p6Text:'Each person gets their own installation and database. No ad tracking.',
    howKicker:'How it works', howTitle:'Ready in three steps.',
    s1Title:'Set up', s1Text:'Start HOLG on your own server, choose name, language and sections – and install it on the tablet as an app.',
    s2Title:'Connect calendar & tablet', s2Text:'A family member creates the visit calendar and pairs the tablet with a one-time link. From then on, Visits opens it directly.',
    s3Title:'Get going', s3Text:'Friends get the calendar link and add their visits. On the tablet, everything is one tap away.',
    themesKicker:'Colours', themesTitle:'Five moods. Tap one and everything follows.',
    themesLead:'Light and warm, dark for the evening, calm green, cheerful and bright – or maximum contrast for weak eyes. The choice applies to all HOLG pages on this device.',
    tSand:'Sand', tSandText:'Warm and light', tNacht:'Night', tNachtText:'Dark and glare-free', tWald:'Forest', tWaldText:'Calm and green',
    tKonfetti:'Confetti', tKonfettiText:'Bright and cheerful', tKontrast:'Contrast', tKontrastText:'Black on white',
    demoKicker:'Demo', demoTitle:'Try everything. Right now.',
    d1:'An example calendar with Anna, Ben, Clara and Deniz', d2:'Every section unlocked – including the family view',
    d3:'No sign-up, no email', d4:'Everything is deleted after 24 hours',
    demoContinue:'Continue the demo', demoRestart:'Restart the demo', demoRunning:'Your demo is running.',
    demoStarting:'Preparing the demo …', demoUnavailable:'The demo is switched off on this installation.',
    demoPaired:'This device is already connected to a real calendar. Please open the demo in a private window or on another device.',
    demoSignedIn:'You are signed in with a real account. Please open the demo in a private window.',
    demoFull:'A lot of demos are running right now. Please try again later.',
    demoBusy:'Too many attempts in a short time. Please wait a minute.',
    demoError:'The demo could not be started. Please check your connection.',
    faqKicker:'Questions', faqTitle:'Good to know.',
    q1:'What devices do I need?', a1:'A tablet with a current browser is enough – Android or iPad. HOLG can be added to the home screen like an app. Family members just use their own phone.',
    q2:'Who can see the data?', a2:'Only members of the calendar and the paired tablet see visits. Results from What I can do stay in your own database, practice results only on the tablet. Nothing tapped in Communicate is stored.',
    q3:'Can I change the pictures and sentences?', a3:'Yes. The pictures and sentences for Communicate live in one file that can be adapted in German and English. Sections can be shown or hidden per installation.',
    q4:'Does HOLG replace therapy?', a4:'No. HOLG helps in everyday life and with practice between appointments. What a speech therapist or doctor recommends always comes first.',
    q5:'What happens to my demo?', a5:'The demo creates an example calendar that only this browser can see. With End demo, or after 24 hours at the latest, it is deleted with everything in it.',
    footer:'HOLG – step by step, at your own pace.', footerApp:'Open the app', footerFamily:'For family'
  }
};

let language = document.documentElement.lang === 'en' ? 'en' : 'de';
let demoState = {available:true, active:false};
const status = document.querySelector('.demo-status');
let statusKey = '';

function translate() {
  const words = text[language];
  document.querySelectorAll('[data-w]').forEach(element => { element.textContent = words[element.dataset.w]; });
  // The band repeats its words twice so it can loop without a gap.
  const band = words.marquee.map(word => `<span>${word}</span><b>✳</b>`).join('');
  document.querySelector('.marquee-track').innerHTML = band + band;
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

// A light that follows the pointer over the feature cards.
document.querySelectorAll('.feature').forEach(card => card.addEventListener('pointermove', event => {
  const box = card.getBoundingClientRect();
  card.style.setProperty('--mx', `${event.clientX - box.left}px`);
  card.style.setProperty('--my', `${event.clientY - box.top}px`);
}));

// Gentle reveal while scrolling (skipped when the device asks for less motion).
if ('IntersectionObserver' in window && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
  const observer = new IntersectionObserver(entries => entries.forEach(entry => {
    if (entry.isIntersecting) { entry.target.classList.add('shown'); observer.unobserve(entry.target); }
  }), {rootMargin:'0px 0px -10% 0px'});
  document.querySelectorAll('.block, .audience, .stats, .demo-panel').forEach(section => { section.classList.add('reveal'); observer.observe(section); });
}

translate();
checkDemo();
