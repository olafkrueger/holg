# HOLG

HOLG is a suite of small, accessible apps for stroke survivors who have lost speech and reading ability. The shell is the starting point for the suite; Sókn is its visitor calendar.

## Run locally

From `sokn/api`, run `npm install` and `npm start`, then open **http://localhost:3000/holg/**. The existing Sókn app remains at **http://localhost:3000/**, including its circle links, authentication, API and separate installation. The same server serves both; see [Sókn's README](sokn/README.md) for configuration and Docker instructions. Development login must not be used in production.

The HOLG shell is installable separately. Its service worker is scoped to `/holg/` and caches the shell and shared design tokens for offline use. Sókn retains its root-scoped worker and its own cache; opening Sókn offline requires its own assets to have been cached previously. The shell does not provide offline access to live visits or authentication.

The shell defaults to German; use DE / EN in the header to change its language. This choice applies to the shell; Sókn currently uses German.

## Configure a dedicated installation

Each installation serves one person's HOLG from the same codebase. Copy `shell/config.example.json` **outside the repository**, set the display name, default language (`de` or `en`) and which sections are visible, and set `HOLG_CONFIG_PATH` to its absolute path before starting the server. Restart after changes. Without this variable, the example values for Holger are used. Invalid or unreadable configuration stops the server rather than silently using another person's settings. The language switch on a device overrides the configured default.

Configuration is public to anyone who can reach the server and is cached on the device for offline use. Do not put credentials, invitation links, medical information, training results or other sensitive data in it. Use a separate deployment, `DB_PATH`, cookie secret and persistent data volume for each person; configuration is not an account or an access-control boundary. Back up the database securely. The future sections remain placeholders even when enabled; no training or game data is collected by this frame.

To connect visits, a caregiver opens Sókn at `/`, signs in, creates the calendar once and saves the displayed administration link securely. In the administration page, create a one-time pairing link and open it on the person's tablet. After pairing, **Besuche** opens that calendar directly. An unpaired tablet sees a request for help rather than a creation form. Existing visitor links, accounts and calendars remain valid. Pairing is device-specific; clearing cookies or changing devices requires pairing again. Keep administration and pairing links private.

For Docker, mount the configuration file read-only and set `HOLG_CONFIG_PATH` to its path inside the container (for example `-v /local/holg-config.json:/config/holg.json:ro -e HOLG_CONFIG_PATH=/config/holg.json`). Mount a separate `/data` volume per installation as described in Sókn's README.

## Sub-app convention

Each sub-app lives in its own directory at the repository root:

- `shell/app/` – shared starting point, translations, manifest and scoped service worker
- `shell/app/play/` – the **Spielen** section (`/holg/play/`), listing the games
- `chess/app/` – the first game, Chess (Schach), served at `/chess/`, playable with one hand against the computer
- `stars/app/` – the second game, Stars (Sterne), served at `/stars/`, an arcade space shooter steered with one finger
- `<app>/app/` – static frontend
- `<app>/api/` – backend, only when needed
- `<app>/README.md` – run, environment and deployment notes

Sub-apps share the same calm, icon-led Material 3 approach but keep their data and deployment simple. The first sub-app is [`Sókn`](sokn/), a private visitor calendar. The shell reuses Sókn's design tokens at `/css/tokens.css`.

To add a future section, create its directory and frontend, expose it at a distinct URL, and replace its “Kommt später” card in `shell/app/index.html` with a link. Add German and English labels in `shell/app/shell.js`, keep an obvious link back to `/holg/`, and update the shell's service-worker cache version when its cached files change. To add a game, create `<game>/app/`, serve it at its own URL in `sokn/api/src/server.js` (with a `<GAME>_DIR` setting in `config.js` and a `COPY` line in the Dockerfile), and add its launch card to `shell/app/play/index.html`. If the new app needs offline support, use a distinct service-worker scope and cache prefix so it cannot delete another app's caches. Add an `api/` only if the app needs a backend.