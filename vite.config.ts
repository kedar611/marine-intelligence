import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { authorityHandler } from './api/authority.js';
import stormBulletins from './api/storm-bulletins.js';
import forecast from './api/forecast.js';
import { advisoryHandler } from './api/advisories.js';
import { sqliteAdvisories } from './server/localAdvisories.js';
import { resolve } from 'node:path';

function localApi(server) {
  const config = process.env.SAGARMITRA_AUTHORITY_CONFIG ||
    loadEnv('authority-production', server.config.root, 'SAGARMITRA_').SAGARMITRA_AUTHORITY_CONFIG;
  let store;
  server.middlewares.use((req, res, next) => {
    const path = req.url?.split('?')[0];
    if (path === '/api/authority') return void authorityHandler(req, res, config);
    if (path === '/api/storm-bulletins') return void stormBulletins(req, res);
    if (path === '/api/forecast') return void forecast(req, res);
    if (path === '/api/advisories') {
      try { store ??= sqliteAdvisories(resolve(server.config.root, '.data/sagarmitra.sqlite')); }
      catch {
        res.statusCode = 503;
        return res.end('Local advisory storage is unavailable.');
      }
      return void advisoryHandler(req, res, { store, config });
    }
    next();
  });
}

export default defineConfig({
  plugins: [
    react(),
    { name: 'sagarmitra-local-api', configureServer: localApi, configurePreviewServer: localApi },
    {
      name: 'sagarmitra-offline-shell',
      apply: 'build',
      enforce: 'post',
      generateBundle(_, bundle) {
        const assets = Object.keys(bundle).filter((file) => file.startsWith('assets/')).sort();
        const files = ['/', '/favicon.svg', '/manifest.json', ...assets.map((file) => `/${file}`)];
        const worker = readFileSync(new URL('./src/sw.js', import.meta.url), 'utf8');
        const hash = createHash('sha256').update(worker).update(JSON.stringify(files));
        for (const file of ['index.html', 'public/favicon.svg', 'public/manifest.json']) {
          hash.update(readFileSync(new URL(file, import.meta.url)));
        }
        this.emitFile({
          type: 'asset',
          fileName: 'sw.js',
          source: worker.replace('__BUILD_VERSION__', hash.digest('hex').slice(0, 12))
            .replace('__APP_FILES__', JSON.stringify(files)),
        });
      },
    },
  ],
  server: {
    port: 3000
  }
});
