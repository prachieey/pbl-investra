import net from 'node:net';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const frontendDir = path.resolve(__dirname, '..');
const backendDir = path.resolve(frontendDir, '../backend');
const BACKEND_PORT = Number(process.env.BACKEND_PORT) || 5001;

function isPortListening(port, host = '127.0.0.1') {
  return new Promise((resolve) => {
    const socket = new net.Socket();
    socket.setTimeout(600);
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

async function waitForBackend(maxWaitMs = 15000) {
  const start = Date.now();
  while (Date.now() - start < maxWaitMs) {
    if (await isPortListening(BACKEND_PORT)) {
      return true;
    }
    await new Promise((r) => setTimeout(r, 250));
  }
  return false;
}

async function main() {
  let backendProc = null;
  const alreadyUp = await isPortListening(BACKEND_PORT);

  if (alreadyUp) {
    console.log(`[Investra Dev] Backend already running on http://127.0.0.1:${BACKEND_PORT}`);
  } else {
    console.log(`[Investra Dev] Starting Node.js + Express + MongoDB backend on port ${BACKEND_PORT}...`);
    backendProc = spawn('node', ['src/server.js'], {
      cwd: backendDir,
      stdio: 'inherit',
      env: { ...process.env, PORT: String(BACKEND_PORT) },
    });
    await waitForBackend();
  }

  const viteArgs = process.argv.slice(2);
  const viteBin = path.resolve(frontendDir, 'node_modules/.bin/vite');
  const viteProc = spawn(viteBin, viteArgs, {
    cwd: frontendDir,
    stdio: 'inherit',
  });

  const cleanup = () => {
    if (viteProc && !viteProc.killed) viteProc.kill('SIGTERM');
    if (backendProc && !backendProc.killed) backendProc.kill('SIGTERM');
  };

  process.on('SIGINT', () => {
    cleanup();
    process.exit(0);
  });
  process.on('SIGTERM', () => {
    cleanup();
    process.exit(0);
  });

  viteProc.on('exit', (code) => {
    if (backendProc && !backendProc.killed) {
      backendProc.kill('SIGTERM');
    }
    process.exit(code ?? 0);
  });
}

main();
