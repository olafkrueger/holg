import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { AREAS, SCRIPTS, PER_AREA, OPTIONS, CAN_DO, PARTLY, MAX_MISSES, MIN_HOURS_APART, SUN_HOURS, isNight, buildTest, outcome, areaResults, level, nextIndex, remaining, record, validateBank }
  from '../../../shell/app/skills/check.js';
import { buildServer, readSkillTest, skillLevel, SKILLS } from '../src/server.js';
import { openDb } from '../src/db.js';

const shellDir = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..', 'shell', 'app');
const bank = JSON.parse(fs.readFileSync(path.join(shellDir, 'skills', 'items.json'), 'utf8'));
// A small seeded generator, so each run checks many different but reproducible tests.
const seeded = seed => () => (seed = (seed * 1664525 + 1013904223) % 4294967296) / 4294967296;
const choose = (n, k) => { let result = 1; for (let i = 1; i <= k; i++) result = result * (n - k + i) / i; return result; };
const atLeast = (n, k, p) => Array.from({length:n - k + 1}, (_, i) => choose(n, k + i) * p ** (k + i) * (1 - p) ** (n - k - i)).reduce((a, b) => a + b);

test('the shipped pictures and counters are complete', () => {
  assert.deepEqual(validateBank(bank), []);
  const broken = structuredClone(bank);
  delete broken.pictures[0].word.en;
  broken.pictures[1].id = broken.pictures[2].id;
  const problems = validateBank(broken).join();
  assert.match(problems, /missing word\.en/);
  assert.match(problems, /duplicate id/);
});

test('"can do" cannot be reached by guessing, and a capable person with a slip still reaches it', () => {
  assert.ok(atLeast(PER_AREA, CAN_DO, 1 / OPTIONS) < 0.01, 'guessing reaches "can do" too often');
  assert.ok(atLeast(PER_AREA, CAN_DO, 0.9) > 0.85, 'a person who knows it would miss "can do" too often');
  // After this many misses "can do" is out of reach, so stopping the area there loses nothing.
  assert.ok(PER_AREA - MAX_MISSES < CAN_DO);
});

test('the server and the page agree on areas and scoring', () => {
  assert.deepEqual(SKILLS, {areas:AREAS, perArea:PER_AREA, canDo:CAN_DO, partly:PARTLY, maxMisses:MAX_MISSES});
  for (let asked = 0; asked <= PER_AREA; asked++) for (let correct = 0; correct <= asked; correct++) {
    assert.equal(skillLevel(asked, correct), level(asked, correct), `${correct}/${asked}`);
  }
});

test('one test takes turns between all areas, with four distinct options and one right answer each', () => {
  for (let seed = 1; seed <= 300; seed++) {
    const tasks = buildTest(bank, seeded(seed));
    assert.equal(tasks.length, AREAS.length * PER_AREA);
    assert.deepEqual(tasks.slice(0, AREAS.length).map(task => task.area), AREAS);
    assert.equal(new Set(tasks.map(task => task.id)).size, tasks.length, 'tasks repeat');
    for (const task of tasks) {
      const values = task.options.map(option => option.value);
      const count = task.area === 'pictures' ? OPTIONS + 1 : OPTIONS;
      assert.equal(values.length, count, task.id);
      assert.equal(new Set(values).size, count, `${task.id}: options repeat`);
      assert.ok(task.answer >= 0 && task.answer < count, task.id);
    }
    const pictures = tasks.filter(task => task.area === 'pictures');
    assert.ok(pictures.every(task => task.options.at(-1).type === 'none'), '"none" is always the last card');
    assert.notEqual(pictures[0].options[pictures[0].answer].type, 'none', 'the first task has a fitting card');
    assert.equal(pictures.filter(task => task.options[task.answer].type === 'none').length, PER_AREA / 2, 'half of the picture tasks have no fitting card');
    const cursive = tasks.filter(task => task.area === 'cursive');
    assert.deepEqual(cursive.map(task => task.show.value).sort(), tasks.filter(task => task.area === 'reading').map(task => task.show.value).sort(), 'handwriting uses the printed words');
    assert.deepEqual(cursive.map(task => task.show.script).sort(), SCRIPTS.flatMap(script => [script, script]).sort(), 'two words in each script');
    for (const task of cursive) {
      const printed = tasks.findIndex(other => other.area === 'reading' && other.show.value === task.show.value);
      assert.ok(Math.abs(tasks.indexOf(task) - printed) >= 2 * AREAS.length, `${task.id} comes too soon after or before its printed word`);
    }
    const letters = tasks.filter(task => task.area === 'letters');
    assert.equal(letters.filter(task => task.show.value === task.show.value.toUpperCase()).length, PER_AREA / 2, 'half capital to small, half small to capital');
    assert.equal(tasks.filter(task => task.area === 'reading' && task.show.case === 'normal').length, PER_AREA / 2, 'half of the words as usually written');
    const hours = tasks.filter(task => task.area === 'digital').map(task => Number(task.show.value.slice(0, 2)));
    assert.ok(hours.some(isNight) && hours.some(hour => !isNight(hour)), 'digital times cover day and night');
    const stored = record({id:`test-${seed}-abc`, language:'de', startedAt:new Date().toISOString(), finishedAt:new Date().toISOString(), ending:'done',
      test:tasks, answers:tasks.map((task, index) => ({index, chosen:index % 5 === 4 ? null : 0, ms:1500}))});
    assert.ok(readSkillTest(stored), 'server rejects a valid test');
  }
});

