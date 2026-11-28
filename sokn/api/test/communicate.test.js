import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { resolve, parsePath, formatPath, validate, MAX_CHOICES } from '../../../shell/app/communicate/menu.js';
import { pickVoice, tapGuard } from '../../../shell/app/speech.js';
import { buildServer } from '../src/server.js';
import { openDb } from '../src/db.js';

const shellDir = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..', 'shell', 'app');
const menu = JSON.parse(fs.readFileSync(path.join(shellDir, 'communicate', 'menu.json'), 'utf8'));

test('the shipped Mitteilen menu is complete in both languages and fits on one screen per level', () => {
  assert.deepEqual(validate(menu), []);
  assert.ok(menu.items.length <= MAX_CHOICES);
  assert.deepEqual(menu.quick.slice(0, 3).map(item => item.id), ['yes', 'no', 'help']);
  assert.equal(menu.quick.find(item => item.id === 'help').tone, 'urgent');
});

test('menu validation rejects what would break the screen', () => {
  const leaf = id => ({id, icon:'🍎', label:{de:'A', en:'A'}, say:{de:'A.', en:'A.'}});
  const base = {quick:[leaf('yes')], items:[{...leaf('food'), items:[leaf('apple')]}]};
  assert.deepEqual(validate(base), []);
  const deep = structuredClone(base);
  deep.items[0].items[0].items = [{...leaf('b'), items:[{...leaf('c'), items:[leaf('d')]}]}];
  assert.match(validate(deep).join(), /deeper than 3/);
  const crowded = structuredClone(base);
  crowded.items[0].items = Array.from({length:9}, (_, index) => leaf(`item-${index}`));
  assert.match(validate(crowded).join(), /too many items/);
  const missing = structuredClone(base);
  delete missing.items[0].items[0].say.en;
  assert.match(validate(missing).join(), /missing en text/);
  const duplicate = structuredClone(base);
  duplicate.items.push(leaf('food'));
  assert.match(validate(duplicate).join(), /duplicate/);
});

test('paths resolve to the chosen nodes and unknown paths are rejected', () => {
  assert.deepEqual(resolve(menu, ['food', 'hot']).map(node => node.id), ['food', 'hot']);
  assert.equal(resolve(menu, ['food', 'hot', 'meatball']).at(-1).say.de, 'Ich möchte eine Frikadelle.');
  assert.deepEqual(resolve(menu, []), []);
  assert.equal(resolve(menu, ['food', 'nothing']), null);
  assert.equal(resolve(menu, ['food', 'snack', 'deeper']), null);
  assert.deepEqual(parsePath(formatPath(['food', 'hot'])), ['food', 'hot']);
  assert.equal(formatPath([]), '');
});

test('speech picks a local voice for the language and ignores double taps', () => {
  const voices = [
    {lang:'en-US', localService:true}, {lang:'de-AT', localService:true},
    {lang:'de-DE', localService:false}, {lang:'de_DE', localService:true}
  ];
  assert.equal(pickVoice(voices, 'de'), voices[3]);
  assert.equal(pickVoice(voices, 'en'), voices[0]);
  assert.equal(pickVoice([], 'de'), null);
  let time = 0;
  const allow = tapGuard(700, () => time);
  assert.equal(allow(), true);
  time = 300;
  assert.equal(allow(), false);
  time = 1000;
  assert.equal(allow(), true);
});

test('the shell offline cache lists every shell file, and each one is served', async t => {
  const source = fs.readFileSync(path.join(shellDir, 'sw.js'), 'utf8');
  const core = new Function(`return ${source.match(/const CORE = (\[[\s\S]*?\]);/)[1]}`)();
  const files = fs.readdirSync(shellDir, {recursive:true})
    .map(file => file.replaceAll('\\', '/'))
    .filter(file => fs.statSync(path.join(shellDir, file)).isFile() && file !== 'sw.js')
    .map(file => `/holg/${file.replace(/(^|\/)index\.html$/, '$1')}`);
  assert.deepEqual(files.filter(file => !core.includes(file)), [], 'files missing from the offline list in shell/app/sw.js');
  const app = await buildServer({db:openDb(':memory:'), logger:false});
  t.after(() => app.close());
  for (const url of core) assert.equal((await app.inject(url)).statusCode, 200, url);
  const home = await app.inject('/holg/');
  assert.match(home.body, /href="\/holg\/communicate\/"/);
  const page = await app.inject('/holg/communicate/');
  assert.match(page.body, /data-page-section="communicate"/);
});
