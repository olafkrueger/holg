import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Game, LEVELS } from '../../../chess/app/js/game.js';
import { buildServer } from '../src/server.js';
import { openDb } from '../src/db.js';

const appDir = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..', 'chess', 'app');

test('offline cache lists every file the game needs, and each one is served', async t => {
  const source = fs.readFileSync(path.join(appDir, 'sw.js'), 'utf8');
  const CB = '/chess/vendor/cm-chessboard';
  const core = new Function('CB', `return ${source.match(/const CORE = (\[[\s\S]*?\]);/)[1]}`)(CB);
  const appFiles = fs.readdirSync(appDir, {recursive:true})
    .map(file => file.replaceAll('\\', '/'))
    .filter(file => fs.statSync(path.join(appDir, file)).isFile() && file !== 'sw.js' && !file.endsWith('LICENSE'))
    .map(file => file === 'index.html' ? '/chess/' : `/chess/${file}`);
  assert.deepEqual(appFiles.filter(file => !core.includes(file)), [], 'files missing from the offline list in chess/app/sw.js');
  const app = await buildServer({db:openDb(':memory:'), logger:false});
  t.after(() => app.close());
  for (const url of [...core, '/chess/sw.js']) assert.equal((await app.inject(url)).statusCode, 200, url);
});

const seeded = (seed = 1) => () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };

test('player selects only own pieces and gets their legal targets', () => {
  const game = new Game();
  assert.deepEqual(game.targets('e2').map(m => m.to).sort(), ['e3','e4']);
  assert.equal(game.targets('e7').length, 0, 'black piece is not selectable');
  assert.equal(game.targets('e4').length, 0, 'empty square');
  assert.equal(game.play('e2','e5'), null, 'illegal move is rejected');
  assert.ok(game.play('e2','e4'));
  assert.equal(game.targets('d2').length, 0, 'no input while the computer is to move');
});

test('computer replies with a legal move on every level', () => {
  for (const level of LEVELS) {
    const game = new Game(['e4']);
    const move = game.computerMove(level, seeded(level + 3));
    assert.ok(move, `level ${level} moved`);
    assert.equal(move.color, 'b');
    assert.equal(game.turn(), 'w');
  }
});

test('stronger levels take a free queen and give mate in one', () => {
  // The white queen on b5 can be taken by the pawn on a6.
  const hanging = new Game(['d4','e5','Qd3','a6','Qd2','b6','Qd3','h6','Qb5']);
  for (const level of [1, 2]) {
    const game = new Game(hanging.chess.history());
    assert.equal(game.computerMove(level, seeded(7)).captured, 'q', `level ${level}`);
  }
  // Fool's mate for Black: after f3 e5 g4, Qh4 is mate.
  const mate = new Game(['f3','e5','g4']);
  assert.equal(mate.computerMove(2, seeded(9)).san, 'Qh4#');
  assert.deepEqual(mate.outcome(), {result:'loss'});
  assert.equal(mate.checkedKing(), 'e1');
});

test('undo takes back a whole turn and save/restore keeps the game', () => {
  const game = new Game();
  game.play('e2','e4');
  game.computerMove(0, seeded());
  game.play('d2','d4');
  const saved = game.serialize();
  const restored = Game.restore(saved);
  assert.equal(restored.fen(), game.fen());
  assert.equal(restored.turn(), 'b', 'computer still to move after reload');
  restored.computerMove(0, seeded(2));
  assert.ok(restored.undoTurn());
  assert.equal(restored.chess.history().length, 2, 'player move and reply removed');
  assert.ok(restored.undoTurn());
  assert.equal(restored.chess.history().length, 0);
  assert.equal(restored.undoTurn(), false);
  assert.equal(Game.restore('not json').chess.history().length, 0);
  assert.equal(Game.restore('{"moves":["e4","Ke7x"]}').chess.history().length, 1, 'corrupted tail is ignored');
});

test('pawns are promoted to a queen automatically', () => {
  const game = new Game();
  game.chess.load('8/P6k/8/8/8/8/8/K7 w - - 0 1');
  assert.equal(game.play('a7','a8').promotion, 'q');
  assert.equal(game.pieceAt('a8').type, 'q');
});
