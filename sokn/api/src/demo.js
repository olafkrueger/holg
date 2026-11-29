// Demo: anyone interested can try every part of HOLG at once, with a throwaway calendar full of example visits.
// POST /api/demo creates the calendar, signs this browser in as a family member and pairs it as the person's tablet.
// Demos end after DEMO_HOURS or with DELETE /api/demo; then the calendar, its people and its test results are deleted.
// A browser that is already paired to a real calendar, or signed in to a real account, is never touched.
import { rid, sha, now } from './util.js';

export const DEMO_HOURS = 24;
export const DEMO_LIMIT = 500; // at most this many demos at the same time, so the database cannot be filled up

const PEOPLE = {
  de: {person:'Alex', me:'Sam (du)', visitors:['Anna','Ben','Clara','Deniz'], dog:'Hund Bello',
    notes:['Ich bringe Kuchen mit 🍰','Wir gehen spazieren 🌳','Fotos vom Urlaub 📸','Zusammen Schach spielen ♟','Kaffee und Zeitung ☕','']},
  en: {person:'Alex', me:'Sam (you)', visitors:['Anna','Ben','Clara','Deniz'], dog:'Bello the dog',
    notes:['I’m bringing cake 🍰','Let’s go for a walk 🌳','Holiday photos 📸','A game of chess ♟','Coffee and the paper ☕','']}
};
// Sókn's time-of-day labels (sokn/app/js/i18n.js); Sókn shows them in German in both languages.
const TEMPLATES = ['Morgens','Vormittags','Mittags','Nachmittags','Abends'];

const pad = n => String(n).padStart(2, '0');
function localDate(offsetDays) {
  const d = new Date();
  d.setDate(d.getDate() + offsetDays);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}
const time = (h, m = 0) => `${pad(h)}:${pad(m)}`;

// Deletes demos that have run out, then demo people who no longer belong to any calendar.
export function cleanupDemos(db) {
  db.transaction(() => {
    db.prepare('DELETE FROM circles WHERE demo_expires_at IS NOT NULL AND demo_expires_at < ?').run(now());
    db.prepare(`DELETE FROM users WHERE provider='demo' AND NOT EXISTS (SELECT 1 FROM memberships m WHERE m.user_id=users.id)`).run();
  })();
}

function deleteDemo(db, circleId) {
  db.transaction(() => {
    const people = db.prepare(`SELECT u.id FROM memberships m JOIN users u ON u.id=m.user_id WHERE m.circle_id=? AND u.provider='demo'`).all(circleId);
    db.prepare('DELETE FROM circles WHERE id=? AND demo_expires_at IS NOT NULL').run(circleId);
    const remove = db.prepare(`DELETE FROM users WHERE id=? AND provider='demo'`);
    for (const person of people) remove.run(person.id);
  })();
}

// Creates the demo calendar with example visits for today and the next days. Returns the ids and links.
export function createDemo(db, language) {
  const text = PEOPLE[language] || PEOPLE.de;
  const templates = TEMPLATES;
  const circleId = rid(16), visitorSlug = rid(24), adminSlug = rid(24), created = now();
  const addUser = name => {
    const id = rid(16);
    db.prepare('INSERT INTO users(id,provider,subject,display_name,avatar_url,created_at,name_custom) VALUES(?,?,?,?,?,?,1)').run(id, 'demo', rid(16), name, null, created);
    return id;
  };
  let meId;
  db.transaction(() => {
    db.prepare('INSERT INTO circles(id,name,visitor_slug,admin_slug_hash,created_at,demo_expires_at) VALUES(?,?,?,?,?,?)')
      .run(circleId, text.person, visitorSlug, sha(adminSlug), created, created + DEMO_HOURS * 60 * 60 * 1000);
    meId = addUser(text.me);
    const member = db.prepare('INSERT INTO memberships(circle_id,user_id,role,status,created_at) VALUES(?,?,?,?,?)');
    member.run(circleId, meId, 'admin', 'active', created);
    const visitors = text.visitors.map(name => { const id = addUser(name); member.run(circleId, id, 'visitor', 'active', created); return id; });
    const dog = rid(16);
    db.prepare('INSERT INTO companions(id,circle_id,owner_id,display_name,photo) VALUES(?,?,?,?,NULL)').run(dog, circleId, visitors[2], text.dog);

    const visit = db.prepare('INSERT INTO visits(id,circle_id,user_id,date,start_time,end_time,template,note,created_at) VALUES(?,?,?,?,?,?,?,?,?)');
    const join = db.prepare('INSERT INTO visit_participants(visit_id,user_id,companion_id,position) VALUES(?,?,?,?)');
    const add = (owner, day, start, end, note, template = null, others = []) => {
      const id = rid(16);
      visit.run(id, circleId, owner, localDate(day), start, end, template, note, created);
      others.forEach((other, position) => join.run(id, other.user || null, other.companion || null, position));
    };
    // Today: one visit soon, so "Who is next?" has something to show at any time of day.
    const hour = new Date().getHours();
    if (hour < 21) {
      const start = Math.max(hour + 1, 9);
      add(visitors[0], 0, time(start), time(Math.min(start + 1, 23), 30), text.notes[0]);
    }
    if (hour < 16) add(visitors[1], 0, time(17), time(18, 30), text.notes[4], templates[4]);
    add(visitors[2], 1, time(14), time(16), text.notes[1], templates[3], [{companion:dog}]);
    add(meId, 2, time(10), time(12), text.notes[3], templates[1]);
    add(visitors[3], 3, time(12), time(13, 30), text.notes[2], templates[2]);
    add(visitors[0], 5, time(15), time(17), text.notes[5], templates[3], [{user:visitors[1]}]);
    add(visitors[1], 8, time(8, 30), time(10), text.notes[4], templates[0]);
  })();
  return {circleId, meId, visitorUrl:`/c/${visitorSlug}`, adminUrl:`/c/${visitorSlug}/admin/${adminSlug}`};
}

