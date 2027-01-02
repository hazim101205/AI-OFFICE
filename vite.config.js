import { defineConfig, loadEnv } from 'vite';
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

function localEdgeGeminiPlugin(mode) {
  return {
    name: 'local-netlify-edge-gemini',
    configureServer(server) {
      server.middlewares.use('/api/gemini', async (req, res, next) => {
        if (req.url && req.url !== '/' && !req.url.startsWith('/?')) {
          next();
          return;
        }

        // Baca .env terkini pada setiap permintaan supaya perubahan .env terus berkuat kuasa
        const env = loadEnv(mode, process.cwd(), '');
        for (const [key, value] of Object.entries(env)) {
          if (typeof value === 'string' && value.trim()) {
            process.env[key] = value;
          }
        }
        if (!process.env.GEMINI_API_KEY && process.env.VITE_GEMINI_API_KEY) {
          process.env.GEMINI_API_KEY = process.env.VITE_GEMINI_API_KEY;
        }

        try {
          const chunks = [];
          for await (const chunk of req) {
            chunks.push(typeof chunk === 'string' ? Buffer.from(chunk) : chunk);
          }
          const rawBody = Buffer.concat(chunks);

          const edgePath = path.resolve(
            process.cwd(),
            'netlify/edge-functions/gemini.js'
          );
          const edgeUrl = pathToFileURL(edgePath).href;
          // Guna mtime fail supaya modul hanya dimuat semula bila fail diubah (kekalkan cache cooldown & elak kebocoran memori ESM)
          const mtime = Math.floor(fs.statSync(edgePath).mtimeMs);
          const mod = await import(`${edgeUrl}?v=${mtime}`);
          const handler = mod.default;

          const headers = new Headers();
          for (const [k, v] of Object.entries(req.headers)) {
            if (Array.isArray(v)) {
              headers.set(k, v.join(', '));
            } else if (typeof v === 'string') {
              headers.set(k, v);
            }
          }

          const webReq = new Request('http://localhost:5173/api/gemini', {
            method: req.method || 'POST',
            headers,
            body:
              req.method && req.method !== 'GET' && req.method !== 'HEAD'
                ? rawBody
                : undefined,
          });

          const webRes = await handler(webReq, {});
          res.statusCode = webRes.status;
          webRes.headers.forEach((value, key) => {
            res.setHeader(key, value);
          });
          const resBuf = Buffer.from(await webRes.arrayBuffer());
          res.end(resBuf);
        } catch (err) {
          console.error('[vite-local-edge-gemini]', err);
          res.statusCode = 500;
          res.setHeader('Content-Type', 'application/json; charset=utf-8');
          res.end(
            JSON.stringify({
              error: `Ralat Edge Function lokal: ${err?.message || 'Tidak diketahui'}`,
              code: 'LOCAL_EDGE_ERROR',
            })
          );
        }
      });
    },
  };
}

export default defineConfig(({ mode }) => ({
  plugins: [localEdgeGeminiPlugin(mode)],
  build: {
    chunkSizeWarningLimit: 750,
    rollupOptions: {
      output: {
        manualChunks: {
          three: ['three'],
        },
      },
    },
  },
  server: {
    port: 5173,
    open: false,
  },
}));
