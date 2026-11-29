import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { AREAS, QUESTIONS_PER_ROUND, OPTIONS_PER_QUESTION, buildRound, sayTime, outcome, shouldStop, summarise, record, validateBank }
  from '../../../shell/app/skills/check.js';
import { buildServer, readSkillRound } from '../src/server.js';
import { openDb } from '../src/db.js';

const shellDir = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..', 'shell', 'app');
const bank = JSON.parse(fs.readFileSync(path.join(shellDir, 'skills', 'items.json'), 'utf8'));
// A small seeded generator, so each run checks many different but reproducible rounds.
const seeded = seed => () => (seed = (seed * 1664525 + 1013904223) % 4294967296) / 4294967296;

test('the shipped pictures are complete in both languages', () => {
  assert.deepEqual(validateBank(bank), []);
  const broken = structuredClone(bank);
  delete broken.pictures[0].say.en;
  broken.pictures[1].id = broken.pictures[2].id;
  const problems = validateBank(broken).join();
  assert.match(problems, /missing say\.en/);
  assert.match(problems, /duplicate id/);
});

test('every round is short, has distinct options and a correct answer', () => {
  for (const area of AREAS) for (let seed = 1; seed <= 200; seed++) {
    const round = buildRound(bank, area, seeded(seed));
    assert.equal(round.length, QUESTIONS_PER_ROUND, area);
    assert.equal(new Set(round.map(question => question.id)).size, round.length, `${area}: questions repeat`);
    for (const question of round) {
      const values = question.options.map(option => option.value);
      assert.equal(new Set(values).size, values.length, `${question.id}: options repeat`);
      assert.equal(values.length, question.kind === 'match' ? 2 : OPTIONS_PER_QUESTION, question.id);
      assert.ok(question.answer >= 0 && question.answer < values.length, question.id);
      if (question.kind === 'pick') assert.equal(values[question.answer], question.target, question.id);
      // Every stored round must also be accepted by the server.
    }
    const answers = round.map(() => ({chosen:0, ms:1200}));
    const stored = record({id:`round-${seed}-${area}`, area, language:'de', startedAt:new Date().toISOString(), finishedAt:new Date().toISOString(), questions:round, answers});
    assert.ok(readSkillRound({...stored, ending:'done'}), `${area}: server rejects a valid round`);
  }
});

test('the correct answer is not always in the same place', () => {
  const positions = new Set();
  for (let seed = 1; seed <= 30; seed++) for (const question of buildRound(bank, 'letters', seeded(seed))) positions.add(question.answer);
  assert.deepEqual([...positions].sort(), [0, 1, 2]);
});

test('reading never puts the word into what is said, and the match answer fits the pair', () => {
  for (let seed = 1; seed <= 50; seed++) for (const question of buildRound(bank, 'reading', seeded(seed))) {
    assert.ok(question.show);
    if (question.kind === 'match') assert.equal(question.answer === 0, question.show.value === question.show.word);
  }
});

test('times are said as people say them', () => {
  assert.equal(sayTime('03:00', 'de', 'analog'), '3 Uhr');
  assert.equal(sayTime('03:30', 'de', 'analog'), 'halb 4');
  assert.equal(sayTime('12:30', 'de', 'analog'), 'halb 1');
  assert.equal(sayTime('03:30', 'en', 'analog'), 'half past 3');
  assert.equal(sayTime('15:30', 'de', 'digital'), '15 Uhr 30');
  assert.equal(sayTime('15:00', 'en', 'digital'), "3 o'clock in the afternoon");
  assert.equal(sayTime('08:30', 'en', 'digital'), '8:30 in the morning');
});

test('a round ends early after two misses in a row, and "I don’t know" counts as a miss but not as wrong', () => {
  const question = {answer:1};
  assert.equal(outcome(question, 1), 'correct');
  assert.equal(outcome(question, 0), 'wrong');
  assert.equal(outcome(question, null), 'unknown');
  assert.equal(shouldStop(['correct', 'wrong']), false);
  assert.equal(shouldStop(['wrong', 'unknown']), true);
  assert.equal(shouldStop(['wrong', 'correct', 'wrong']), false);
  assert.equal(shouldStop(['correct', 'correct', 'wrong', 'correct']), true);
  assert.deepEqual(summarise(['correct', 'unknown', 'wrong']), {asked:3, correct:1, unknown:1, endedEarly:true});
});

