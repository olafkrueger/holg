// Settings: the visitor's own name and photo, which people see in the calendars (Sókn's /api/profile on the same server).
const MESSAGES = {
  de: {loadError:'Profil konnte nicht geladen werden.', nameMissing:'Bitte einen Namen eingeben.', nameSaved:'Name gespeichert.',
    nameError:'Name konnte nicht gespeichert werden.', photoMissing:'Bitte zuerst ein Foto auswählen.', photoSaved:'Foto gespeichert.',
    photoError:'Foto konnte nicht gespeichert werden.', photoRemoved:'Foto entfernt.', removeError:'Foto konnte nicht entfernt werden.',
    photoTooBig:'Bitte ein Bild mit höchstens 10 MB auswählen.', photoUnreadable:'Das Bild konnte nicht verarbeitet werden.'},
  en: {loadError:'The profile could not be loaded.', nameMissing:'Please enter a name.', nameSaved:'Name saved.',
    nameError:'The name could not be saved.', photoMissing:'Please choose a photo first.', photoSaved:'Photo saved.',
    photoError:'The photo could not be saved.', photoRemoved:'Photo removed.', removeError:'The photo could not be removed.',
    photoTooBig:'Please choose an image of at most 10 MB.', photoUnreadable:'The image could not be processed.'}
};
const words = () => MESSAGES[document.documentElement.lang] || MESSAGES.de;

const form = document.querySelector('#profile-form');
const signedOut = document.querySelector('#profile-signed-out');
const message = document.querySelector('#profile-message');
const nameInput = document.querySelector('#profile-name');
const photoInput = document.querySelector('#profile-photo');
const say = key => { message.textContent = words()[key]; };

async function api(path, options = {}) {
  const response = await fetch(path, {credentials:'same-origin', headers:{'content-type':'application/json'}, ...options});
  if (!response.ok) throw new Error(String(response.status));
  return response.json();
}

// Scaled to at most 512 px and stored as a JPEG of under 350 kB, as the server expects.
async function preparePhoto(file) {
  if (!file.type.startsWith('image/') || file.size > 10 * 1024 * 1024) throw new Error(words().photoTooBig);
  const url = URL.createObjectURL(file);
  try {
    const image = new Image();
    image.src = url;
    await image.decode();
    const scale = Math.min(1, 512 / Math.max(image.naturalWidth, image.naturalHeight));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
    canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
    const context = canvas.getContext('2d');
    if (!context) throw new Error(words().photoUnreadable);
    context.fillStyle = '#fff';
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.drawImage(image, 0, 0, canvas.width, canvas.height);
    for (let quality = .85; quality >= .35; quality -= .1) {
      const photo = canvas.toDataURL('image/jpeg', quality);
      if (photo.length <= 349500) return photo;
    }
    throw new Error(words().photoUnreadable);
  } finally { URL.revokeObjectURL(url); }
}

function showProfile(me) {
  const preview = document.querySelector('#profile-photo-preview');
  preview.replaceChildren();
  if (me.avatar) {
    const image = document.createElement('img');
    image.src = `${me.avatar}${me.avatar.includes('?') ? '&' : '?'}v=${Date.now()}`;
    image.alt = '';
    image.referrerPolicy = 'no-referrer';
    preview.append(image);
  } else {
    preview.textContent = (me.name || '?').trim().charAt(0).toUpperCase();
  }
  document.querySelector('#profile-name-preview').textContent = me.name || '';
  nameInput.value = me.name || '';
}

async function load() {
  try {
    const me = await api('/api/me');
    const known = Boolean(me.id);
    form.hidden = !known;
    signedOut.hidden = known;
    if (known) showProfile(me);
  } catch (error) {
    console.warn('Profile unavailable', error);
    say('loadError');
  }
}

form.addEventListener('submit', async event => {
  event.preventDefault();
  const name = nameInput.value.trim();
  if (!name) { say('nameMissing'); return; }
  try { await api('/api/profile', {method:'PUT', body:JSON.stringify({name})}); await load(); say('nameSaved'); }
  catch (error) { console.warn(error); say('nameError'); }
});
document.querySelector('#save-photo').addEventListener('click', async () => {
  const file = photoInput.files[0];
  if (!file) { say('photoMissing'); return; }
  try {
    const photo = await preparePhoto(file);
    await api('/api/profile/photo', {method:'PUT', body:JSON.stringify({photo})});
    photoInput.value = '';
    await load();
    say('photoSaved');
  } catch (error) { console.warn(error); message.textContent = `${words().photoError} ${error.message}`; }
});
document.querySelector('#remove-photo').addEventListener('click', async () => {
  try { await api('/api/profile/photo', {method:'DELETE'}); await load(); say('photoRemoved'); }
  catch (error) { console.warn(error); say('removeError'); }
});
document.addEventListener('holg:language', () => { message.textContent = ''; });

load();
