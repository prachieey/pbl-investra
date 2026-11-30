/**
 * Robust loader for marketSnapshot.json.
 * Supports both Vite (bundler/browser with import.meta.glob) and Node environments.
 * If marketSnapshot.json is missing, empty, or corrupt, safely returns null without throwing.
 */

let loadedSnapshot = null;

// 1. Vite environment using import.meta.glob (compiled statically by Vite at build/dev time)
try {
  const modules = import.meta.glob('./marketSnapshot.json', { eager: true });
  const match = modules['./marketSnapshot.json'];
  if (match) {
    const candidate = match.default || match;
    if (candidate && typeof candidate === 'object' && candidate.stocks) {
      loadedSnapshot = candidate;
    }
  }
} catch {
  // In non-Vite environments (e.g. Node.js runtime), import.meta.glob is not defined; caught cleanly.
}

// 2. Node.js environment fallback (for automated test runners / node scripts)
if (!loadedSnapshot && typeof process !== 'undefined' && process.versions?.node) {
  try {
    const fsModName = 'node:fs';
    const pathModName = 'node:path';
    const urlModName = 'node:url';

    const fs = await import(/* @vite-ignore */ fsModName);
    const path = await import(/* @vite-ignore */ pathModName);
    const url = await import(/* @vite-ignore */ urlModName);

    const __dirname = path.dirname(url.fileURLToPath(import.meta.url));
    const filePath = path.join(__dirname, 'marketSnapshot.json');

    if (fs.existsSync(filePath)) {
      const content = fs.readFileSync(filePath, 'utf-8').trim();
      if (content.length > 0) {
        const parsed = JSON.parse(content);
        if (parsed && typeof parsed === 'object' && parsed.stocks) {
          loadedSnapshot = parsed;
        }
      }
    }
  } catch (err) {
    console.warn('[SnapshotLoader] Node fallback read error:', err.message);
    loadedSnapshot = null;
  }
}

export const marketSnapshot = loadedSnapshot;
export const isSnapshotAvailable = Boolean(
  loadedSnapshot &&
  loadedSnapshot.stocks &&
  Object.keys(loadedSnapshot.stocks).length > 0
);
export const snapshotMeta = loadedSnapshot?.meta || {
  source: 'Simulated fallback dataset',
  fetchedAt: null,
  dataNature: 'simulated fallback',
  failed: [],
};

export function getStockSnapshot(symbol) {
  if (!isSnapshotAvailable || !loadedSnapshot?.stocks) return null;
  return loadedSnapshot.stocks[symbol] || null;
}

export function getIndexSnapshot(id) {
  if (!isSnapshotAvailable || !loadedSnapshot?.indices) return null;
  return loadedSnapshot.indices[id] || null;
}

export default marketSnapshot;