export function registerDemo(app, {db, config, getAuth, deviceAuth, setSession}) {
  const isDemoCircle = circleId => !!db.prepare('SELECT 1 FROM circles WHERE id=? AND demo_expires_at IS NOT NULL').get(circleId);
  const demoDevice = request => {
    const device = deviceAuth(request);
    return device && isDemoCircle(device.circle_id) ? device : null;
  };
  cleanupDemos(db);
  const timer = setInterval(() => cleanupDemos(db), 60 * 60 * 1000);
  timer.unref();
  app.addHook('onClose', async () => clearInterval(timer));

  app.get('/api/demo', async request => {
    const device = demoDevice(request);
    const circle = device && db.prepare('SELECT demo_expires_at FROM circles WHERE id=?').get(device.circle_id);
    return {available:!!config.demo, active:!!device, endsAt:circle?.demo_expires_at || null};
  });

  app.post('/api/demo', {config:{rateLimit:{max:5, timeWindow:'1 minute'}}}, async (request, reply) => {
    if (!config.demo) return reply.code(404).send({error:'demo_unavailable'});
    const device = deviceAuth(request);
    if (device && !isDemoCircle(device.circle_id)) return reply.code(409).send({error:'device_paired'});
    const user = getAuth(request);
    if (user && user.provider !== 'demo') return reply.code(409).send({error:'signed_in'});
    cleanupDemos(db);
    if (device) deleteDemo(db, device.circle_id);
    const running = db.prepare('SELECT COUNT(*) n FROM circles WHERE demo_expires_at IS NOT NULL').get().n;
    if (running >= DEMO_LIMIT) return reply.code(503).send({error:'demo_full'});
    const language = request.body?.language === 'en' ? 'en' : 'de';
    const demo = createDemo(db, language);
    const deviceToken = rid(32);
    db.prepare('INSERT INTO devices(id,circle_id,token_hash,created_at,revoked) VALUES(?,?,?,?,0)').run(rid(16), demo.circleId, sha(deviceToken), now());
    reply.setCookie('sokn_device', deviceToken, {httpOnly:true, secure:config.secureCookies, sameSite:'lax', path:'/', maxAge:DEMO_HOURS * 60 * 60});
    setSession(reply, demo.meId);
    return {ok:true, visitorUrl:demo.visitorUrl, adminUrl:demo.adminUrl, hours:DEMO_HOURS};
  });

  app.delete('/api/demo', async (request, reply) => {
    const device = demoDevice(request);
    if (device) deleteDemo(db, device.circle_id);
    if (device || !deviceAuth(request)) reply.clearCookie('sokn_device', {path:'/'});
    const user = getAuth(request);
    if (!user || user.provider === 'demo') {
      const token = request.cookies?.sokn_session;
      if (token) db.prepare('DELETE FROM sessions WHERE token_hash=?').run(sha(token));
      reply.clearCookie('sokn_session', {path:'/'});
    }
    return {ok:true};
  });

  // While a demo runs, the shell shows every section with the demo person's name.
  return function demoProfile(request) {
    const device = demoDevice(request);
    if (!device) return null;
    return {displayName:device.circle_name, defaultLanguage:config.holgConfig.defaultLanguage,
      sections:{communicate:true, visits:true, speaking:true, practice:true, play:true, skills:true}, demo:true};
  };
}
