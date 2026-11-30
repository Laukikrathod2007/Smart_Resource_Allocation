import { getApp, getApps, initializeApp } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';
import { getStorage } from 'firebase-admin/storage';
import { store } from './store.js';

// Write-behind persistence. The app keeps working on the in-memory `store`; this module
// loads it from Firestore at startup, saves changed records every few seconds, and saves
// once more on shutdown. Uploaded photos go to Cloud Storage (Firestore docs max out at 1 MiB).
// Single instance only: two instances would overwrite each other's records.

const COLLECTIONS = ['users', 'volunteers', 'reporters', 'incidents', 'tasks'];
const PREFIX = 'srv_';
const BATCH_LIMIT = 400;

let db = null;
let bucket = null;
let timer = null;
let chain = Promise.resolve();
const lastWritten = Object.fromEntries(COLLECTIONS.map((c) => [c, new Map()]));

export function isEnabled() {
  return db !== null;
}

/** Connect to Firestore. `adapters` lets tests inject fakes. Returns true when enabled. */
export function initPersistence({ projectId, databaseId, storageBucket, adapters } = {}) {
  if (adapters) {
    db = adapters.db;
    bucket = adapters.bucket ?? null;
    return true;
  }
  if (!projectId) return false;
  const app = getApps().length ? getApp() : initializeApp({ projectId, storageBucket });
  db = databaseId ? getFirestore(app, databaseId) : getFirestore(app);
  db.settings?.({ ignoreUndefinedProperties: true });
  try {
    bucket = storageBucket ? getStorage(app).bucket(storageBucket) : null;
  } catch {
    bucket = null;
  }
  return true;
}

export async function loadStore() {
  if (!db) return { loaded: 0 };
  let loaded = 0;
  for (const name of COLLECTIONS) {
    const snap = await db.collection(PREFIX + name).get();
    const rows = [];
    snap.forEach((doc) => {
      const data = doc.data();
      rows.push(data);
      lastWritten[name].set(String(data.id), JSON.stringify(data));
    });
    rows.sort((a, b) => a.id - b.id);
    store[name].length = 0;
    store[name].push(...rows);
    store.nextId[name] = rows.reduce((max, r) => Math.max(max, r.id), 0) + 1;
    loaded += rows.length;
  }
  return { loaded };
}

async function doFlush() {
  let written = 0;
  try {
    for (const name of COLLECTIONS) {
      const col = db.collection(PREFIX + name);
      const pending = [];
      for (const row of store[name]) {
        const key = String(row.id);
        const json = JSON.stringify(row);
        if (lastWritten[name].get(key) !== json) pending.push({ key, json, row });
      }
      for (let i = 0; i < pending.length; i += BATCH_LIMIT) {
        const chunk = pending.slice(i, i + BATCH_LIMIT);
        const batch = db.batch();
        for (const item of chunk) batch.set(col.doc(item.key), JSON.parse(item.json));
        await batch.commit();
        for (const item of chunk) lastWritten[name].set(item.key, item.json);
        written += chunk.length;
      }
    }
  } catch (err) {
    console.error('[SmartResource] Persistence flush failed, will retry:', err.message);
  }
  return written;
}

/** Saves changed records. Calls queue up, so a change made during a flush is saved by the next one. */
export function flushStore() {
  if (!db) return Promise.resolve(0);
  const run = chain.then(doFlush);
  chain = run.catch(() => 0);
  return run;
}

export function startFlushLoop(intervalMs = 2000) {
  if (!db || timer) return;
  timer = setInterval(() => {
    flushStore().catch((err) => console.error('[SmartResource] flush error:', err.message));
  }, intervalMs);
  timer.unref();
}

export async function stopAndFlush() {
  if (timer) clearInterval(timer);
  timer = null;
  return flushStore();
}

export function saveUploadAsync(name, buffer, mediaType) {
  if (!bucket) return;
  bucket
    .file(`uploads/${name}`)
    .save(buffer, { contentType: mediaType, resumable: false })
    .catch((err) => console.error('[SmartResource] upload persist failed:', err.message));
}

export async function loadUpload(name) {
  if (!bucket) return null;
  try {
    const file = bucket.file(`uploads/${name}`);
    const [buffer] = await file.download();
    const [meta] = await file.getMetadata();
    return { buffer, mediaType: meta.contentType || 'application/octet-stream' };
  } catch {
    return null;
  }
}
