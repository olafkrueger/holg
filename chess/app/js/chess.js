// HOLG Chess screen: tap a piece, tap a target. Board drawing by cm-chessboard, rules in game.js.
import { Chessboard, BORDER_TYPE } from '../vendor/cm-chessboard/src/Chessboard.js';
import { Markers, MARKER_TYPE } from '../vendor/cm-chessboard/src/extensions/markers/Markers.js';
import { Game, PLAYER, LEVELS } from './game.js';

const translations = {
  de: {
    back:'Zurück', backLabel:'Zurück zu Spielen', boardLabel:'Schachbrett', controlsLabel:'Spiel',
    yourTurn:'Du bist dran', thinking:'Ich überlege …', undoLabel:'Zug zurücknehmen', newLabel:'Neues Spiel',
    levelLabel:'Schwierigkeit {n} von 3 – tippen zum Ändern', handLabel:'Bedienung für die andere Hand',
    newQuestion:'Neues Spiel?', yes:'Ja', no:'Nein', lookLabel:'Brett ansehen', againLabel:'Nochmal spielen',
    win:'Gewonnen!', loss:'Verloren', draw:'Unentschieden', title:'Schach'
  },
  en: {
    back:'Back', backLabel:'Back to games', boardLabel:'Chessboard', controlsLabel:'Game',
    yourTurn:'Your turn', thinking:'Thinking …', undoLabel:'Take back move', newLabel:'New game',
    levelLabel:'Difficulty {n} of 3 – tap to change', handLabel:'Controls for the other hand',
    newQuestion:'New game?', yes:'Yes', no:'No', lookLabel:'Look at the board', againLabel:'Play again',
    win:'You won!', loss:'You lost', draw:'Draw', title:'Chess'
  }
};
const RESULT_ICONS = {win:'🏆', loss:'♚', draw:'🤝'};
const KEYS = {game:'holg-chess-game', level:'holg-chess-level', hand:'holg-chess-hand', language:'holg-language'};
const SELECTED = {class:'holg-selected', slice:'markerSquare'};
const LAST = {class:'holg-last', slice:'markerSquare'};
const CHECK = {class:'holg-check', slice:'markerSquare'};
const COMPUTER_DELAY = 600;

const store = {
  get(key) { try { return localStorage.getItem(key); } catch { return null; } },
  set(key, value) { try { localStorage.setItem(key, value); } catch (error) { console.warn('Could not save', key, error); } }
};

const language = store.get(KEYS.language) in translations ? store.get(KEYS.language) : 'de';
const text = translations[language];
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
const $ = selector => document.querySelector(selector);

let game = Game.restore(store.get(KEYS.game));
let level = LEVELS.includes(Number(store.get(KEYS.level))) ? Number(store.get(KEYS.level)) : 0;
let hand = store.get(KEYS.hand) === 'left' ? 'left' : 'right';
let selected = null;
let computerTimer = null;
let resultShown = false;

// ---- Static text ----
document.documentElement.lang = language;
document.title = `${text.title} – HOLG`;
document.querySelectorAll('[data-text]').forEach(el => { el.textContent = text[el.dataset.text]; });
document.querySelectorAll('[data-label]').forEach(el => el.setAttribute('aria-label', text[el.dataset.label]));

// ---- Board ----
const board = new Chessboard($('#board'), {
  position: game.fen(),
  assetsUrl: '/chess/vendor/cm-chessboard/assets/',
  style: {cssClass:'default', showCoordinates:false, borderType:BORDER_TYPE.none, animationDuration: reduceMotion ? 0 : 300},
  extensions: [{class:Markers, props:{autoMarkers:null}}]
});

// 'click' tolerates a little finger movement, unlike the library's own drag-based move input.
board.enableSquareSelect('click', event => {
  const square = event.square || event.event.target.closest?.('[data-square]')?.getAttribute('data-square');
  if (square) onSquare(square);
});

