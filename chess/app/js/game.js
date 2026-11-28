// Game state for HOLG Chess: rules come from chess.js; this adds the player/computer turn flow,
// undo by whole turns, saving, and a small computer opponent. No DOM access, so it can be tested in Node.
import { Chess } from '../vendor/chess.js/chess.js';

export const PLAYER = 'w';
export const LEVELS = [0, 1, 2];
const VALUES = {p:100, n:300, b:310, r:500, q:900, k:0};
const MATE = 100000;

export class Game {
  constructor(moves = []) {
    this.chess = new Chess();
    for (const san of moves) {
      try { this.chess.move(san); } catch { break; } // ignore a corrupted tail of a saved game
    }
  }

  static restore(json) {
    try {
      const data = JSON.parse(json);
      return new Game(Array.isArray(data?.moves) ? data.moves.filter(m => typeof m === 'string') : []);
    } catch { return new Game(); }
  }

  serialize() { return JSON.stringify({moves:this.chess.history()}); }
  fen() { return this.chess.fen(); }
  turn() { return this.chess.turn(); }
  pieceAt(square) { return this.chess.get(square) || null; }
  lastMove() { return this.chess.history({verbose:true}).at(-1) || null; }
  canUndo() { return this.chess.history().length > 0; }

  /** Legal moves of the player's piece on `square` (promotions only as queen). */
  targets(square) {
    if (this.turn() !== PLAYER || this.isOver()) return [];
    const piece = this.pieceAt(square);
    if (!piece || piece.color !== PLAYER) return [];
    return this.chess.moves({square, verbose:true}).filter(m => !m.promotion || m.promotion === 'q');
  }

  /** Player move; pawns are always promoted to a queen. Returns the move or null if illegal. */
  play(from, to) {
    if (!this.targets(from).some(m => m.to === to)) return null;
    return this.chess.move({from, to, promotion:'q'});
  }

  /** Let the computer reply. `random` is injectable for tests. */
  computerMove(level = 0, random = Math.random) {
    if (this.turn() === PLAYER || this.isOver()) return null;
    const move = chooseMove(this.chess, level, random);
    return this.chess.move(move);
  }

  /** Take back the last whole turn: the computer's reply and the player's move before it. */
  undoTurn() {
    if (!this.canUndo()) return false;
    if (this.turn() === PLAYER) this.chess.undo(); // computer's move
    if (this.canUndo()) this.chess.undo();          // player's move
    return true;
  }

  isOver() { return this.chess.isGameOver(); }
  inCheck() { return this.chess.inCheck(); }

  /** Square of the king of the side to move, when in check. */
  checkedKing() {
    if (!this.inCheck()) return null;
    const color = this.turn();
    for (const row of this.chess.board()) for (const cell of row) {
      if (cell && cell.type === 'k' && cell.color === color) return cell.square;
    }
    return null;
  }

  /** null while playing; otherwise {result:'win'|'loss'|'draw'} from the player's view. */
  outcome() {
    if (!this.isOver()) return null;
    if (this.chess.isCheckmate()) return {result: this.turn() === PLAYER ? 'loss' : 'win'};
    return {result:'draw'};
  }
}

function evaluate(chess) {
  // Material plus a small bonus for central pieces, from Black's (the computer's) view.
  let score = 0;
  for (const row of chess.board()) for (const cell of row) {
    if (!cell) continue;
    const file = cell.square.charCodeAt(0) - 97, rank = Number(cell.square[1]) - 1;
    const centre = cell.type === 'k' ? 0 : 6 - (Math.abs(3.5 - file) + Math.abs(3.5 - rank));
    const value = VALUES[cell.type] + centre * 3;
    score += cell.color === 'b' ? value : -value;
  }
  return score;
}

function terminalScore(chess, depth) {
  if (chess.isCheckmate()) return chess.turn() === 'b' ? -MATE - depth : MATE + depth;
  return 0; // any draw
}

function chooseMove(chess, level, random) {
  const moves = chess.moves({verbose:true});
  if (level <= 0) {
    // Very easy: mostly random, takes a free piece now and then.
    const captures = moves.filter(m => m.captured);
    const pool = captures.length && random() < 0.3 ? captures : moves;
    return pool[Math.floor(random() * pool.length)];
  }
  let best = null, bestScore = -Infinity;
  for (const move of moves) {
    chess.move(move);
    let score;
    if (chess.isGameOver()) score = terminalScore(chess, 1);
    else if (level === 1) score = evaluate(chess);
    else score = Math.min(...chess.moves({verbose:true}).map(reply => {
      chess.move(reply);
      const value = chess.isGameOver() ? terminalScore(chess, 0) : evaluate(chess);
      chess.undo();
      return value;
    }));
    chess.undo();
    score += random() * (level === 1 ? 60 : 25); // a little variety, more at the easier level
    if (score > bestScore) { bestScore = score; best = move; }
  }
  return best;
}
