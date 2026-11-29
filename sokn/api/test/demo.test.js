import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildServer } from '../src/server.js';
import { openDb } from '../src/db.js';
import { loadHolgConfig, THEMES } from '../src/holg-config.js';
import { DEMO_LIMIT } from '../src/demo.js';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const holgConfig = {displayName:'Holger', defaultLanguage:'de', sections:{communicate:true, visits:false, speaking:false, practice:true, play:false, skills:false}};

async function setup(overrides = {}) {
  const db = openDb(':memory:');
  const app = await buildServer({db, logger:false, devLogin:true, demo:true, holgConfig, cookieSecret:'test-secret-test-secret-test-secret', ...overrides});
  return {app, db};
}
const cookiesOf = response => Object.fromEntries(response.cookies.filter(c => c.value).map(c => [c.name, c.value]));
const header = cookies => Object.entries(cookies).map(([k, v]) => `${k}=${v}`).join('; ');

test('a demo pairs the browser with an example calendar and unlocks every section', async t => {
  const {app, db} = await setup();
  t.after(() => app.close());
  assert.deepEqual((await app.inject('/api/demo')).json(), {available:true, active:false, endsAt:null});

  const started = await app.inject({method:'POST', url:'/api/demo', payload:{language:'en'}});
  assert.equal(started.statusCode, 200);
  const cookies = cookiesOf(started);
  assert.ok(cookies.sokn_device && cookies.sokn_session, 'the browser becomes both the tablet and a family member');
  const headers = {cookie:header(cookies)};

  const profile = (await app.inject({url:'/holg/config.json', headers})).json();
  assert.equal(profile.demo, true);
  assert.equal(profile.displayName, 'Alex');
  assert.ok(Object.values(profile.sections).every(Boolean), 'every section is shown in the demo');
  assert.deepEqual((await app.inject('/holg/config.json')).json(), holgConfig, 'other browsers still get the installation configuration');

  const device = (await app.inject({url:'/api/device', headers})).json();
  const visits = (await app.inject({url:`/api/circles/${device.circle.id}/visits`, headers})).json().visits;
  assert.ok(visits.length >= 5, 'the calendar has example visits');
  assert.ok(visits.some(v => v.people.length > 1), 'some visits have more than one person');
  const status = (await app.inject({url:'/api/demo', headers})).json();
  assert.equal(status.active, true);
  assert.ok(status.endsAt > Date.now());

  // The family view works too: the demo person is an admin of the calendar.
  const slug = started.json().visitorUrl.split('/').pop();
  assert.equal((await app.inject({url:`/api/circles/by-slug/${slug}`, headers})).json().role, 'admin');
  const added = await app.inject({method:'POST', url:`/api/circles/${device.circle.id}/visits`, headers, payload:{date:'2030-01-02', start_time:'10:00', end_time:'11:00'}});
  assert.equal(added.statusCode, 200);

  // Ending the demo deletes the calendar and its people.
  const ended = await app.inject({method:'DELETE', url:'/api/demo', headers});
  assert.equal(ended.statusCode, 200);
  assert.equal(db.prepare('SELECT COUNT(*) n FROM circles').get().n, 0);
  assert.equal(db.prepare(`SELECT COUNT(*) n FROM users WHERE provider='demo'`).get().n, 0);
  assert.equal((await app.inject({url:'/api/device', headers})).statusCode, 404);
});

test('a demo never replaces a real pairing or a real sign-in', async t => {
  const {app, db} = await setup();
  t.after(() => app.close());
  const login = await app.inject({method:'POST', url:'/auth/dev/login', payload:{name:'Carer', subject:'carer'}});
  const session = cookiesOf(login).sokn_session;
  const signedIn = await app.inject({method:'POST', url:'/api/demo', headers:{cookie:`sokn_session=${session}`}});
  assert.equal(signedIn.statusCode, 409);
  assert.equal(signedIn.json().error, 'signed_in');

  const circle = (await app.inject({method:'POST', url:'/api/circles', headers:{cookie:`sokn_session=${session}`}, payload:{name:'Holger'}})).json();
  const pairing = (await app.inject({method:'POST', url:`/api/circles/${circle.id}/pairings`, headers:{cookie:`sokn_session=${session}`}})).json();
  const paired = await app.inject({method:'POST', url:`/api/pair/${pairing.pairing_url.split('/').pop()}`});
  const device = cookiesOf(paired).sokn_device;
  const refused = await app.inject({method:'POST', url:'/api/demo', headers:{cookie:`sokn_device=${device}`}});
  assert.equal(refused.statusCode, 409);
  assert.equal(refused.json().error, 'device_paired');
  const ended = await app.inject({method:'DELETE', url:'/api/demo', headers:{cookie:`sokn_device=${device}; sokn_session=${session}`}});
  assert.equal(ended.statusCode, 200);
  assert.equal(cookiesOf(ended).sokn_device, undefined, 'ending a demo leaves a real pairing alone');
  assert.equal((await app.inject({url:'/api/device', headers:{cookie:`sokn_device=${device}`}})).statusCode, 200);
  assert.equal((await app.inject({url:'/api/me', headers:{cookie:`sokn_session=${session}`}})).json().name, 'Carer');
  assert.equal(db.prepare('SELECT COUNT(*) n FROM circles').get().n, 1);
});

