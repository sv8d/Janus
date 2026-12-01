import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { fileURLToPath, URL } from 'node:url';
import type { Connect } from 'vite';
import * as fs from 'node:fs';
import * as path from 'node:path';

const host = process.env.TAURI_DEV_HOST;

export default defineConfig({
  plugins: [
    react(),
    {
      // Serve quick.html for /quick.html in dev mode, transformed by Vite
      // so the React Fast Refresh preamble is injected automatically.
      name: 'quick-html',
      configureServer(server) {
        server.middlewares.use(async (req: Connect.IncomingMessage, res, next) => {
          if (req.url === '/quick.html' || req.url?.startsWith('/quick.html?')) {
            const file = path.resolve(__dirname, 'quick.html');
            let html = fs.readFileSync(file, 'utf-8');
            html = await server.transformIndexHtml('/quick.html', html);
            res.setHeader('Content-Type', 'text/html');
            res.end(html);
            return;
          }
          next();
        });
      },
    },
  ],
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
  clearScreen: false,
  server: {
    port: 1420,
    strictPort: true,
    host: host || false,
    hmr: host ? { protocol: 'ws', host, port: 1421 } : undefined,
    watch: { ignored: ['**/src-tauri/**'] },
  },
  build: {
    target: 'es2022',
    sourcemap: false,
    rollupOptions: {
      input: {
        main: fileURLToPath(new URL('./index.html', import.meta.url)),
        quick: fileURLToPath(new URL('./quick.html', import.meta.url)),
      },
      output: {
        manualChunks: {
          highlight: ['highlight.js/lib/core'],
        },
      },
    },
  },
});
