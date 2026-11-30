import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { loadHolgConfig } from '../src/holg-config.js';
import { buildServer } from '../src/server.js';
import { openDb } from '../src/db.js';

test('installation configuration is validated and served to the shell', async t => {
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'holg-config-'));
  t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));
  const file=path.join(dir,'config.json');
  const config={displayName:'  Alex  ',defaultLanguage:'en',sections:{visits:true,speaking:false,practice:true,play:false}};
  fs.writeFileSync(file,JSON.stringify(config));
  const profile=loadHolgConfig(file);
  assert.equal(profile.displayName,'Alex');
  assert.equal(profile.defaultLanguage,'en');
  assert.equal(profile.sections.speaking,false);
  assert.equal(profile.sections.communicate,true,'configurations written before Mitteilen existed still show it');
  assert.equal(profile.sections.skills,true,'configurations written before the Test section existed still show it');
  fs.writeFileSync(file,JSON.stringify({...config,sections:{...config.sections,communicate:false}}));
  assert.equal(loadHolgConfig(file).sections.communicate,false);
  const app=await buildServer({db:openDb(':memory:'),logger:false,holgConfig:profile});
  t.after(()=>app.close());
  const response=await app.inject('/holg/config.json');
  assert.equal(response.statusCode,200);
  assert.equal(response.headers['cache-control'],'no-store');
  assert.deepEqual(response.json(),profile);
  assert.equal((await app.inject('/holg/')).statusCode,200);
  const playPage=await app.inject('/holg/play/');
  assert.equal(playPage.statusCode,200);
  assert.match(playPage.body,/href="\/chess\/"/);
  const chessPage=await app.inject('/chess/');
  assert.equal(chessPage.statusCode,200);
  assert.match(chessPage.body,/<title>Schach – HOLG<\/title>/);
  assert.equal((await app.inject('/chess/js/chess.js')).statusCode,200);
  const pairingPage=await app.inject('/pair/example');
  assert.equal(pairingPage.statusCode,200);
  assert.match(pairingPage.headers['content-type'],/text\/html/);
  assert.equal(pairingPage.headers['cache-control'],'no-store');
  assert.equal((await app.inject('/api/pair/unknown')).statusCode,404);
});

test('rate limit applies to the API but not to page and asset loads', async t => {
  const app=await buildServer({db:openDb(':memory:'),logger:false,rateLimitMax:3});
  t.after(()=>app.close());
  for (let i=0;i<10;i++) assert.equal((await app.inject('/chess/js/game.js')).statusCode,200);
  const codes=[];
  for (let i=0;i<5;i++) codes.push((await app.inject('/api/vapid-public-key')).statusCode);
  assert.deepEqual(codes,[200,200,200,429,429]);
});

test('invalid or missing installation configuration fails explicitly', t => {
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'holg-config-'));
  t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));
  const file=path.join(dir,'config.json');
  assert.throws(()=>loadHolgConfig(file),/Cannot read HOLG configuration/);
  const valid={displayName:'Alex',defaultLanguage:'de',sections:{visits:true,speaking:true,practice:true,play:true}};
  for (const invalid of [
    {...valid,displayName:'  '},
    {...valid,defaultLanguage:'fr'},
    {...valid,sections:{...valid.sections,play:'true'}},
    {...valid,sections:{...valid.sections,communicate:'yes'}},
    {...valid,sections:{...valid.sections,skills:1}},
    {...valid,sections:{...valid.sections,unknown:true}},
    {...valid,sections:{visits:true,speaking:true,practice:true}},
    {...valid,secret:'not-public'}
  ]) {
    fs.writeFileSync(file,JSON.stringify(invalid));
    assert.throws(()=>loadHolgConfig(file),/Invalid HOLG configuration/);
  }
});
