# Chess (Schach)

Chess is the first game in HOLG's **Spielen** (Play) section, built to be played with **one hand** and **without reading**. The player has White and plays against the computer. It is opened from the Chess card on `/holg/play/` and is served at `/chess/`.

## How to play

- **Tap a piece**: it turns blue and its possible moves show as dots (or rings on pieces that can be taken). **Tap a dot** to move. Tapping the piece again, or an empty square, deselects it, and tapping another of your pieces selects that one instead. Nothing has to be dragged; tapping works even if the finger moves a little.
- After about half a second the computer replies, and its move is highlighted in yellow. A king in check is shown in red.
- Pawns that reach the last row automatically become a queen.
- When the game ends, a large card shows 🏆 (won), ♚ (lost) or 🤝 (draw), with a button to look at the board and one to play again.

### Controls (bottom bar, in the thumb zone)

| Button | Does |
|---|---|
| ↶ (large) | Takes back your last move and the computer's reply. Unlimited. |
| ●○○ | Difficulty 1–3; tap to change. Starts at 1 (easiest). |
| ⟳ | New game, after a ✓ / ✕ confirmation. |
| ✋ | Moves the controls to the other hand's side. |

In portrait the bar sits along the bottom edge, with the large Undo button in the corner on the chosen hand's side. On landscape tablets the bar becomes a column beside the board, on that side. The back link sits in the top corner on the *other* side, so it is hard to hit by accident.

The game, difficulty and hand side are saved on the device (`localStorage`: `holg-chess-game`, `holg-chess-level`, `holg-chess-hand`) and restored when the app is reopened. The language follows the HOLG setting (`holg-language`, `de` / `en`).

## Structure

```
app/
├── index.html
├── sw.js                # offline copy of the game's files
├── css/chess.css        # layout, HOLG look, board colours and markers
├── js/chess.js          # screen: taps, markers, controls, dialogs
├── js/game.js           # game state without DOM: rules, turns, undo, save, computer
└── vendor/              # third-party code, unchanged (do not edit)
    ├── chess.js/        # rules
    └── cm-chessboard/   # board drawing
```

`game.js` is tested in `sokn/api/test/chess.test.js` (`npm test` in `sokn/api`).

## Third-party code

| Library | Version | License | Used for | Files copied |
|---|---|---|---|---|
| [chess.js](https://github.com/jhlywa/chess.js) | 1.4.0 | BSD-2-Clause | Legal moves, check, mate, draws | `dist/esm/chess.js`, `LICENSE` |
| [cm-chessboard](https://github.com/shaack/cm-chessboard) | 8.15.8 | MIT | Board and pieces | `src/` (core, `model/`, `view/`, `lib/`, `extensions/markers/`), `assets/chessboard.css`, the markers CSS + sprite, `assets/pieces/standard.svg`, `LICENSE` |

The files are copied unchanged, except that the source-map comment was removed from `chess.js`. To update a library, download it with `npm pack <name>@<version>` and copy the same files again.

The board's own drag-based move input is not used. It treats any finger movement over 4 px as a drag, which is unreliable for shaky hands, so the app listens for plain `click` events on squares instead.

## Computer opponent

The opponent is a small search in `game.js`, built on chess.js:

| Level | Behaviour |
|---|---|
| 1 | Random moves; takes a piece now and then |
| 2 | Looks one move ahead (material + centre), with some randomness |
| 3 | Looks two moves ahead, so it avoids simple blunders and finds mate in one |

`js-chess-engine` (MIT) was considered, but it ships only as CommonJS, which browsers cannot load without a build step.

## Run locally

From `sokn/api`, run `npm start` and open **http://localhost:3000/chess/**. Set `CHESS_DIR` to serve the app from another location (the Docker image uses `/chess/app`). Static files are read when the server starts, so restart the server after adding new files.

## Offline

The game needs no server while playing. `app/sw.js` (a service worker, scope `/chess/`, cache `holg-chess-v1`) also saves the game's files on the device the first time Chess is opened, so it starts without a network connection or with the server off. The HOLG start page and the games page have their own offline copy (the shell's service worker), so the whole way in works offline once each page has been opened online once.

It loads from the network first, so updates arrive whenever the device is online; the saved copy is only used when that fails. **When you add, rename or remove a file in `app/`, update the `CORE` list in `sw.js` and bump the cache version.** A test in `sokn/api/test/chess.test.js` fails if a file is missing from the list.

## Not yet

- No sound, no playing as Black, no two-player mode.