test('each task has one fitting answer', () => {
  for (let seed = 1; seed <= 100; seed++) for (const task of buildTest(bank, seeded(seed))) {
    const right = task.options[task.answer].value;
    if (task.area === 'pictures') {
      if (right === 'none') {
        assert.ok(!task.options.some(option => option.value === task.show.value), `${task.id}: a card fits after all`);
        const related = bank.pictures.find(item => item.id === task.show.value).related;
        assert.ok(!task.options.some(option => related.includes(option.value)), `${task.id}: a card belongs with the picture`);
      } else assert.equal(right, task.show.value);
    }
    if (task.area === 'reading' || task.area === 'cursive') assert.equal(right, task.show.value);
    if (task.area === 'numbers') assert.equal(right, task.show.value);
    if (task.area === 'letters') {
      const shown = task.show.value;
      assert.notEqual(right, shown);
      assert.equal(right.toLowerCase(), shown.toLowerCase());
      assert.ok(task.options.every(option => (option.value === option.value.toUpperCase()) === (right === right.toUpperCase())), `${task.id}: answers mix capital and small letters`);
    }
    if (task.area === 'analog') assert.equal(right, task.show.value.padStart(5, '0'));
    if (task.area === 'digital') {
      assert.equal(right, task.show.value);
      const hours = task.options.map(option => Number(option.value.slice(0, 2)));
      for (const a of hours) for (const b of hours) if (a !== b) assert.ok(Math.min(Math.abs(a - b), 24 - Math.abs(a - b)) >= MIN_HOURS_APART, `${task.id}: ${a} and ${b} look alike`);
      assert.ok(hours.filter(isNight).length <= 1, `${task.id}: two night pictures`);
      assert.ok(hours.every(hour => SUN_HOURS.includes(hour)), `${task.id}: the moon would be cut off at the edge`);
    }
  }
});

test('the right answer is spread over all four places', () => {
  const places = new Set();
  for (let seed = 1; seed <= 10; seed++) for (const task of buildTest(bank, seeded(seed))) if (task.area !== 'pictures') places.add(task.answer);
  assert.deepEqual([...places].sort(), [0, 1, 2, 3]);
});

test('an area stops after three misses, and its level shows what is clear so far', () => {
  assert.equal(outcome({answer:1}, null), 'unknown');
  assert.equal(level(6, 5), 'can');
  assert.equal(level(5, 5), 'can');
  assert.equal(level(6, 4), 'partly');
  assert.equal(level(6, 2), 'not-yet');
  assert.equal(level(3, 0), 'not-yet');
  assert.equal(level(5, 2), 'not-yet');
  assert.equal(level(4, 2), 'open');
  const tasks = buildTest(bank, seeded(7));
  const missedReading = tasks.filter(task => task.area === 'reading').slice(0, 3).map(() => ({area:'reading', outcome:'wrong'}));
  const shown = [];
  for (let index = nextIndex(tasks, missedReading, 0); index !== -1; index = nextIndex(tasks, missedReading, index + 1)) shown.push(tasks[index].area);
  assert.equal(shown.length, (AREAS.length - 1) * PER_AREA);
  assert.ok(!shown.includes('reading'), 'reading tasks still shown after three misses');
  assert.equal(remaining(tasks, missedReading, 0), (AREAS.length - 1) * PER_AREA);
  assert.deepEqual(areaResults(missedReading).reading, {asked:3, correct:0, unknown:0, level:'not-yet'});
  assert.equal(nextIndex(tasks, [], tasks.length), -1);
});

