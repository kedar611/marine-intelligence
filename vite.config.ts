import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';

export default defineConfig({
  plugins: [
    react(),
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