test('the server checks rounds and works out the outcome itself', () => {
  const valid = {id:'abcdefgh-1234', area:'letters', language:'de', startedAt:'2026-11-28T10:00:00.000Z', finishedAt:'2026-11-28T10:01:00.000Z', ending:'done',
    answers:[{questionId:'letters:A', kind:'pick', options:['B', 'A', 'K'], answer:1, chosen:1, ms:900}, {questionId:'letters:M', kind:'pick', options:['M', 'N', 'W'], answer:0, chosen:null, ms:3000}]};
  assert.deepEqual(readSkillRound(valid).answers.map(answer => answer.outcome), ['correct', 'unknown']);
  for (const invalid of [
    {...valid, area:'unknown'}, {...valid, id:'x'}, {...valid, ending:'won'}, {...valid, startedAt:'yesterday'}, {...valid, answers:[]},
    {...valid, answers:[{...valid.answers[0], answer:5}]}, {...valid, answers:[{...valid.answers[0], questionId:'numbers:1'}]},
    {...valid, answers:[{...valid.answers[0], options:['<script>', 'A']}]}, {...valid, answers:[{...valid.answers[0], ms:-1}]}
  ]) assert.equal(readSkillRound(invalid), null);
});

test('only a paired tablet can save rounds, saving twice is harmless, and the circle can read them back', async t => {
  const db = openDb(':memory:');
  const app = await buildServer({db, logger:false, devLogin:true, cookieSecret:'test-secret-test-secret-test-secret'});
  t.after(() => app.close());
  const login = await app.inject({method:'POST', url:'/auth/dev/login', payload:{name:'Carer', subject:'carer'}});
  const session = `sokn_session=${login.cookies[0].value}`;
  const circle = (await app.inject({method:'POST', url:'/api/circles', headers:{cookie:session}, payload:{name:'Family'}})).json();
  const pairing = (await app.inject({method:'POST', url:`/api/circles/${circle.id}/pairings`, headers:{cookie:session}})).json();
  const paired = await app.inject({method:'POST', url:`/api/pair/${pairing.pairing_url.split('/').pop()}`});
  const device = `sokn_device=${paired.cookies[0].value}`;
  const round = {id:'round-0001', area:'clock', language:'de', startedAt:'2026-11-28T10:00:00.000Z', finishedAt:'2026-11-28T10:01:00.000Z', ending:'misses',
    answers:[{questionId:'clock:03:00', kind:'pick', options:['03:00', '07:00', '11:00'], answer:0, chosen:2, ms:4000},
      {questionId:'clock:05:00', kind:'pick', options:['09:00', '05:00', '01:00'], answer:1, chosen:null, ms:6000}]};

  assert.equal((await app.inject({method:'POST', url:'/api/skills/rounds', payload:round})).statusCode, 404);
  assert.equal((await app.inject({method:'POST', url:'/api/skills/rounds', headers:{cookie:device}, payload:{...round, area:'chess'}})).statusCode, 400);
  assert.deepEqual((await app.inject({method:'POST', url:'/api/skills/rounds', headers:{cookie:device}, payload:round})).json(), {ok:true});
  assert.equal((await app.inject({method:'POST', url:'/api/skills/rounds', headers:{cookie:device}, payload:round})).json().duplicate, true);

  for (const cookie of [session, device]) {
    const {rounds} = (await app.inject({url:`/api/circles/${circle.id}/skills`, headers:{cookie}})).json();
    assert.equal(rounds.length, 1);
    assert.equal(rounds[0].correct, 0);
    assert.equal(rounds[0].unknown, 1);
    assert.deepEqual(rounds[0].answers.map(answer => answer.outcome), ['wrong', 'unknown']);
    assert.deepEqual(rounds[0].answers[0].options, ['03:00', '07:00', '11:00']);
  }
  assert.equal((await app.inject({url:`/api/circles/${circle.id}/skills`})).statusCode, 404);
  const page = await app.inject('/holg/skills/');
  assert.match(page.body, /data-page-section="skills"/);
  assert.match((await app.inject('/holg/')).body, /href="\/holg\/skills\/"/);
});
