# Stars (Sterne)

Stars is the second game in HOLG's **Spielen** (Play) section: an arcade space shooter in the style of early-80s fixed-screen shooters, built to be played with **one finger of one hand** and **without reading**. It is opened from the Stars card on `/holg/play/` and is served at `/stars/`. Its name, look and shapes are its own.

## How to play

- **Tap to fire.** Each tap (anywhere on the field or beside it) is one shot at that place: the ship glides below the tapped place and fires when it gets there. A small ring marks where a waiting shot will go. If the ship cannot get there within 2 seconds, it fires from where it is.
- **Hold and drag to steer** without firing more. The finger's movement is smoothed, so a trembling hand does not make the ship jitter. Only the first finger counts; a second touch (thumb, palm) is ignored.
- Two volleys can be in the air at once, so wild tapping does not help, aiming does.
- **Energy** (bar of 10 cells, bottom right): every volley costs one cell, every hit gives it back, and shooting down a leader, a splitter or a mothership core gives one more. So only misses cost. Below 3 cells the bar turns coral and refills by itself, one cell every 1 s / 1.5 s / 2 s depending on the speed level, so nobody is stuck without shots. Tapping with an empty bar only clicks and lights the bar up once. The bar is full at the start of every wave and after a lost ship; in bonus waves shots are free (the bar is faded).
- **Combo:** hits in a row without a miss raise a multiplier (×2 after 5 hits, ×3 after 10, up to ×5), shown in gold next to the score. A volley that hits nothing ends it, and so does losing a ship. Shots swallowed by the mothership's hull count as neither.
- **Power-ups:** now and then a shot-down enemy (leaders more often) drops a capsule. Fly below it to catch it: **three shots** fanning out (10 s), a **shield** that takes one hit (blue ring), **slow time** (6 s, enemies and bullets at half speed, the field turns slightly green) or a **battery** that fills the energy bar. Active ones are shown below the score.
- **Splitters** (turquoise, the middle row from wave 2) break into two fast shards when shot. The shards rush down past the ship on both sides and leave at the bottom.
- Enemies fly in along curved paths, settle into a swaying formation at the top and break off to dive at the ship. Green and lilac enemies need one hit; gold leaders need two and turn coral after the first. Every enemy is worth double while it is out of the formation.
- **Every 6th wave brings the mothership:** a wide ship swaying at the top with three glowing cores, escorted by one row of drones. Shots on the hull are swallowed; each core needs several hits (more on faster levels and on later visits) and grows darker as it wears down. It fires fans of bullets. Shooting out all three cores gives a large bonus.
- **Every 4th wave is a bonus wave:** enemies only fly past and never shoot. Afterwards the field shows how many were hit (e.g. `18 / 24`); hitting all of them gives extra points.
- Start with 3 ships (spare ships are shown bottom left). An extra ship comes at 1,500 points and then every 5,000.
- After losing a ship, at the start of each wave and after a shield hit, the ship blinks and cannot be hit for a moment.
- When the last ship is lost, a large card shows 🏆 (new record) or ★ and the score, with a button to look at the field and one to play again.

On screen there are only numbers and icons: score with combo multiplier and active power-ups (top left), record ★ (top centre), wave with a flag (top right). Points won rise as small numbers from where they were won.

### Controls (bottom bar, in the thumb zone)

| Button | Does |
|---|---|
| ‖ / ▶ (large) | Pause / continue. Continuing shows 3-2-1 first, so nobody is hit by surprise. |
| 🔊 / 🔇 | Sound on / off. |
| ●○○ | Speed 1–3; tap to change. Starts at 1 (slowest: one diver at a time, few and slow bullets). |
| ⟳ | New game, after a ✓ / ✕ confirmation (straight away if nothing would be lost). |
| ✋ | Moves the controls to the other hand's side. |

The game also pauses by itself when the app is left (another app, screen off) and when the device is rotated. In portrait the bar sits along the bottom edge, with the large Pause button in the corner on the chosen hand's side; on landscape tablets it becomes a column beside the field, on that side. The back link sits in the top corner on the *other* side.

For caregivers and testing: with a mouse, hold the button to steer; on a keyboard, ← → (or A D) steer, ↑ (or W) fires and Space or P pauses.

Saved on the device (`localStorage`): `holg-stars-level`, `holg-stars-hand`, `holg-stars-sound`, `holg-stars-high` (record), and `holg-stars-game` – the running game at the start of its current wave, so reopening resumes there. The language follows the HOLG setting (`holg-language`, `de` / `en`).

### Accessibility

- With `prefers-reduced-motion`, background stars stand still, explosions are smaller, the beam stripes do not move and the invulnerable ship is shown faded instead of blinking.
- Nothing flashes faster than 2.5 times a second.
- The ship's hit box is smaller than its drawing; enemies are hit generously.
- Sound is made with WebAudio in `js/sound.js` (no sound files) and starts with the first touch. Every game event passes through `playSound()` in `js/stars.js`. It can be turned off with 🔊.
- The field shakes slightly when the ship is hit or a mothership core breaks, but not with `prefers-reduced-motion`. Mothership cores show damage by growing darker, never by flashing.

## Structure

```
app/
├── index.html
├── sw.js             # offline copy of the game's files
├── css/stars.css     # layout, HOLG look, controls, dialogs
├── js/stars.js       # screen: canvas drawing, steering and tapping, controls, dialogs, frame loop
├── js/sound.js       # sounds made with WebAudio
└── js/game.js        # game state without DOM: ship, aimed shots, energy, flights, formation, dives,
                      # splitters, mothership, power-ups, combo, hits, waves, save
```

`game.js` uses a fixed time step (`update(dt, {targetX, dir, fire})`, where `fire` is a tapped x or `true`) in a logical field of 224 × 288 units and takes an injectable random source, so runs repeat exactly. It reports what happened as events (`drainEvents()`), which the screen turns into particles, rising points, saving and sound. The per-level tuning is the `TUNING` table at the top of `game.js`.

`game.js` is tested in `sokn/api/test/stars.test.js` (`npm test` in `sokn/api`). There is no third-party code.

## Run locally

From `sokn/api`, run `npm start` and open **http://localhost:3000/stars/**. Set `STARS_DIR` to serve the app from another location (the Docker image uses `/stars/app`). Static files are read when the server starts, so restart the server after adding new files.

## Offline

The game needs no server while playing. `app/sw.js` (scope `/stars/`, cache `holg-stars-v1`) saves the game's files on the device the first time Stars is opened. It loads from the network first, so updates arrive whenever the device is online. **When you add, rename or remove a file in `app/`, update the `CORE` list in `sw.js` and bump the cache version.** A test fails if a file is missing from the list.

## Not yet

- No sound, no music.
- No escorts flying with diving leaders, no enemies that change shape.
