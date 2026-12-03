import test from 'node:test';
import assert from 'node:assert/strict';
import { horizonDates, isValidTimeRange, localDate, nextVisit, upcomingVisits, renderUpcomingAvatars, renderTimeline, renderSky, renderDaySun, shiftDate, sunPosition } from '../../app/js/timeline.js';

const now = new Date(2030, 0, 2, 12, 0);
const visit = (name, start, end, date = localDate(now)) => ({
  display_name: name, start_time: start, end_time: end, date
});

test('day rail lists days in date order with today among them, and keeps today next to distant selected days', () => {
  const today='2030-01-02';
  const normal=horizonDates(today,today);
  assert.equal(normal.length,21);
  assert.deepEqual(normal,[...normal].sort());
  assert.equal(normal.indexOf(today),7);
  assert.equal(normal.filter(date=>date===today).length,1);
  assert.ok(normal.includes('2029-12-26'));
  assert.ok(normal.includes('2030-01-15'));
  const distant=horizonDates(today,'2030-03-01');
  assert.equal(distant[0],today);
  assert.ok(distant.includes('2030-03-01'));
  assert.equal(distant.filter(date=>date===today).length,1);
});

// The calendar's day runs from 8 to 19 o'clock; positions are percentages of those eleven hours.
const p = (hours, minutes = 0) => Math.min(Math.max((hours * 60 + minutes - 480) / 660 * 100, 0), 100);
const span = (from, to) => `--start:${p(...from)}%;--duration:${p(...to) - p(...from)}%`;

test('places visit intervals and current time on the same 8-to-19 scale', () => {
  const html = renderTimeline(localDate(now), [
    visit('Alex', '09:00', '12:00'),
    visit('Sam', '06:00', '15:00')
  ], now);
  assert.ok(html.includes(span([9], [12])));
  assert.ok(html.includes(span([8], [15])), 'a visit starting before 8 is cut at the left edge');
  assert.equal(html.split(`--position:${p(12)}%`).length - 1, 1);
  assert.match(html, /class="timeline-now-label">Jetzt 12:00/);
  assert.equal((html.match(/class="timeline-now"/g) || []).length, 1);
  assert.match(html, /06:00–15:00/, 'its real times stay written next to it');
  assert.match(html, /<span style="--at:0%">08<\/span>[\s\S]*<span style="--at:100%">19<\/span>/);
  assert.doesNotMatch(html, /Nacht|day-empty/);
});

test('a day without visits shows only the empty chair, without the day views', () => {
  for (const html of [renderTimeline(localDate(now), [], now), renderTimeline('2030-01-03', [], now), renderDaySun(localDate(now), [], now)]) {
    assert.match(html, /^<div class="day-empty"><svg[\s\S]*Kein Besuch/);
    assert.doesNotMatch(html, /Jetzt|timeline-phases|sun-view|timeline-visit/);
  }
  assert.doesNotMatch(renderTimeline(localDate(now), [visit('Alex','09:00','10:00')], now), /Kein Besuch/);
});

test('detail timeline shows the selected visit and the current time without another visit button', () => {
  const row=visit('Franzi','09:00','10:30');
  const html=renderTimeline(localDate(now),[row],now,{detail:true});
  assert.ok(html.includes(span([9], [10, 30])));
  assert.match(html,/Jetzt 12:00/);
  assert.match(html,/aria-label="Besuch von 09:00 bis 10:30 Uhr"/);
  assert.doesNotMatch(html,/<button|day-distance|Kein Besuch/);
  assert.doesNotMatch(renderTimeline('2030-01-03',[row],now,{detail:true}),/timeline-now/);
});

test('sun rises at 8 and sets at 19 o\'clock; outside that it is night', () => {
  const at=(hour,minute=0)=>sunPosition(new Date(2030,0,2,hour,minute));
  assert.deepEqual(at(8),{x:0,y:296/312*100,day:true});
  assert.deepEqual(at(12),{x:p(12),y:130/312*100,day:true},'highest at noon');
  assert.deepEqual(at(19),{x:100,y:296/312*100,day:true});
  assert.equal(at(6).day,false);
  assert.equal(at(6).x,0);
  assert.equal(at(22).x,100);
  assert.ok(at(10).y<at(8).y);
  assert.ok(at(11).y>at(12).y && at(13).y>at(12).y);
  assert.ok(at(11).y>at(13).y,'the morning climb is steeper than the afternoon descent');
  assert.notEqual(at(9,0).y,at(10,0).y,'every full hour has its own picture');
});