function onSquare(square) {
  if (game.turn() !== PLAYER || game.isOver()) return;
  if (selected) {
    if (square === selected) { select(null); return; }
    if (game.play(selected, square)) { select(null); afterMove(); return; }
  }
  // Tapping another own piece switches the selection; anything else clears it.
  select(game.targets(square).length ? square : null);
}

function select(square) {
  selected = square;
  board.removeMarkers(SELECTED);
  board.removeLegalMovesMarkers();
  if (square) {
    board.addMarker(SELECTED, square);
    board.addLegalMovesMarkers(game.targets(square));
  }
}

async function afterMove() {
  store.set(KEYS.game, game.serialize());
  await board.setPosition(game.fen(), !reduceMotion);
  render();
  if (game.turn() !== PLAYER && !game.isOver()) scheduleComputer();
}

function scheduleComputer() {
  clearTimeout(computerTimer);
  document.body.classList.add('thinking');
  renderStatus();
  // Let the status repaint before the (blocking) search runs.
  computerTimer = setTimeout(() => requestAnimationFrame(() => setTimeout(() => {
    computerTimer = null;
    game.computerMove(level);
    document.body.classList.remove('thinking');
    afterMove();
  }, 0)), COMPUTER_DELAY);
}

function cancelComputer() {
  clearTimeout(computerTimer);
  computerTimer = null;
  document.body.classList.remove('thinking');
}

// ---- Rendering ----
function render() {
  board.removeMarkers(LAST);
  board.removeMarkers(CHECK);
  const last = game.lastMove();
  if (last) { board.addMarker(LAST, last.from); board.addMarker(LAST, last.to); }
  const king = game.checkedKing();
  if (king) board.addMarker(CHECK, king);
  renderStatus();
  renderControls();
  const outcome = game.outcome();
  if (outcome && !resultShown) showResult(outcome.result);
}

function renderStatus() {
  const thinking = document.body.classList.contains('thinking');
  $('.status-icon').textContent = thinking ? '♟' : '♙';
  $('.status-text').textContent = thinking ? text.thinking : text.yourTurn;
  $('.status').hidden = game.isOver();
}

function renderControls() {
  $('#undo').disabled = !game.canUndo();
  document.querySelectorAll('.level-dots i').forEach((dot, i) => dot.classList.toggle('on', i <= level));
  $('#level').setAttribute('aria-label', text.levelLabel.replace('{n}', level + 1));
  document.body.dataset.hand = hand;
}

function showResult(result) {
  resultShown = true;
  const dialog = $('#game-over');
  dialog.className = `sheet result-${result}`;
  dialog.querySelector('.result-icon').textContent = RESULT_ICONS[result];
  dialog.querySelector('.result-text').textContent = text[result];
  dialog.showModal();
}

function newGame() {
  cancelComputer();
  game = new Game();
  resultShown = false;
  select(null);
  afterMove();
}

// ---- Controls ----
$('#undo').addEventListener('click', () => {
  cancelComputer();
  if (!game.undoTurn()) return;
  resultShown = false;
  select(null);
  afterMove();
});

$('#level').addEventListener('click', () => {
  level = (level + 1) % LEVELS.length;
  store.set(KEYS.level, String(level));
  renderControls();
});

$('#hand').addEventListener('click', () => {
  hand = hand === 'right' ? 'left' : 'right';
  store.set(KEYS.hand, hand);
  renderControls();
});

$('#new-game').addEventListener('click', () => {
  if (!game.canUndo()) return; // nothing to throw away
  $('#confirm-new').showModal();
});

for (const dialog of [$('#confirm-new'), $('#game-over')]) {
  dialog.addEventListener('click', event => {
    const choice = event.target.closest('button')?.value;
    if (event.target === dialog) { dialog.close(); return; } // tap outside closes
    if (!choice) return;
    dialog.close();
    if (choice === 'yes' || choice === 'again') newGame();
  });
}

render();
if (game.turn() !== PLAYER && !game.isOver()) scheduleComputer(); // resumed while the computer was to move

if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('/chess/sw.js').catch(error => console.error('Chess offline registration failed', error));
}
