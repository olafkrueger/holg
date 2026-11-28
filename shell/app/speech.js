// Shared speech output for HOLG sections. Uses the device's own voices, so it also works offline
// when the device has a local voice for the language.
const LOCALES = {de:'de-DE', en:'en-GB'};
const RATE = 0.9;

let voices = [];
function loadVoices() { voices = available() ? speechSynthesis.getVoices() : []; }
if (available()) {
  loadVoices();
  speechSynthesis.addEventListener?.('voiceschanged', loadVoices);
}

export function available() {
  return typeof window !== 'undefined' && 'speechSynthesis' in window && 'SpeechSynthesisUtterance' in window;
}

export function pickVoice(list, language) {
  const locale = LOCALES[language].toLowerCase();
  const matching = list.filter(voice => voice.lang.replace('_', '-').toLowerCase().startsWith(language));
  const score = voice => (voice.lang.replace('_', '-').toLowerCase() === locale ? 2 : 0) + (voice.localService ? 1 : 0);
  return matching.sort((a, b) => score(b) - score(a))[0] || null;
}

let audio = null;
function chime() {
  try {
    audio ||= new (window.AudioContext || window.webkitAudioContext)();
    const now = audio.currentTime;
    [880, 660].forEach((frequency, index) => {
      const tone = audio.createOscillator();
      const gain = audio.createGain();
      tone.frequency.value = frequency;
      gain.gain.setValueAtTime(0.0001, now + index * 0.22);
      gain.gain.exponentialRampToValueAtTime(0.4, now + index * 0.22 + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + index * 0.22 + 0.2);
      tone.connect(gain).connect(audio.destination);
      tone.start(now + index * 0.22);
      tone.stop(now + index * 0.22 + 0.21);
    });
    return 450;
  } catch (error) {
    console.warn('Attention chime unavailable', error);
    return 0;
  }
}

let pending = null;
// Speaks text in the given HOLG language ('de' or 'en'). With attention, a short chime plays first.
// Returns false when the device cannot speak. onState(true/false) reports when speech starts and ends.
export function speak(text, language, {attention = false, onState = () => {}} = {}) {
  clearTimeout(pending);
  if (!available()) return false;
  speechSynthesis.cancel();
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.lang = LOCALES[language] || LOCALES.de;
  utterance.rate = RATE;
  const voice = pickVoice(voices, language);
  if (voice) utterance.voice = voice;
  utterance.onstart = () => onState(true);
  utterance.onend = () => onState(false);
  utterance.onerror = event => { if (event.error !== 'interrupted' && event.error !== 'canceled') console.warn('Speech failed', event.error); onState(false); };
  pending = setTimeout(() => speechSynthesis.speak(utterance), attention ? chime() : 0);
  return true;
}

// Ignores repeated activations within the given time, so a tremor or double tap does not speak twice.
export function tapGuard(milliseconds = 700, now = () => performance.now()) {
  let last = -Infinity;
  return () => {
    const time = now();
    if (time - last < milliseconds) return false;
    last = time;
    return true;
  };
}