test('the server checks tests and works out outcomes and levels itself', () => {
  const answer = (area, id, options, right, chosen) => ({area, questionId:`${area}:${id}`, options, answer:right, chosen, ms:900});
  const valid = {id:'abcdefgh-1234', language:'de', startedAt:'2026-11-29T10:00:00.000Z', finishedAt:'2026-11-29T10:06:00.000Z', ending:'done',
    answers:[answer('letters', 'G', ['g', 'q', 'p', 'd'], 0, 0), answer('digital', '19:00', ['night', 'evening', 'morning', 'midday'], 1, null)]};
  const checked = readSkillTest(valid);
  assert.deepEqual(checked.answers.map(a => a.outcome), ['correct', 'unknown']);
  const none = answer('pictures', 'dog', ['cat', 'car', 'sun', 'key', 'none'], 4, 4);
  assert.deepEqual(readSkillTest({...valid, answers:[none, {...none, questionId:'pictures:cat', chosen:null}]}).answers.map(a => a.outcome), ['correct', 'unknown']);
  assert.deepEqual(checked.results.find(r => r.area === 'letters'), {area:'letters', asked:1, correct:1, unknown:0, level:'open'});
  for (const invalid of [
    {...valid, id:'x'}, {...valid, ending:'won'}, {...valid, startedAt:'yesterday'}, {...valid, answers:[]},
    {...valid, answers:[{...valid.answers[0], area:'chess'}]}, {...valid, answers:[{...valid.answers[0], answer:4}]}, {...valid, answers:[{...valid.answers[0], answer:-1}]},
    {...valid, answers:[{...valid.answers[0], questionId:'numbers:1'}]}, {...valid, answers:[valid.answers[0], valid.answers[0]]},
    {...valid, answers:[{...valid.answers[0], options:['<b>', 'a']}]}, {...valid, answers:[{...valid.answers[0], ms:-1}]}
  ]) assert.equal(readSkillTest(invalid), null);
});

test('only a paired tablet can save tests, saving twice is harmless, and the circle can read them back', async t => {
  const db = openDb(':memory:');
  const app = await buildServer({db, logger:false, devLogin:true, cookieSecret:'test-secret-test-secret-test-secret'});
  t.after(() => app.close());
  const login = await app.inject({method:'POST', url:'/auth/dev/login', payload:{name:'Carer', subject:'carer'}});
  const session = `sokn_session=${login.cookies[0].value}`;
  const circle = (await app.inject({method:'POST', url:'/api/circles', headers:{cookie:session}, payload:{name:'Family'}})).json();
  const pairing = (await app.inject({method:'POST', url:`/api/circles/${circle.id}/pairings`, headers:{cookie:session}})).json();
  const paired = await app.inject({method:'POST', url:`/api/pair/${pairing.pairing_url.split('/').pop()}`});
  const device = `sokn_device=${paired.cookies[0].value}`;
  const tasks = buildTest(bank, seeded(3));
  // Reading is answered right every time; numbers are answered wrong until the area stops.
  const answers = [];
  for (let index = 0; index !== -1 && index < tasks.length; index = nextIndex(tasks, answers.map(a => ({area:tasks[a.index].area, outcome:outcome(tasks[a.index], a.chosen)})), index + 1)) {
    const task = tasks[index];
    answers.push({index, chosen:task.area === 'numbers' ? (task.answer + 1) % OPTIONS : task.area === 'letters' ? null : task.answer, ms:2000});
  }
  const sent = record({id:'test-0001', language:'de', startedAt:'2026-11-29T10:00:00.000Z', finishedAt:'2026-11-29T10:07:00.000Z', ending:'done', test:tasks, answers});

  assert.equal((await app.inject({method:'POST', url:'/api/skills/tests', payload:sent})).statusCode, 404);
  assert.equal((await app.inject({method:'POST', url:'/api/skills/tests', headers:{cookie:device}, payload:{...sent, ending:'won'}})).statusCode, 400);
  assert.deepEqual((await app.inject({method:'POST', url:'/api/skills/tests', headers:{cookie:device}, payload:sent})).json(), {ok:true});
  assert.equal((await app.inject({method:'POST', url:'/api/skills/tests', headers:{cookie:device}, payload:sent})).json().duplicate, true);

  for (const cookie of [session, device]) {
    const {tests} = (await app.inject({url:`/api/circles/${circle.id}/skills`, headers:{cookie}})).json();
    assert.equal(tests.length, 1);
    const byArea = Object.fromEntries(tests[0].results.map(r => [r.area, r]));
    assert.deepEqual(byArea.pictures, {area:'pictures', asked:6, correct:6, unknown:0, level:'can'});
    assert.deepEqual(byArea.reading, {area:'reading', asked:6, correct:6, unknown:0, level:'can'});
    assert.deepEqual(byArea.numbers, {area:'numbers', asked:3, correct:0, unknown:0, level:'not-yet'});
    assert.deepEqual(byArea.letters, {area:'letters', asked:3, correct:0, unknown:3, level:'not-yet'});
    assert.equal(tests[0].answers.length, 6 + 6 + 3 + 3 + 6 + 6 + 6);
    assert.equal(tests[0].answers[0].options.length, OPTIONS + 1, 'the first task is a picture task with the "none" card');
  }
  assert.equal((await app.inject({url:`/api/circles/${circle.id}/skills`})).statusCode, 404);
  assert.match((await app.inject('/holg/skills/')).body, /data-page-section="skills"/);
  assert.match((await app.inject('/holg/')).body, /href="\/holg\/skills\/"/);
});
