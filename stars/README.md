# Stars (Sterne)

Stars is the second game in HOLG's **Spielen** (Play) section: an arcade space shooter in the style of early-80s fixed-screen shooters, built to be played with **one finger of one hand** and **without reading**. It is opened from the Stars card on `/holg/play/` and is served at `/stars/`. Its name, look and shapes are its own.

## How to play

- **Put a finger on the field** (anywhere on it or beside it) and the ship glides to below the finger. The finger's movement is smoothed, so a trembling hand does not make the ship jitter. A **tap** works too: the ship flies to the tapped place and stays there. Only the first finger steers; a second touch (thumb, palm) is ignored.
- **Firing is automatic.** There is no fire button. Two shots can be on screen at once.
- Enemies fly in along curved paths, settle into a swaying formation at the top and break off to dive at the ship. Green and lilac enemies need one hit; gold leaders need two and turn coral after the first. Every enemy is worth double while it is out of the formation.
- **Capture and rescue:** a leader may dive, stop and lower a blue beam. If the ship stays in the beam, it is carried to the formation (that costs a ship). Shooting that leader frees the ship, which then flies along beside the player's ship as a **twin**: two shots at a time, a wider target. A hit on the twin costs only that half, not a life.
- **Every 4th wave is a bonus wave:** enemies only fly past and never shoot. Afterwards the field shows how many were hit (e.g. `18 / 24`); hitting all of them gives extra points.
- Start with 3 ships (spare ships are shown bottom left). An extra ship comes at 1,500 points and then every 5,000.
- After losing a ship, at the start of each wave and after a twin hit, the ship blinks and cannot be hit for a moment.
- When the last ship is lost, a large card shows 🏆 (new record) or ★ and the score, with a button to look at the field and one to play again.

On screen there are only numbers and icons: score (top left), record ★ (top centre), wave with a flag (top right).

### Controls (bottom bar, in the thumb zone)

| Button | Does |
|---|---|
| ‖ / ▶ (large) | Pause / continue. Continuing shows 3-2-1 first, so nobody is hit by surprise. |
| ●○○ | Speed 1–3; tap to change. Starts at 1 (slowest: one diver at a time, few and slow bullets). |
| ⟳ | New game, after a ✓ / ✕ confirmation (straight away if nothing would be lost). |
| ✋ | Moves the controls to the other hand's side. |

The game also pauses by itself when the app is left (another app, screen off) and when the device is rotated. In portrait the bar sits along the bottom edge, with the large Pause button in the corner on the chosen hand's side; on landscape tablets it becomes a column beside the field, on that side. The back link sits in the top corner on the *other* side.

For caregivers and testing: with a mouse, hold the button to steer; on a keyboard, ← → (or A D) steer and Space or P pauses.

Saved on the device (`localStorage`): `holg-stars-level`, `holg-stars-hand`, `holg-stars-high` (record), and `holg-stars-game` – the running game at the start of its current wave, so reopening resumes there. The language follows the HOLG setting (`holg-language`, `de` / `en`).

### Accessibility

- With `prefers-reduced-motion`, background stars stand still, explosions are smaller, the beam stripes do not move and the invulnerable ship is shown faded instead of blinking.
- Nothing flashes faster than 2.5 times a second.
- The ship's hit box is smaller than its drawing; enemies are hit generously.
- No sound yet. Every game event passes through `playSound()` in `js/stars.js`, the hook for adding it.

## Structure

```
app/
├── index.html
├── sw.js             # offline copy of the game's files
├── css/stars.css     # layout, HOLG look, controls, dialogs
├── js/stars.js       # screen: canvas drawing, steering, controls, dialogs, frame loop
└── js/game.js        # game state without DOM: ship, flights, formation, dives, capture/rescue, hits, waves, save
```

`game.js` uses a fixed time step (`update(dt, {targetX, dir})`) in a logical field of 224 × 288 units and takes an injectable random source, so runs repeat exactly. It reports what happened as events (`drainEvents()`), which the screen turns into particles, saving and (later) sound. The per-level tuning is the `TUNING` table at the top of `game.js`.

`game.js` is tested in `sokn/api/test/stars.test.js` (`npm test` in `sokn/api`). There is no third-party code.

## Run locally

From `sokn/api`, run `npm start` and open **http://localhost:3000/stars/**. Set `STARS_DIR` to serve the app from another location (the Docker image uses `/stars/app`). Static files are read when the server starts, so restart the server after adding new files.

## Offline

The game needs no server while playing. `app/sw.js` (scope `/stars/`, cache `holg-stars-v1`) saves the game's files on the device the first time Stars is opened. It loads from the network first, so updates arrive whenever the device is online. **When you add, rename or remove a file in `app/`, update the `CORE` list in `sw.js` and bump the cache version.** A test fails if a file is missing from the list.

## Not yet

- No sound, no music.
- No escorts flying with diving leaders, no enemies that change shape.