test('the arc is always a day: three small suns, and the sun, clock and now line only between 8 and 19 o\'clock', () => {
  const midday=renderSky(new Date(2030,0,2,12,0));
  assert.match(midday,/aria-label="Jetzt 12:00 Uhr, die Sonne auf ihrem Bogen"/);
  assert.match(midday,/class="sky-sun" transform="translate\(349\.1 130\.0\)"/);
  assert.match(midday,/class="sky-mark rise"[\s\S]*class="sky-mark zenith"[\s\S]*class="sky-mark set"/,'rising sun, sun at the top, setting sun');
  assert.match(midday,/class="sky-digital"[^>]*>12:00</);
  assert.match(midday,/class="sky-pointer" d="M339.1 68/);
  assert.match(midday,/class="sky-minute" x1="0" y1="0" x2="0.00" y2="-20.00"/);
  for (const outside of [new Date(2030,0,2,21,30), new Date(2030,0,2,7,59)]) {
    const html=renderSky(outside);
    assert.match(html,/aria-label="Tagesbogen von 8 bis 19 Uhr"/);
    assert.match(html,/class="sky-arc"/);
    assert.equal((html.match(/class="sky-mark /g)||[]).length,3);
    assert.doesNotMatch(html,/sky-sun|sky-clock|sky-now|moon|night|star/);
  }
  assert.match(renderSky(new Date(2030,0,2,8,0)),/class="sky-sign" x="6.0"/,'at 8 o\'clock the clock starts at the left edge');
  assert.match(renderSky(new Date(2030,0,2,19,0)),/class="sky-sign" x="744.0"/,'at 19 o\'clock it ends at the right edge');
});

test('sun view aligns all visits with the day, including overlapping and late visits', () => {
  const visits=[
    {...visit('<Sam>','11:30','12:30'),id:'crossing'},
    {...visit('Alex','11:30','13:30'),id:'overlap'},
    {...visit('Night','22:00','23:30'),id:'night'},
    {...visit('Later','09:00','10:00','2030-01-03'),id:'tomorrow'},
    {...visit('Invalid','09:00','09:00'),id:'invalid'}
  ];
  const html=renderDaySun(localDate(now),visits,now);
  assert.ok(html.includes(`--sun-x:${p(12)}%`));
  assert.match(html,/class="sun-now-overlay" aria-hidden="true"><span class="sun-now-line">/);
  assert.match(html,/class="sky-sun"/);
  assert.doesNotMatch(html,/Kein Besuch|sun-phase/);
  assert.match(html,/Jetzt 12:00/);
  assert.ok(html.includes(span([11, 30], [12, 30])));
  assert.match(html,/data-visit-id="overlap"/);
  assert.match(html,/data-visit-id="night"[\s\S]*?--start:98\.5%;--duration:1\.5%/,'a visit after 19 o\'clock is a short bar at the right edge');
  assert.match(html,/&lt;Sam&gt;/);
  assert.doesNotMatch(html,/data-visit-id="tomorrow"|data-visit-id="invalid"/);
  const late=new Date(2030,0,2,23,59);
  const evening=renderDaySun(localDate(late),[{...visit('Night','22:00','23:30',localDate(late)),id:'night'}],late);
  assert.match(evening,/class="sun-now-overlay" aria-hidden="true" hidden>/,'after 19 o\'clock there is no now line');
  assert.doesNotMatch(evening,/class="sky-sun"|Jetzt|Kein Besuch/);
});


test('the day shows morning, day and evening, without the night', () => {
  const html = renderTimeline(localDate(now), [visit('Late', '22:00', '23:30')], now);
  assert.match(html, /Morgen, 08 bis 10 Uhr[\s\S]*Tag, 10 bis 17 Uhr[\s\S]*Abend, 17 bis 19 Uhr/);
  assert.match(html, /grid-template-columns:2fr 7fr 2fr/);
  assert.doesNotMatch(html, /Nacht/);
  assert.match(html, /--start:98\.5%;--duration:1\.5%/);
});

test('the now marker shows only while the time lies between 8 and 19 o\'clock', () => {
  const one = [visit('Alex', '09:00', '10:00')];
  for (const outside of [new Date(2030, 0, 2, 0, 0), new Date(2030, 0, 2, 7, 59), new Date(2030, 0, 2, 19, 1), new Date(2030, 0, 2, 23, 59)])
    assert.match(renderTimeline(localDate(outside), one, outside), /class="timeline-overlay" style="[^"]*" hidden>/);
  for (const [hours, minutes] of [[8, 0], [13, 30], [18, 59], [19, 0]]) {
    const html = renderTimeline(localDate(now), one, new Date(2030, 0, 2, hours, minutes));
    assert.ok(html.includes(`<div class="timeline-overlay" style="--position:${p(hours, minutes)}%">`), `${hours}:${minutes}`);
  }
});

test('next visit skips visits already ended and escapes visitor names', () => {
  const visits = [
    visit('Early', '09:00', '10:00'),
    visit('<Sam>', '13:00', '14:00')
  ];
  assert.equal(nextVisit(visits, now).display_name, '<Sam>');
  assert.match(renderTimeline(localDate(now), visits, now), /&lt;Sam&gt;/);
  assert.doesNotMatch(renderTimeline(localDate(now), visits, now), /<Sam>/);
});

test('upcoming visits include every ongoing and future visit in chronological order', () => {
  const visits = [
    visit('Tomorrow','08:00','09:00','2030-01-03'),
    visit('Later','15:00','16:00'),
    visit('Ended','09:00','11:30'),
    visit('Ongoing','11:00','12:30'),
    visit('Yesterday','20:00','21:00','2030-01-01'),
    visit('Much later','10:00','11:00','2030-03-01')
  ];
  assert.deepEqual(upcomingVisits(visits,now).map(v=>v.display_name),['Ongoing','Later','Tomorrow','Much later']);
  assert.deepEqual(upcomingVisits(visits,new Date(2030,0,2,12,31)).map(v=>v.display_name),['Later','Tomorrow','Much later']);
  assert.equal(upcomingVisits([],now).length,0);
});

test('upcoming avatar stack indicates additional people without hiding them in visit details', () => {
  const people=['Franzi','Tim','Toni','Olaf','Marc'].map(display_name=>({display_name}));
  const stack=renderUpcomingAvatars(people);
  assert.equal((stack.match(/class="person"/g)||[]).length,3);
  assert.match(stack,/\+2<\/span>/);
  assert.doesNotMatch(stack,/>Olaf</);
  const detail=renderTimeline(localDate(now),[{...visit('Franzi','09:00','10:00'),people}],now);
  assert.match(detail,/>Olaf</);
  assert.match(detail,/>Marc</);
  assert.doesNotMatch(renderUpcomingAvatars(people.slice(0,3)),/upcoming-avatar-count/);
});

test('shows every participant and a safe photo in the timeline', () => {
  const row=visit('Franzi','09:00','10:00');
  row.id='visit-1';
  row.people=[
    {display_name:'Franzi',avatar_url:'/api/circles/c/photos/users/u'},
    {display_name:'<Tim>',avatar_url:'/api/circles/c/photos/companions/p'},
    {display_name:'Toni',avatar_url:'javascript:alert(1)'}
  ];
  const html=renderTimeline(localDate(now),[row],now);
  assert.match(html,/src="\/api\/circles\/c\/photos\/users\/u"/);
  assert.match(html,/src="\/api\/circles\/c\/photos\/companions\/p"/);
  assert.match(html,/&lt;Tim&gt;/);
  assert.match(html,/>Toni</);
  assert.match(html,/<button[^>]*data-visit-id="visit-1"/);
  assert.match(html,/aria-label="Besuch anzeigen: Franzi, &lt;Tim&gt;, Toni, 09:00 bis 10:00"/);
  assert.doesNotMatch(html,/javascript:/);
});

test('custom times require half-hour steps and an end after the start on the same day', () => {
  assert.equal(isValidTimeRange('09:30', '11:00'), true);
  assert.equal(isValidTimeRange('23:00', '23:30'), true);
  assert.equal(isValidTimeRange('09:15', '11:00'), false);
  assert.equal(isValidTimeRange('09:00', '11:15'), false);
  assert.equal(isValidTimeRange('09:00', '09:00'), false);
  assert.equal(isValidTimeRange('23:30', '00:00'), false);
  assert.equal(isValidTimeRange('', '12:00'), false);
  assert.equal(isValidTimeRange('25:00', '26:00'), false);
});

test('shifting a date crosses month ends and leap days', () => {
  assert.equal(shiftDate('2028-02-28',2),'2028-03-01');
  assert.equal(shiftDate('2030-01-02',-3),'2029-12-30');
});

test('the sun view is there for every day; only today shows the sun, the clock and the now line', () => {
  const tomorrow='2030-01-03';
  const html=renderDaySun(tomorrow,[{...visit('Mia','14:00','17:00',tomorrow),id:'mia'},visit('Today','09:00','10:00')],now);
  assert.match(html,/class="sun-view"/);
  assert.match(html,/data-visit-id="mia"/);
  assert.doesNotMatch(html,/>Today</);
  assert.match(html,/class="sky-arc"/);
  assert.match(html,/aria-label="Tagesbogen von 8 bis 19 Uhr"/);
  assert.doesNotMatch(html,/data-now|--sun-x|sky-sun|sky-moon|sky-clock|sky-now|sun-now-overlay|Jetzt/);
  assert.match(renderDaySun(localDate(now),[visit('Alex','09:00','10:00')],now),/class="sun-view" aria-label="Schematischer Tagesbogen" data-now style="--sun-x:/);
});
