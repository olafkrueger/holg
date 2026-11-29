import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadHolgConfig } from './holg-config.js';
const here = path.dirname(fileURLToPath(import.meta.url));

export function loadConfig(overrides = {}) {
  const e = process.env;
  const baseUrl = (e.BASE_URL || 'http://localhost:3000').replace(/\/$/, '');
  return {
    port: Number(e.PORT || 3000),
    host: e.HOST || '0.0.0.0',
    baseUrl,
    secureCookies: baseUrl.startsWith('https://'),
    dbPath: e.DB_PATH || path.join(here, '..', 'data', 'sokn.db'),
    appDir: e.APP_DIR || path.join(here, '..', '..', 'app'),
    shellDir: e.SHELL_DIR || path.join(here, '..', '..', '..', 'shell', 'app'),
    chessDir: e.CHESS_DIR || path.join(here, '..', '..', '..', 'chess', 'app'),
    starsDir: e.STARS_DIR || path.join(here, '..', '..', '..', 'stars', 'app'),
    parcelsDir: e.PARCELS_DIR || path.join(here, '..', '..', '..', 'parcels', 'app'),
    holgConfig: loadHolgConfig(e.HOLG_CONFIG_PATH),
    devLogin: e.DEV_LOGIN === '1' || e.NODE_ENV !== 'production',
    // The public demo (see demo.js): on during development, and in production only with HOLG_DEMO=1.
    demo: e.HOLG_DEMO === '1' || (e.HOLG_DEMO !== '0' && e.NODE_ENV !== 'production'),
    google: {
      clientId: e.GOOGLE_CLIENT_ID,
      clientSecret: e.GOOGLE_CLIENT_SECRET
    },
    microsoft: {
      clientId: e.MS_CLIENT_ID,
      clientSecret: e.MS_CLIENT_SECRET,
      tenant: e.MS_TENANT || 'common'
    },
    apple: {
      clientId: e.APPLE_CLIENT_ID,
      teamId: e.APPLE_TEAM_ID,
      keyId: e.APPLE_KEY_ID,
      privateKey: (e.APPLE_PRIVATE_KEY || '').replace(/\\n/g,'\n')
    },
    vapid: {
      publicKey: e.VAPID_PUBLIC_KEY,
      privateKey: e.VAPID_PRIVATE_KEY,
      subject: e.VAPID_SUBJECT || 'mailto:admin@example.org'
    },
    ...overrides
  };
}
