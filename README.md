# HOLG

HOLG is a suite of small, accessible apps for people with speech and reading difficulties, and for the family and carers around them. Everything is used with pictures rather than text. The shell is the starting point for the suite; Sókn is its visitor calendar.

## Run locally

From `sokn/api`, run `npm install` and `npm start`, then open **http://localhost:3000/holg/**. The existing Sókn app remains at **http://localhost:3000/**, including its circle links, authentication, API and separate installation. The same server serves both; see [Sókn's README](sokn/README.md) for configuration and Docker instructions. Development login must not be used in production.

The HOLG shell is installable separately. Its service worker is scoped to `/holg/` and caches the shell and shared design tokens for offline use. Sókn retains its root-scoped worker and its own cache; opening Sókn offline requires its own assets to have been cached previously. The shell does not provide offline access to live visits or authentication.

The shell defaults to German; use DE / EN in the header to change its language. This choice applies to the shell; Sókn currently uses German.

## Configure a dedicated installation

Each installation serves one person's HOLG from the same codebase. Copy `shell/config.example.json` **outside the repository**, set the display name, default language (`de` or `en`) and which sections are visible (`communicate` and `skills` may be left out of older files and are then shown), and set `HOLG_CONFIG_PATH` to its absolute path before starting the server. Restart after changes. Without this variable, the example values for Holger are used. Invalid or unreadable configuration stops the server rather than silently using another person's settings. The language switch on a device overrides the configured default. An optional `theme` (`sand`, `nacht`, `wald`, `konfetti` or `kontrast`) sets the installation's colours; without it, the device's dark mode picks `nacht` or `sand`. The palette button in the header overrides it on that device.

Configuration is public to anyone who can reach the server and is cached on the device for offline use. Do not put credentials, invitation links, medical information, training results or other sensitive data in it. Use a separate deployment, `DB_PATH`, cookie secret and persistent data volume for each person; configuration is not an account or an access-control boundary. Back up the database securely. The future sections remain placeholders even when enabled; no game data is collected. **Test** stores results on the server (see below); **Üben** keeps its results on the tablet only.

To connect visits, a caregiver opens Sókn at `/`, signs in, creates the calendar once and saves the displayed administration link securely. In the administration page, create a one-time pairing link and open it on the person's tablet. After pairing, **Besuche** opens that calendar directly. An unpaired tablet sees a request for help rather than a creation form. Existing visitor links, accounts and calendars remain valid. Pairing is device-specific; clearing cookies or changing devices requires pairing again. Keep administration and pairing links private.

For Docker, mount the configuration file read-only and set `HOLG_CONFIG_PATH` to its path inside the container (for example `-v /local/holg-config.json:/config/holg.json:ro -e HOLG_CONFIG_PATH=/config/holg.json`). Mount a separate `/data` volume per installation as described in Sókn's README.

## Landing page and demo

`/holg/welcome/` explains HOLG to people who are interested: who it is for, each section, how setting up works, the themes and common questions, in German and English. The start page links to it in its footer. It shows the logo with its pronunciation, /hœlɡ/, and a button that says the name with the device's voice. It has its own ink-and-teal look taken from the logo (`welcome.css`): light, or dark when the device uses the Nacht theme, and plain black and white with Kontrast. The other themes only change the tablet pages.

**Demo sofort starten** on that page calls `POST /api/demo`. The server creates a throwaway calendar for "Alex" with example visitors (Anna, Ben, Clara with a dog, Deniz) and visits from today over the next week, signs the browser in as the family member "Sam" (an administrator of that calendar) and pairs the browser as the tablet. While the demo runs, `/holg/config.json` shows every section for that browser only, and an orange bar on every HOLG page leads to the family view (`/c/<slug>?view=visitor`) and ends the demo. The test saves to the demo calendar like on a real tablet.

A demo ends with **Demo beenden** (`DELETE /api/demo`) or after 24 hours; the server then deletes the calendar with its visits, test results and demo people (checked at start-up, hourly and on each new demo). At most 500 demos run at once and one browser may start five per minute. A browser already paired to a real calendar, or signed in to a real account, is refused and left untouched, so a person's tablet cannot lose its pairing by tapping the demo.

The demo is on by default during development and off when `NODE_ENV=production`, unless `HOLG_DEMO=1` is set; `HOLG_DEMO=0` turns it off everywhere. Turn it on only for a public demo installation, not for a person's own installation.

## Themes

All colours live in `sokn/app/css/tokens.css`, served at `/css/tokens.css` and shared by the shell, Sókn and Chess (Stars keeps its own space look). `/css/theme.js`, loaded as a plain script right after `tokens.css` in each page's `<head>`, sets `data-theme` on `<html>` before the page paints: the choice made on the device, else the installation's `theme`, else the system's dark mode. The five themes are **Sand** (warm, light, the default), **Nacht** (dark), **Wald** (calm green), **Konfetti** (bright) and **Kontrast** (black on white with strong outlines and no decoration). Large headings use Fraunces (SIL Open Font License, `sokn/app/css/fonts/OFL.txt`); body text stays the device's sans-serif for legibility.

