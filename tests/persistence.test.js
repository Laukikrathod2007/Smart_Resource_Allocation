import assert from 'node:assert/strict';
import { test } from 'node:test';
import { flushStore, initPersistence, loadStore, loadUpload, saveUploadAsync, stopAndFlush } from '../server/persistence.js';
import { store } from '../server/store.js';

function fakeFirestore(seed = {}) {
  const data = new Map(Object.entries(seed).map(([k, v]) => [k, new Map(Object.entries(v))]));
  const col = (name) => {
    if (!data.has(name)) data.set(name, new Map());
    return {
      get: async () => ({ forEach: (fn) => [...data.get(name).values()].forEach((d) => fn({ data: () => d })) }),
      doc: (id) => ({ col: name, id }),
    };
  };
  return {
    data,
    collection: col,
    batch: () => {
      const ops = [];
      return {
        set: (ref, value) => ops.push([ref, value]),
        commit: async () => ops.forEach(([ref, value]) => { col(ref.col); data.get(ref.col).set(ref.id, value); }),
      };
    },
  };
}

function resetStore() {
  for (const k of ['users', 'volunteers', 'reporters', 'incidents', 'tasks']) store[k].length = 0;
  for (const k of Object.keys(store.nextId)) store.nextId[k] = 1;
}

test('records written before a restart are loaded after it, and ids continue', async () => {
  const db = fakeFirestore();
  resetStore();
  initPersistence({ adapters: { db } });
  store.incidents.push({ id: 1, text: 'water needed', status: 'reported' });
  store.incidents.push({ id: 2, text: 'medical help', status: 'reported' });
  store.nextId.incidents = 3;
  assert.equal(await flushStore(), 2);

  // simulate a restart: empty memory, same database
  resetStore();
  const { loaded } = await loadStore();
  assert.equal(loaded, 2);
  assert.equal(store.incidents.length, 2);
  assert.equal(store.incidents[1].text, 'medical help');
  assert.equal(store.nextId.incidents, 3);
});

test('only changed records are written again', async () => {
  const db = fakeFirestore();
  resetStore();
  initPersistence({ adapters: { db } });
  await loadStore();
  store.volunteers.push({ id: 1, name: 'A', is_available: true });
  assert.equal(await flushStore(), 1);
  assert.equal(await flushStore(), 0);
  store.volunteers[0].is_available = false;
  assert.equal(await flushStore(), 1);
  assert.equal(db.data.get('srv_volunteers').get('1').is_available, false);
});

test('stopAndFlush saves pending changes', async () => {
  const db = fakeFirestore();
  resetStore();
  initPersistence({ adapters: { db } });
  await loadStore();
  store.tasks.push({ id: 7, state: 'offered' });
  await stopAndFlush();
  assert.equal(db.data.get('srv_tasks').get('7').state, 'offered');
});

test('uploads round trip through the bucket', async () => {
  const files = new Map();
  const bucket = {
    file: (name) => ({
      save: async (buf, opts) => files.set(name, { buf, type: opts.contentType }),
      download: async () => [files.get(name).buf],
      getMetadata: async () => [{ contentType: files.get(name).type }],
    }),
  };
  initPersistence({ adapters: { db: fakeFirestore(), bucket } });
  saveUploadAsync('abc.png', Buffer.from('x'), 'image/png');
  await new Promise((r) => setTimeout(r, 10));
  const found = await loadUpload('abc.png');
  assert.equal(found.mediaType, 'image/png');
  assert.equal(found.buffer.toString(), 'x');
  assert.equal(await loadUpload('missing.png'), null);
});
