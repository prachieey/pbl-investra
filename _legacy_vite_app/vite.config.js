import net from 'node:net';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';
import { liveQuotesPlugin } from './server/liveQuotesMiddleware.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const BACKEND_PORT = Number(process.env.BACKEND_PORT) || 5001;
const BACKEND_TARGET = process.env.VITE_BACKEND_ORIGIN || `http://127.0.0.1:${BACKEND_PORT}`;
const BACKEND_DIR = path.resolve(__dirname, '../backend');

function isPortListening(port, host = '127.0.0.1') {
  return new Promise((resolve) => {
    const socket = new net.Socket();
    socket.setTimeout(500);
    socket.once('connect', () => {
      socket.destroy();
      resolve(true);
    });
    socket.once('timeout', () => {
      socket.destroy();
      resolve(false);
    });
    socket.once('error', () => {
      socket.destroy();
      resolve(false);
    });
    socket.connect(port, host);
  });
}

let spawnedBackendProc = null;

/**
 * Ensures the Node.js + Express + MongoDB backend is running on port 5001
 * even when Vite is launched directly via `vite --port 5175` instead of `npm run dev`.
 */
function ensureBackendPlugin() {
  return {
    name: 'investra-ensure-backend',
    async configureServer(server) {
      if (process.env.VITE_DISABLE_AUTO_BACKEND === '1') return;

      const alreadyListening = await isPortListening(BACKEND_PORT);
      if (alreadyListening || spawnedBackendProc) return;

      console.log(
        `[Investra Vite] Starting Express + MongoDB backend on http://127.0.0.1:${BACKEND_PORT}...`
      );
      spawnedBackendProc = spawn('node', ['src/server.js'], {
        cwd: BACKEND_DIR,
        stdio: 'inherit',
        env: { ...process.env, PORT: String(BACKEND_PORT) },
      });

      spawnedBackendProc.once('exit', () => {
        spawnedBackendProc = null;
      });

      server.httpServer?.once('close', () => {
        if (spawnedBackendProc && !spawnedBackendProc.killed) {
          spawnedBackendProc.kill('SIGTERM');
          spawnedBackendProc = null;
        }
      });
    },
  };
}

const apiProxy = {
  '/api/auth': {
    target: BACKEND_TARGET,
    changeOrigin: true,
  },
  '/api/workspace': {
    target: BACKEND_TARGET,
    changeOrigin: true,
  },
  '/api/portfolio': {
    target: BACKEND_TARGET,
    changeOrigin: true,
  },
  '/api/watchlist': {
    target: BACKEND_TARGET,
    changeOrigin: true,
  },
  '/api/journal': {
    target: BACKEND_TARGET,
    changeOrigin: true,
  },
  '/api/claims': {
    target: BACKEND_TARGET,
    changeOrigin: true,
  },
  '/api/market': {
    target: BACKEND_TARGET,
    changeOrigin: true,
  },
  '/api/health': {
    target: BACKEND_TARGET,
    changeOrigin: true,
  },
};

export default defineConfig({
  plugins: [react(), liveQuotesPlugin(), ensureBackendPlugin()],
  server: {
    proxy: apiProxy,
  },
  preview: {
    proxy: apiProxy,
  },
});