Use the `--md-sys-color-*` and `--holg-*` tokens rather than fixed colours in new styles, so every theme works. Each section has a tint pair (`--holg-tint-coral` with `--holg-tint-coral-ink`, and sky, sage, sun, gold, lilac, sea). A new theme needs a block in `tokens.css`, its name in `THEMES` in `theme.js` and `sokn/api/src/holg-config.js` (a test keeps them in step), a swatch in `shell.js` and a card on the landing page.

## Mitteilen

Mitteilen lets someone who cannot speak or read say what they need or feel by tapping pictures. Each tap speaks a sentence immediately with the device's own voice and shows it in large text for the person listening. Topics go down at most three levels, and every level speaks something useful, so stopping early still says something: **Essen** → "Ich habe Hunger.", **Warm** → "Ich möchte etwas Warmes essen.", **Frikadelle** → "Ich möchte eine Frikadelle." Every level below the topics has **Etwas anderes**, which tells the listener to ask yes/no questions. The quick bar (Ja, Nein, Hilfe, Schmerzen, Toilette, Trinken) stays at the bottom of every screen; **Hilfe** plays a short chime before speaking.

The pictures and sentences live in `shell/app/communicate/menu.json`, in German and English. To change them, edit that file, keep at most 9 topics and at most 8 choices per level, and do not reorder existing entries without telling the person, because they find pictures by position. Run `npm test` in `sokn/api` to check the file, and bump the shell's service-worker cache version so tablets pick up the change. An icon is an emoji, or `body:head`, `body:chest`, `body:belly`, `body:back`, `body:arm`, `body:leg` or `body:whole` for a figure with that region marked. The menu is public and cached on the device; do not put names, photos or medical details of a particular person in it.

Speech uses the browser's built-in voices, which work offline when the device has a German voice installed (on Android, install the German voice in the system's text-to-speech settings). If no voice is available, the page says so and shows the sentence only. Nothing that is tapped is recorded.

## Test

