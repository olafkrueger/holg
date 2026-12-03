function escapeHtml(value = '') {
  return String(value).replace(/[&<>"']/g, char => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  })[char]);
}

export function localDate(date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

export function shiftDate(date, days) {
  const d = new Date(`${date}T12:00:00`);
  d.setDate(d.getDate() + days);
  return localDate(d);
}

export function horizonDates(today, selected) {
  const base = selected < shiftDate(today, -7) || selected > shiftDate(today, 13) ? selected : today;
  const dates = Array.from({length:21}, (_, i) => shiftDate(base, i - 7));
  // Today is an ordinary day in the row, in date order; it is kept even when a distant day is shown.
  return [...new Set([today, ...dates])].sort();
}

function minutes(time) {
  if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(time || '')) return null;
  return Number(time.slice(0, 2)) * 60 + Number(time.slice(3, 5));
}

export function isValidTimeRange(start, end) {
  const startMinutes = minutes(start);
  const endMinutes = minutes(end);
  return startMinutes !== null && endMinutes !== null &&
    startMinutes % 30 === 0 && endMinutes % 30 === 0 && endMinutes > startMinutes;
}

export function upcomingVisits(visits, now = new Date()) {
  const today = localDate(now);
  const currentMinute = now.getHours() * 60 + now.getMinutes();
  return [...visits].filter(visit => {
    const end = minutes(visit.end_time);
    return end !== null && (visit.date > today || (visit.date === today && end >= currentMinute));
  }).sort((a, b) => `${a.date}${a.start_time}`.localeCompare(`${b.date}${b.start_time}`));
}

export function nextVisit(visits, now = new Date()) {
  return upcomingVisits(visits, now)[0];
}

export function visitPeople(visit) {
  return visit.people?.length ? visit.people : [{display_name:visit.display_name || 'Besuch',avatar_url:visit.avatar_url}];
}

export function renderPeople(people) {
  return `<span class="people-list">${people.map(person=>{
    const name=escapeHtml(person.display_name || 'Besuch');
    const initial=escapeHtml((person.display_name || 'B').trim().charAt(0) || 'B');
    const url=person.avatar_url || '';
    const image=/^(https?:\/\/|\/api\/(circles|profile)\/)/i.test(url)
      ? `<img class="person-photo" src="${escapeHtml(url)}" alt="" referrerpolicy="no-referrer">`
      : `<span class="person-photo person-initial" aria-hidden="true">${initial}</span>`;
    return `<span class="person">${image}<span class="person-name">${name}</span></span>`;
  }).join('')}</span>`;
}

export function renderUpcomingAvatars(people) {
  const extra = Math.max(0, people.length - 3);
  return `${renderPeople(people.slice(0, 3))}${extra ? `<span class="upcoming-avatar-count" aria-hidden="true">+${extra}</span>` : ''}`;
}

// The calendar shows the waking day from 8 to 19 o'clock, without the night. A visit that reaches outside it is cut at
// the edge; one entirely outside still shows as a short bar there, and its times stay written next to it.
export const DAY_START = 8 * 60;
export const DAY_END = 19 * 60;
const DAY_SPAN = DAY_END - DAY_START;
const pad = value => String(value).padStart(2, '0');
const minuteOf = now => now.getHours() * 60 + now.getMinutes();
export const dayPosition = minute => Math.min(Math.max((minute - DAY_START) / DAY_SPAN * 100, 0), 100);
export const nowPosition = now => dayPosition(minuteOf(now));
function intervalStyle(start, end) {
  const left = dayPosition(start);
  const width = Math.max(dayPosition(end) - left, 1.5);
  return `--start:${Math.min(left, 100 - width)}%;--duration:${width}%`;
}

// The now line only while the time lies within the day shown (8 to 19 o'clock); it is never pinned to an edge.
function marker(now) {
  return `<div class="timeline-overlay" style="--position:${nowPosition(now)}%"${sunPosition(now).day ? '' : ' hidden'}>
    <span class="timeline-now-label">Jetzt ${pad(now.getHours())}:${pad(now.getMinutes())}</span>
    <span class="timeline-now" aria-hidden="true"></span>
  </div>`;
}

const dayPhases = [
  {kind:'morning', name:'Morgen', start:8, end:10, icon:'<path d="M2 19h20M5 16a7 7 0 0 1 14 0M12 9V2m-3 3 3-3 3 3M4 10l2 2m14-2-2 2"/>'},
  {kind:'day', name:'Tag', start:10, end:17, icon:'<circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M4.9 4.9l1.4 1.4m11.4 11.4 1.4 1.4m0-14.2-1.4 1.4M6.3 17.7l-1.4 1.4"/>'},
  {kind:'evening', name:'Abend', start:17, end:19, icon:'<path d="M2 19h20M5 16a7 7 0 0 1 14 0M12 2v7m-3-3 3 3 3-3M4 10l2 2m14-2-2 2"/>'}
];
const AXIS_HOURS = [8, 10, 12, 14, 16, 18, 19];
function phaseLabel(phase) {
  return `${phase.name}, ${pad(phase.start)} bis ${pad(phase.end)} Uhr`;
}
function phaseIcon(phase) {
  return `<svg viewBox="0 0 24 24" aria-hidden="true">${phase.icon}</svg>`;
}
function renderAxis(className) {
  return `<div class="${className}" aria-hidden="true">${AXIS_HOURS.map(hour => `<span style="--at:${dayPosition(hour * 60)}%">${pad(hour)}</span>`).join('')}</div>`;
}
function renderScale() {
  return `<div class="timeline-scale">
        <div class="timeline-phases" style="grid-template-columns:${dayPhases.map(phase => `${phase.end - phase.start}fr`).join(' ')}" aria-label="Tageszeiten von 8 bis 19 Uhr">
          ${dayPhases.map(phase=>`<span class="timeline-phase ${phase.kind}" role="img" title="${phaseLabel(phase)}" aria-label="${phaseLabel(phase)}">${phaseIcon(phase)}<small>${phase.name}</small></span>`).join('')}
        </div>
        ${renderAxis('timeline-axis')}
      </div>`;
}
// A day without visits: an empty chair, so it can be seen without reading.
const NO_VISIT = `<div class="day-empty"><svg viewBox="0 0 64 64" aria-hidden="true"><path class="day-empty-chair" d="M20 8v48M20 34h26v22M20 34c0-3 2-5 5-5h16c3 0 5 2 5 5"/><path class="day-empty-back" d="M20 8c4-2 8-2 8 2v19"/></svg><span>Kein Besuch</span></div>`;

export function renderTimeline(date, visits, now = new Date(), {detail = false} = {}) {
  const isToday = date === localDate(now);
  const rows = [...visits].sort((a, b) => a.start_time.localeCompare(b.start_time)).map(visit => {
    const start = minutes(visit.start_time);
    const end = minutes(visit.end_time);
    if (start === null || end === null || end < start) return '';
    if (detail) return `<div class="timeline-visit">
      <div class="timeline-track" role="img" aria-label="Besuch von ${escapeHtml(visit.start_time)} bis ${escapeHtml(visit.end_time)} Uhr"><span class="timeline-interval" style="${intervalStyle(start, end)}"></span></div>
    </div>`;
    return `<button type="button" class="timeline-visit timeline-visit-button" data-visit-id="${escapeHtml(visit.id || '')}" aria-label="Besuch anzeigen: ${escapeHtml(visitPeople(visit).map(p=>p.display_name || 'Besuch').join(', '))}, ${escapeHtml(visit.start_time)} bis ${escapeHtml(visit.end_time)}">
      <span class="timeline-person">${renderPeople(visitPeople(visit))}<span class="timeline-time">${escapeHtml(visit.start_time)}–${escapeHtml(visit.end_time)} <span aria-hidden="true">ⓘ</span></span></span>
      <span class="timeline-track" aria-hidden="true"><span class="timeline-interval" style="${intervalStyle(start, end)}"></span></span>
    </button>`;
  }).join('');
  // Without a visit there is nothing to place on the day: only the empty chair is shown.
  if (!rows && !detail) return NO_VISIT;
  return `<section class="day-timeline" aria-label="Uhrzeiten">
    <div class="timeline-chart ${isToday ? 'has-now' : ''}">
      ${renderScale()}
      ${rows}
      ${isToday ? marker(now) : ''}
    </div>
  </section>`;
}

// ---- The arc of the sun over the day, drawn as in the clock tasks of the Test section ----
// Flat and plain: one light sky, a high dashed arc from 8 o'clock (left) to 19 o'clock (right) and the ground. A rising
// sun, a small sun at the top and a setting sun mark morning, midday and evening. Only today, and only while the time lies on the arc, the sun stands at the
// current minute, with the clock above it and the now line through the visits. There is never a night.
const SKY = {width:960, height:312, ground:296, sunTop:130}; // a high arc; the sun's rays stay below the clock sign
const skyX = minute => dayPosition(minute) / 100 * SKY.width;
// The sun is highest at 12 o'clock. On a day from 8 to 19 that is not the middle, so the arc is two halves that meet
// flat at the top: a steeper climb over the morning and a longer descent over the afternoon.
const NOON = 12 * 60;
const NOON_X = skyX(NOON);
const arcY = minute => {
  const rise = SKY.ground - SKY.sunTop;
  if (minute <= NOON) { const part = (minute - DAY_START) / (NOON - DAY_START); return SKY.ground - rise * (1 - (1 - part) ** 2); }
  const part = (minute - NOON) / (DAY_END - NOON);
  return SKY.sunTop + rise * part ** 2;
};
const SUN_RAYS = 'M0-38v-10M0 38v10M-38 0h-10M38 0h10M-26.8-26.8l-7-7M26.8 26.8l7 7M26.8-26.8l7-7M-26.8 26.8l-7 7';
const MARK_RAYS = 'M0-22v-6M0 22v6M-22 0h-6M22 0h6M-15.6-15.6l-4-4M15.6 15.6l4 4M15.6-15.6l4-4M-15.6 15.6l-4 4';
// Morning and evening: half a sun on the horizon at the foot of the arc, its rays fanned upwards, with an arrow that
// shows it coming up (morning, left) or going down (evening, right). The evening sun is a deeper orange.
function horizonSun(x, kind) {
  const ground = SKY.ground;
  const rays = [150, 120, 90, 60, 30].map(degrees => {
    const angle = degrees * Math.PI / 180, cos = Math.cos(angle), sin = Math.sin(angle);
    return `M${(x + 33 * cos).toFixed(1)} ${(ground - 33 * sin).toFixed(1)}L${(x + 44 * cos).toFixed(1)} ${(ground - 44 * sin).toFixed(1)}`;
  }).join('');
  const arrow = kind === 'rise' ? `M${x} ${ground - 58}v-30m-11 11 11-11 11 11` : `M${x} ${ground - 88}v30m-11-11 11 11 11-11`;
  return `<g class="sky-mark ${kind}"><path class="sky-mark-disc" d="M${x - 25} ${ground}A25 25 0 0 1 ${x + 25} ${ground}Z"/><path d="${rays}"/><path d="${arrow}"/></g>`;
}

export function sunPosition(now) {
  const minute = minuteOf(now);
  const day = minute >= DAY_START && minute <= DAY_END;
  return {x:dayPosition(minute), y:(day ? arcY(minute) : SKY.ground) / SKY.height * 100, day};
}

function skyClock(now, x) {
  // A small analogue clock and the digital time on a sign at the top of the now line.
  const hour = now.getHours(), minute = now.getMinutes();
  const width = 210, left = Math.min(Math.max(x - width / 2, 6), SKY.width - width - 6);
  const hand = (turns, length, className) => {
    const angle = turns * 2 * Math.PI;
    return `<line class="${className}" x1="0" y1="0" x2="${(length * Math.sin(angle)).toFixed(2)}" y2="${(-length * Math.cos(angle)).toFixed(2)}"/>`;
  };
  const ticks = Array.from({length:12}, (_, index) => {
    const angle = index * Math.PI / 6, inner = index % 3 ? 21 : 17;
    return `M${(inner * Math.sin(angle)).toFixed(2)} ${(-inner * Math.cos(angle)).toFixed(2)}L${(24 * Math.sin(angle)).toFixed(2)} ${(-24 * Math.cos(angle)).toFixed(2)}`;
  }).join('');
  return `<g class="sky-clock">
      <path class="sky-pointer" d="M${(x - 10).toFixed(1)} 68h20l-10 12z"/>
      <rect class="sky-sign" x="${left.toFixed(1)}" y="4" width="${width}" height="64" rx="32"/>
      <g class="sky-analog" transform="translate(${(left + 37).toFixed(1)} 36)"><circle r="27"/><path class="sky-ticks" d="${ticks}"/>${hand(((hour % 12) + minute / 60) / 12, 13, 'sky-hour')}${hand(minute / 60, 20, 'sky-minute')}<circle class="sky-pin" r="3"/></g>
      <text class="sky-digital" x="${(left + 138).toFixed(1)}" y="50">${pad(hour)}:${pad(minute)}</text>
    </g>`;
}

// current:false draws the arc of another day: no sun of the moment, no clock, no now line.
export function renderSky(now = new Date(), {current = true} = {}) {
  const minute = minuteOf(now);
  const {y, day} = sunPosition(now);
  const showNow = current && day;
  const x = skyX(minute), bodyX = Math.min(Math.max(x, 36), SKY.width - 36), bodyY = y / 100 * SKY.height;
  const marks = `${horizonSun(46, 'rise')}<g class="sky-mark zenith" transform="translate(${NOON_X.toFixed(1)} ${SKY.sunTop})"><path d="${MARK_RAYS}"/><circle r="15"/></g>${horizonSun(SKY.width - 46, 'set')}`;
  const label = showNow ? `Jetzt ${pad(now.getHours())}:${pad(now.getMinutes())} Uhr, die Sonne auf ihrem Bogen` : 'Tagesbogen von 8 bis 19 Uhr';
  return `<svg class="sun-landscape" viewBox="0 0 ${SKY.width} ${SKY.height}" role="img" aria-label="${label}">
      <rect class="sky-fill" width="${SKY.width}" height="${SKY.height}"/>
      <path class="sky-arc" d="M0 ${SKY.ground}Q${(NOON_X / 2).toFixed(1)} ${SKY.sunTop} ${NOON_X.toFixed(1)} ${SKY.sunTop}Q${((NOON_X + SKY.width) / 2).toFixed(1)} ${SKY.sunTop} ${SKY.width} ${SKY.ground}"/>
      <path class="sky-ground" d="M0 ${SKY.ground}H${SKY.width}"/>
      ${marks}
      ${showNow ? `<path class="sky-now" d="M${x.toFixed(1)} 80V${SKY.height}"/>
      <g class="sky-sun" transform="translate(${bodyX.toFixed(1)} ${bodyY.toFixed(1)})"><path class="sky-rays" d="${SUN_RAYS}"/><circle class="sky-disc" r="27"/></g>
      ${skyClock(now, x)}` : ''}
    </svg>`;
}

// The day as an arc of the sun, for any day; only today shows where the sun is now.
export function renderDaySun(date, visits, now = new Date()) {
  const isToday = date === localDate(now);
  const position = sunPosition(now);
  const rows = [...visits].filter(visit => {
    const start = minutes(visit.start_time), end = minutes(visit.end_time);
    return visit.date === date && start !== null && end !== null && end > start;
  }).sort((a,b) => a.start_time.localeCompare(b.start_time)).map(visit => {
    const start = minutes(visit.start_time), end = minutes(visit.end_time);
    const names = visitPeople(visit).map(person=>person.display_name || 'Besuch').join(', ');
    return `<button type="button" class="sun-visit" data-visit-id="${escapeHtml(visit.id || '')}" aria-label="Besuch anzeigen: ${escapeHtml(names)}, ${escapeHtml(visit.start_time)} bis ${escapeHtml(visit.end_time)}">
      <span class="timeline-person">${renderPeople(visitPeople(visit))}<span class="timeline-time">${escapeHtml(visit.start_time)}–${escapeHtml(visit.end_time)} <span aria-hidden="true">ⓘ</span></span></span>
      <span class="sun-track" aria-hidden="true"><span class="timeline-interval" style="${intervalStyle(start, end)}"></span></span>
    </button>`;
  }).join('');
  if (!rows) return NO_VISIT;
  return `<section class="sun-view" aria-label="Schematischer Tagesbogen" ${isToday ? `data-now style="--sun-x:${position.x}%"` : ''}>
    <div class="sun-plot">
      <div class="sun-scene"><div class="sun-sky">${renderSky(now, {current:isToday})}</div></div>
      ${renderAxis('sun-axis')}
    </div>
    <div class="sun-visits">${rows}</div>
    ${isToday ? `<div class="sun-now-overlay" aria-hidden="true"${position.day ? '' : ' hidden'}><span class="sun-now-line"></span></div>` : ''}
  </section>`;
}