test('starting again replaces the old demo, expired demos are cleaned up, and the number of demos is limited', async t => {
  const {app, db} = await setup();
  t.after(() => app.close());
  const first = await app.inject({method:'POST', url:'/api/demo'});
  const again = await app.inject({method:'POST', url:'/api/demo', headers:{cookie:header(cookiesOf(first))}});
  assert.equal(again.statusCode, 200);
  assert.equal(db.prepare('SELECT COUNT(*) n FROM circles').get().n, 1, 'the first demo was replaced');

  db.prepare('UPDATE circles SET demo_expires_at=?').run(Date.now() - 1);
  await app.inject({method:'POST', url:'/api/demo'});
  assert.equal(db.prepare('SELECT COUNT(*) n FROM circles').get().n, 1, 'the expired demo was deleted');
  assert.equal(db.prepare(`SELECT COUNT(*) n FROM users u WHERE provider='demo' AND NOT EXISTS (SELECT 1 FROM memberships m WHERE m.user_id=u.id)`).get().n, 0);

  const insert = db.prepare('INSERT INTO circles(id,name,visitor_slug,admin_slug_hash,created_at,demo_expires_at) VALUES(?,?,?,?,?,?)');
  for (let i = 0; i < DEMO_LIMIT; i++) insert.run(`c${i}`, 'Alex', `v${i}`, `a${i}`, 0, Date.now() + 60000);
  const full = await app.inject({method:'POST', url:'/api/demo'});
  assert.equal(full.statusCode, 503);
  assert.equal(full.json().error, 'demo_full');
});

test('the demo can be switched off', async t => {
  const {app} = await setup({demo:false});
  t.after(() => app.close());
  assert.equal((await app.inject('/api/demo')).json().available, false);
  assert.equal((await app.inject({method:'POST', url:'/api/demo'})).statusCode, 404);
});

test('a configured theme is validated and every theme is defined in the tokens', t => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'holg-theme-'));
  t.after(() => fs.rmSync(dir, {recursive:true, force:true}));
  const file = path.join(dir, 'config.json');
  const base = {displayName:'Alex', defaultLanguage:'de', sections:{visits:true, speaking:true, practice:true, play:true}};
  fs.writeFileSync(file, JSON.stringify({...base, theme:'nacht'}));
  assert.equal(loadHolgConfig(file).theme, 'nacht');
  fs.writeFileSync(file, JSON.stringify(base));
  assert.equal('theme' in loadHolgConfig(file), false);
  fs.writeFileSync(file, JSON.stringify({...base, theme:'neon'}));
  assert.throws(() => loadHolgConfig(file), /theme must be one of/);

  const script = fs.readFileSync(path.join(root, 'sokn', 'app', 'css', 'theme.js'), 'utf8');
  assert.deepEqual(JSON.parse(script.match(/var THEMES = (\[[^\]]*\])/)[1].replace(/'/g, '"')), THEMES, 'theme.js and the configuration list the same themes');
  const tokens = fs.readFileSync(path.join(root, 'sokn', 'app', 'css', 'tokens.css'), 'utf8');
  for (const theme of THEMES) assert.match(tokens, new RegExp(`\\[data-theme="${theme}"\\]`), theme);
});

test('every HOLG page applies the theme before it paints', () => {
  const pages = ['shell/app/index.html', 'shell/app/play/index.html', 'shell/app/practice/index.html', 'shell/app/practice/trace/index.html',
    'shell/app/skills/index.html', 'shell/app/communicate/index.html', 'shell/app/welcome/index.html', 'sokn/app/index.html', 'chess/app/index.html'];
  for (const page of pages) {
    const html = fs.readFileSync(path.join(root, page), 'utf8');
    const tokens = html.indexOf('/css/tokens.css'), theme = html.indexOf('<script src="/css/theme.js"></script>');
    assert.ok(tokens > 0 && theme > tokens && theme < html.indexOf('</head>'), page);
  }
});
