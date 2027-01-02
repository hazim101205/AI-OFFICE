/**
 * Jalankan Bridge (:3100) + Vite (:5173) serentak. Ctrl+C menutup kedua-duanya.
 */
const bun = process.execPath;
const procs = [
  Bun.spawn([bun, 'server/bridge.js'], { stdout: 'inherit', stderr: 'inherit', stdin: 'ignore' }),
  Bun.spawn([bun, 'run', 'dev'], { stdout: 'inherit', stderr: 'inherit', stdin: 'ignore' }),
];

let closing = false;
function shutdown(code = 0) {
  if (closing) return;
  closing = true;
  for (const p of procs) {
    try {
      p.kill();
    } catch {
      /* sudah tamat */
    }
  }
  process.exit(code);
}

process.on('SIGINT', () => shutdown(0));
process.on('SIGTERM', () => shutdown(0));
for (const p of procs) {
  p.exited.then((code) => {
    if (!closing) {
      console.error(`[office] Satu proses berhenti (kod ${code}). Menutup semua.`);
      shutdown(code || 1);
    }
  });
}
console.log('[office] Bridge :3100 + Vite :5173 dimulakan. Tekan Ctrl+C untuk berhenti.');
