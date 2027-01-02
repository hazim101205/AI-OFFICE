import { defineConfig } from 'vite';

// v2.0: Bridge OpenBot lokal (Bun, :3100) menggantikan hack Netlify Edge Function.
// Mulakan bridge dengan `bun run bridge` atau kedua-duanya dengan `bun run office`.
const BRIDGE_PORT = Number(process.env.BRIDGE_PORT) || 3100;

export default defineConfig({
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
    proxy: {
      '/api/bridge': {
        target: `http://127.0.0.1:${BRIDGE_PORT}`,
        changeOrigin: false,
      },
    },
  },
});
