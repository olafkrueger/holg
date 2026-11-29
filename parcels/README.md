# Parcels (Paketzentrale)

Parcels is the third game in HOLG's **Spielen** (Play) section: an arcade sorting game played with **one finger of one hand**. It is opened from the Paketzentrale card on `/holg/play/` and served at `/parcels/`. Underneath it is reading practice: each parcel has a written word, and it goes into the chute with the matching picture. No instructions need to be read; the belt, the chutes and the green tick explain it.

## How to play

- A parcel with a word on its label (HUND, Hund or *Hund* in handwriting) moves along the belt. **Tap the chute with the matching picture.** The parcel flies into it, the chute shows a green tick, and points rise from it.
- **Quicker is worth more:** a parcel sorted soon after it arrives earns up to 10 extra points.
- **A wrong chute is never a dead end.** The parcel sits on that chute for a moment with a red cross, then goes into the right chute, which shows a green tick. So the word and its picture are always seen together. It earns no points and ends the combo.
- A parcel that reaches the end of the belt goes to its right chute by itself, in the same way.
- **Combo:** right sorts in a row raise the multiplier (×2 after 5, ×3 after 10, up to ×5), shown in gold beside the score.
- **Express parcels** have a gold label and a lightning badge. They are faster and worth double. They only start on an empty belt, so they never run into another parcel.
- A day is **five shifts** of ten parcels each. Ten dots below the belt show the shift's parcels: green when sorted right, grey otherwise. At the end of a shift there are 0–3 stars (3, 6 or 9 right sorts) and the count, e.g. `8 / 10`. A shift with all ten right gives a bonus, and three stars bring confetti (not when the device asks for less motion). After the fifth shift a large card shows 🏆 (new record) or ★ and the score.

### The hidden learning

The level button (●○○) decides how the chutes behave:

- **Level 1** – a gentle start: the chutes keep their pictures for the whole shift, so the same few words are sorted again and again.
- **Level 2** – every parcel brings **new pictures**: the right one is always among them, in a different place (never three times in a row in the same place), and the same word never comes twice in a row. The pictures grow into the chutes as the parcel arrives. Only one parcel is on the belt at a time, and the chutes only change once the last parcel has landed, so a parcel that went to the wrong chute still flies to the right picture.
- **Level 3** – as level 2, with a quicker belt.

Every shift asks a little more:

| Shift | Chutes | Labels | Also |
|---|---|---|---|
| 1 | 2 | capitals (HUND) | one parcel at a time |
| 2 | 3 | capitals | express parcels |
| 3 | 3 | capitals and as usually written (Hund) | |
| 4 | 4 | capitals and usual spelling | look-alike words: at least two chutes share a first letter (BROT, BUCH, BALL…), so the whole word must be read; on level 1 two parcels can be on the belt |
| 5 | 4 | as shift 4, plus handwriting | Vereinfachte Ausgangsschrift, Schulausgangsschrift and Grundschrift, as in **Was ich kann** |

The belt gets a little faster with each shift (7 % per shift). Words that were sorted wrongly or missed **come back**: on level 1 they are put among the next shift's chutes, and on every level parcels for them come more often, until they have been sorted right again. This only lives in the running game.

The words and pictures are the same as in **Was ich kann** (`shell/app/skills/items.json`), and so are the handwriting fonts. A new word there also appears here; it needs a German and an English word.

### Controls (bottom bar, in the thumb zone)

The same as in Stars: ‖ / ▶ pause (continuing shows 3-2-1 first), 🔊 / 🔇 sound, ●○○ level 1–3 (see above; a parcel needs 12, 11 or 8 seconds for the belt in the first shift; a change applies from the next parcel), ⟳ new game after a ✓ / ✕ confirmation, ✋ moves the controls to the other hand's side. The game pauses by itself when the app is left or the device is rotated.

Only the first finger counts; a second touch (thumb, palm) is ignored, and a second tap within a quarter of a second does not sort another parcel, so a trembling hand does not sort twice. The gaps between chutes count for the nearer chute.

For caregivers and testing: keys 1–4 tap the chutes in reading order (left to right, then top to bottom); Space or P pauses.

Saved on the device (`localStorage`): `holg-parcels-level`, `holg-parcels-hand`, `holg-parcels-sound`, `holg-parcels-high` (record), and `holg-parcels-game`: the running game at the start of its current shift, with its score and the words still to repeat. Nothing is sent to the server. The language follows the HOLG setting (`holg-language`, `de` / `en`).

### Accessibility

- With `prefers-reduced-motion`, the belt ribs stand still, a parcel on the wrong chute does not shake, bursts are smaller and there is no confetti.
- Nothing flashes. Right and wrong are shown by shape as well as colour (tick and cross).
- Words are large, dark on white; long words shrink to fit their label.

## Structure

```
app/
├── index.html
├── sw.js             # offline copy of the game's files (and the shared words and fonts)
├── css/parcels.css   # layout, HOLG look, controls, dialogs (the same as Stars)
├── js/parcels.js     # screen: loading words and fonts, canvas drawing, tapping, controls, dialogs, frame loop
├── js/sound.js       # sounds made with WebAudio
└── js/game.js        # game state without DOM: shifts, chutes, parcels, sorting, combo, words that come back, save
```

`game.js` uses a fixed time step (`update(dt, {tap})`, where `tap` is a chute index) in a logical field of 240 × 360 units and takes the picture bank, the language and an injectable random source, so runs repeat exactly. It reports what happened as events (`drainEvents()`), which the screen turns into marks on the chutes, rising points, saving and sound. The shifts are the `SHIFTS` table and the levels (belt time, changing chutes) the `TUNING` table at the top of `game.js`.

`game.js` is tested in `sokn/api/test/parcels.test.js` (`npm test` in `sokn/api`). There is no third-party code; the handwriting fonts are those of Was ich kann (SIL Open Font License).

## Run locally

From `sokn/api`, run `npm start` and open **http://localhost:3000/parcels/**. Set `PARCELS_DIR` to serve the app from another location (the Docker image uses `/parcels/app`). Static files are read when the server starts, so restart the server after adding new files.

## Offline

The game needs no server while playing. `app/sw.js` (scope `/parcels/`, cache `holg-parcels-v2`) saves the game's files, `items.json` and the three handwriting fonts on the device the first time Parcels is opened. It loads from the network first. **When you add, rename or remove a file in `app/`, update the `CORE` list in `sw.js` and bump the cache version.** A test fails if a file is missing from the list.

## Not yet

- No parcels for words that match none of the chutes (a "return" chute).
- No numbers or letters on parcels; the same belt could sort digits to amounts, or capitals to small letters.
