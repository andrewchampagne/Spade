import { defineConfig } from 'vite';

// ARCHITECTURE §12: main runs on 5190 (5173 is the user's demo, 5180 was v1). SPADE_PORT overrides it,
// and a CLI `--port` wins over both (`.claude/launch.json` passes each stream's port that way).
const port = Number(process.env['SPADE_PORT']) || 5190;

export default defineConfig({
  clearScreen: false,
  server: { port, strictPort: true, host: '127.0.0.1' },
  preview: { port: 4190, strictPort: true, host: '127.0.0.1' },
  envPrefix: ['VITE_', 'TAURI_ENV_'],
  oxc: { jsx: { runtime: 'automatic', importSource: 'preact' } },
  build: { target: 'es2023', sourcemap: true, chunkSizeWarningLimit: 8192 },
});