Test (`/holg/skills/`) finds out what someone can read and recognise, without making it feel like an exam. It is one test with seven kinds of matching task, taking turns. Nothing is spoken and no instructions need to be read: each task shows one thing at the top and four answers below, plus **?** for "Weiß ich nicht" (I don't know).

| Area | At the top | Four answers |
|---|---|---|
| Bilder (warm-up) | a picture | pictures plus a fifth card **Nicht dabei** (not here) showing the picture crossed out; in three of the six tasks no picture is the same or belongs with it (`related` in `items.json`), and that card is right |
| Wörter (reading) | a written word, half in capitals (HUND), half as usually written (Hund) | pictures |
| Schreibschrift | the same six words in handwriting, two each in Vereinfachte Ausgangsschrift, Schulausgangsschrift and the modern Grundschrift | pictures |
| Zahlen (numbers) | a digit 1–9 | groups of that many things, with neighbouring amounts as distractors |
| Buchstaben (letters) | a letter, half capital and half small | the same letter in the other case among look-alikes such as b, d, p and q |
| Uhr (clock face) | a written time such as 3:30 | clock faces, including swapped hands and the hour one off |
| Digitale Uhr | a 24-hour time such as 19:00 | pictures of the sky at four times at least four hours apart, at most one at night: by day the sun on its arc from 6 (left) to 18 o'clock (right), at night its own picture with the moon on an arc from 18 to 6 o'clock, highest at midnight |

The first area shows whether the person understands the tasks at all; if it goes badly, the other results say little. **?** always means only "I don't know" and is never the right answer. Each area has six tasks. With four answers, someone who guesses gets five or six right in fewer than 1 of 200 tests, so **can** (5–6 right) is a reliable result; 3–4 is **partly** and 0–2 is **not yet**. After three misses an area can no longer reach "can", so it gets no further tasks; this keeps the test short (at most 42 tasks) for someone who finds an area hard. As soon as a card is tapped, a green tick marks the match and, if the tapped card was another one, a red cross marks that card. No text needs to be read. At the end there is a burst of confetti (not after a pause, and not when the device asks for less motion). There, and on the start page of the section, the person sees only stars for right answers and **Sicher** where the result is clear, with no sentence that could read as a verdict.

Pictures, words and the things to count live in `shell/app/skills/items.json`. The handwriting fonts are Playwrite DE VA, SAS and Grund (SIL Open Font License, `shell/app/skills/fonts/OFL.txt`), reduced to A–Z, a–z, Ä, Ö, Ü, ä, ö, ü and ß; a new word with other letters needs the fonts subset again. Tasks are generated and scored in `shell/app/skills/check.js`, which `npm test` in `sokn/api` checks, including the guessing odds above. The server repeats the scoring rules (`SKILLS` in `sokn/api/src/server.js`), and a test keeps both in step. Bump the shell's service-worker cache version when these files change.

Each finished or paused test is kept on the tablet and sent to `POST /api/skills/tests`. Only a paired tablet can save. On an unpaired or offline tablet, tests wait on the device (up to 30) and are sent later. The server works out each answer's outcome and each area's level itself, then stores them with every answer: the task, the four options in the order shown, the position tapped, right, wrong or "I don't know", and the time taken. Recording the position helps notice when someone consistently misses one side of the screen. Members of the calendar and the paired tablet can read the tests at `GET /api/circles/<circleId>/skills`. There is no caregiver page yet. These results are personal health-related data: keep them in the database, never in the public configuration, and back them up securely.

## Üben

Üben (`/holg/practice/`) collects practice exercises, the way Spielen collects games. Each exercise is a card on that page.

**Buchstaben** (`/holg/practice/trace/`) shows one big letter at a time, to be traced with a finger. Choose Druckschrift or Schreibschrift (Vereinfachte Ausgangsschrift, the same font as in Test) and capital or small letters (A–Z with Ä, Ö, Ü; a–z with ä, ö, ü, ß); the page always opens with capital print letters. Tap **Los geht’s** to start with the first letter that has fewer than three stars, or tap a letter. Every letter is drawn as large as the screen allows, as one dimmed area (the letter with a soft margin) showing where the finger should go. **Nochmal** wipes the drawing, **Fertig** scores it with up to three stars, and **Weiter** moves to the next letter. The letter grid shows each letter’s best stars. Nothing is spoken and nothing needs to be read.

Scoring compares the drawing with the letter on a small grid (`shell/app/practice/trace/tracing.js`, tested by `npm test`): **Vollständig** is the share of the letter that the finger passed near, **Genau** the share of the drawing that stayed near the letter, and the score (0–100) is the two multiplied, so scribbling over everything and tracing only half a letter both score low. 35, 60 and 80 points give one, two and three stars. Stroke order and direction are not scored, because the fonts do not say how a letter is written. Print letters use the device’s own sans-serif font, so they look slightly different on different devices.

Every scored letter is kept on the tablet (up to 3000 attempts, oldest dropped first) with its score, both parts, the time taken and the number of strokes. **Ergebnisse** at the bottom of the letter page shows, per script, case and letter, the attempts, best, average and latest score and when it was last practised. These results are not sent to the server yet and are lost when the browser’s data is cleared.

## Sub-app convention

Each sub-app lives in its own directory at the repository root:

- `shell/app/` – shared starting point, translations, manifest and scoped service worker
- `shell/app/play/` – the **Spielen** section (`/holg/play/`), listing the games
- `shell/app/practice/` – the **Üben** section (`/holg/practice/`), listing the exercises; `practice/trace/` is letter tracing (see above)
- `shell/app/skills/` – the **Test** section (`/holg/skills/`): one picture-matching test that shows what someone can do
- `shell/app/communicate/` – the **Mitteilen** section (`/holg/communicate/`): tap a picture and the device says the sentence aloud (see below)
- `shell/app/welcome/` – the landing page (`/holg/welcome/`) that explains HOLG and starts the demo (see above)
- `shell/app/speech.js` – shared speech output for sections that speak
- `chess/app/` – the first game, Chess (Schach), served at `/chess/`, playable with one hand against the computer
- `stars/app/` – the second game, Stars (Sterne), served at `/stars/`, an arcade space shooter steered with one finger
- `parcels/app/` – the third game, Parcels (Paketzentrale), served at `/parcels/`: sort parcels by the word on their label into the chute with the matching picture, reading practice as an arcade game ([README](parcels/README.md))
- `<app>/app/` – static frontend
- `<app>/api/` – backend, only when needed
- `<app>/README.md` – run, environment and deployment notes

`shell.js` adds the navigation to every shell page except the landing page: a rail on the left on wide screens and a tab bar at the bottom below 900 px, always visible rather than in a hidden menu. Sections that an installation hides are hidden there too. On narrow screens Mitteilen leaves out the tab bar to keep the whole screen for pictures; its back button leads home. Each section has its own drawing (line art in `index.html` and the section pages), coloured by the section's tint.

Sub-apps share the same calm, icon-led Material 3 approach but keep their data and deployment simple. The first sub-app is [`Sókn`](sokn/), a private visitor calendar. The shell reuses Sókn's design tokens and theme script at `/css/tokens.css` and `/css/theme.js` (see Themes).

To add a future section, create its directory and frontend, expose it at a distinct URL, and replace its “Kommt später” card in `shell/app/index.html` with a link. Add German and English labels in `shell/app/shell.js`, keep an obvious link back to `/holg/`, and update the shell's service-worker cache version when its cached files change. To add a game, create `<game>/app/`, serve it at its own URL in `sokn/api/src/server.js` (with a `<GAME>_DIR` setting in `config.js` and a `COPY` line in the Dockerfile), and add its launch card to `shell/app/play/index.html`. If the new app needs offline support, use a distinct service-worker scope and cache prefix so it cannot delete another app's caches. Add an `api/` only if the app needs a backend.