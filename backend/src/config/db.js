/**
 * Database Connection Manager (`backend/src/config/db.js`)
 *
 * Purpose:
 *   Connects Mongoose to MongoDB with a 3-tier fallback strategy:
 *   1. If `MONGODB_URI` is set in `.env` (e.g., MongoDB Atlas), connect to it directly.
 *   2. In local dev without `MONGODB_URI`, try a locally installed `mongod` on port 27017.
 *   3. If no local `mongod` is running, automatically launch an embedded MongoDB
 *      instance (`mongodb-memory-server`) backed by `backend/.data/mongodb` so
 *      the project works out-of-the-box for demos and viva presentations.
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import mongoose from 'mongoose';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PERSISTENT_DB_DIR = path.resolve(__dirname, '../../.data/mongodb');

let memoryServer = null;
let connectionMode = 'disconnected';
let connectPromise = null;

export function getDbStatus() {
  return {
    readyState: mongoose.connection.readyState,
    connected: mongoose.connection.readyState === 1,
    mode: connectionMode,
    dbName: mongoose.connection.name || 'investra',
  };
}

export async function connectDatabase() {
  if (mongoose.connection.readyState === 1) {
    return mongoose.connection;
  }

  if (connectPromise) {
    return connectPromise;
  }

  connectPromise = connectDatabaseInternal().finally(() => {
    connectPromise = null;
  });
  return connectPromise;
}

async function connectDatabaseInternal() {
  if (mongoose.connection.readyState === 1) {
    return mongoose.connection;
  }

  const configuredUri = (process.env.MONGODB_URI || '').trim();

  // 1. Explicit MONGODB_URI (Atlas or custom MongoDB instance)
  if (configuredUri) {
    await mongoose.connect(configuredUri, {
      dbName: process.env.MONGODB_DB_NAME || 'investra',
      serverSelectionTimeoutMS: 8000,
    });
    connectionMode = 'mongodb_uri';
    console.log('[MongoDB] Connected via MONGODB_URI');
    return mongoose.connection;
  }

  // In production / Vercel serverless, never attempt local mongod or mongodb-memory-server
  if (process.env.NODE_ENV === 'production' || process.env.VERCEL) {
    throw new Error('MONGODB_URI environment variable is required in production.');
  }

  // 2. Try local MongoDB daemon on default port 27017
  const localUri = 'mongodb://127.0.0.1:27017/investra';
  try {
    await mongoose.connect(localUri, {
      serverSelectionTimeoutMS: 1500,
    });
    connectionMode = 'local_mongod';
    console.log('[MongoDB] Connected to local mongod at 127.0.0.1:27017/investra');
    return mongoose.connection;
  } catch {
    await mongoose.disconnect().catch(() => {});
  }

  // 3. Fallback for local dev when mongod is not installed: start real embedded mongod

  const { MongoMemoryServer } = await import('mongodb-memory-server');

  try {
    fs.mkdirSync(PERSISTENT_DB_DIR, { recursive: true });
    // Remove stale mongod.lock from an unclean shutdown if no mongod holds it
    const lockFile = path.join(PERSISTENT_DB_DIR, 'mongod.lock');
    if (fs.existsSync(lockFile)) {
      const stat = fs.statSync(lockFile);
      if (stat.size === 0) {
        fs.unlinkSync(lockFile);
      }
    }

    memoryServer = await MongoMemoryServer.create({
      instance: {
        dbName: 'investra',
        dbPath: PERSISTENT_DB_DIR,
        storageEngine: 'wiredTiger',
      },
    });
    connectionMode = 'embedded_persistent_mongod';
  } catch (err) {
    console.warn(
      '[MongoDB] Persistent dbPath unavailable, falling back to clean embedded mongod:',
      err?.message
    );
    memoryServer = await MongoMemoryServer.create({
      instance: {
        dbName: 'investra',
      },
    });
    connectionMode = 'embedded_mongod';
  }

  const memUri = memoryServer.getUri('investra');
  await mongoose.connect(memUri);
  console.log(
    `[MongoDB] Connected to ${connectionMode} (${PERSISTENT_DB_DIR}). Set MONGODB_URI in backend/.env to connect to MongoDB Atlas or external mongod.`
  );
  return mongoose.connection;
}

export async function disconnectDatabase() {
  await mongoose.disconnect().catch(() => {});
  if (memoryServer) {
    await memoryServer.stop().catch(() => {});
    memoryServer = null;
  }
  connectionMode = 'disconnected';
}
