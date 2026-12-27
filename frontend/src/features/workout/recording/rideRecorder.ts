import type { RideSample } from '../devices/trainerSession';

export interface RecordedChunk {
  executionId: string;
  chunkIndex: number;
  samples: RideSample[];
  uploaded: boolean;
}

/** Durable home of recorded chunks; IndexedDB in the browser, memory in tests. */
export interface RecordingStorage {
  load(executionId: string): Promise<RecordedChunk[]>;
  put(chunk: RecordedChunk): Promise<void>;
  clear(executionId: string): Promise<void>;
}

const DATABASE = 'strava-ride-recording';
const STORE = 'chunks';

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DATABASE, 1);
    request.onupgradeneeded = () => {
      const store = request.result.createObjectStore(STORE, { keyPath: ['executionId', 'chunkIndex'] });
      store.createIndex('execution', 'executionId');
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

async function withStore<T>(mode: IDBTransactionMode, action: (store: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const database = await openDatabase();
  return new Promise((resolve, reject) => {
    const transaction = database.transaction(STORE, mode);
    const request = action(transaction.objectStore(STORE));
    // resolve only once the transaction is committed; a request success can still be rolled back
    transaction.oncomplete = () => { database.close(); resolve(request.result); };
    transaction.onerror = () => { database.close(); reject(transaction.error ?? request.error); };
    transaction.onabort = () => { database.close(); reject(transaction.error ?? new Error('IndexedDB transaction aborted')); };
  });
}

export function memoryRecordingStorage(): RecordingStorage {
  const chunks = new Map<string, RecordedChunk>();
  const key = (chunk: Pick<RecordedChunk, 'executionId' | 'chunkIndex'>) => `${chunk.executionId}:${chunk.chunkIndex}`;
  return {
    async load(executionId) {
      return [...chunks.values()].filter((chunk) => chunk.executionId === executionId)
        .map((chunk) => ({ ...chunk, samples: [...chunk.samples] }))
        .sort((a, b) => a.chunkIndex - b.chunkIndex);
    },
    async put(chunk) { chunks.set(key(chunk), { ...chunk, samples: [...chunk.samples] }); },
    async clear(executionId) { [...chunks.keys()].filter((id) => id.startsWith(`${executionId}:`)).forEach((id) => chunks.delete(id)); },
  };
}

export function indexedDbRecordingStorage(): RecordingStorage {
  if (typeof indexedDB === 'undefined') return memoryRecordingStorage();
  return {
    async load(executionId) {
      const rows = await withStore<RecordedChunk[]>('readonly', (store) => store.index('execution').getAll(executionId));
      return rows.sort((a, b) => a.chunkIndex - b.chunkIndex);
    },
    async put(chunk) { await withStore('readwrite', (store) => store.put(chunk)); },
    async clear(executionId) {
      await withStore('readwrite', (store) => store.delete(IDBKeyRange.bound([executionId, 0], [executionId, Number.MAX_SAFE_INTEGER])));
    },
  };
}

/**
 * Browser store with a memory fallback: if it fails (quota, private mode, blocked), recording goes on in
 * memory — lost on a reload — and `onDegraded` lets the UI warn the rider. Reads merge both.
 */
export function fallbackRecordingStorage(primary: RecordingStorage, onDegraded: () => void): RecordingStorage {
  const memory = memoryRecordingStorage();
  let degraded = false;
  const degrade = () => {
    if (degraded) return;
    degraded = true;
    onDegraded();
  };
  return {
    async load(executionId) {
      let stored: RecordedChunk[] = [];
      try { stored = await primary.load(executionId); } catch { degrade(); }
      const byIndex = new Map(stored.map((chunk) => [chunk.chunkIndex, chunk]));
      (await memory.load(executionId)).forEach((chunk) => byIndex.set(chunk.chunkIndex, chunk));
      return [...byIndex.values()].sort((a, b) => a.chunkIndex - b.chunkIndex);
    },
    async put(chunk) {
      if (!degraded) {
        try {
          await primary.put(chunk);
          return;
        } catch {
          degrade();
        }
      }
      await memory.put(chunk);
    },
    async clear(executionId) {
      await memory.clear(executionId);
      try { await primary.clear(executionId); } catch { /* best effort */ }
    },
  };
}

const firstChunkKey = (executionId: string) => `ride-recording-first-chunk:${executionId}`;

/**
 * After a takeover two devices hold parts of one recording and the server stores chunks by index: this device numbers
 * its chunks from a block of its own, so neither part overwrites the other.
 */
export function startRecordingApart(executionId: string) {
  // shortcut: a random block of 1000 (16 h), 1 in 99 for a second takeover to hit the same one; number them on the server if it matters
  try { localStorage.setItem(firstChunkKey(executionId), String(1_000 * (1 + Math.floor(Math.random() * 99)))); } catch { /* a recording needs storage anyway */ }
}

function firstChunk(executionId: string): number {
  try { return Number(localStorage.getItem(firstChunkKey(executionId))) || 0; } catch { return 0; }
}

/**
 * Appends 1 Hz samples into fixed-size chunks. The open chunk is rewritten
 * every `persistEvery` samples, so a reload loses at most that many seconds.
 */
export async function createRideRecorder(
  executionId: string,
  { storage = indexedDbRecordingStorage(), chunkSize = 60, persistEvery = 10 }: { storage?: RecordingStorage; chunkSize?: number; persistEvery?: number } = {},
) {
  const existing = await storage.load(executionId);
  const last = existing[existing.length - 1];
  let current: RecordedChunk = last && last.samples.length < chunkSize && !last.uploaded
    ? last
    : { executionId, chunkIndex: last ? last.chunkIndex + 1 : firstChunk(executionId), samples: [], uploaded: false };
  let total = existing.reduce((sum, chunk) => sum + chunk.samples.length, 0);
  let unsaved = 0;
  let lastElapsed = existing.flatMap((chunk) => chunk.samples).reduce((max, item) => Math.max(max, item.elapsedMs), -1);

  const persist = async () => {
    unsaved = 0;
    await storage.put(current);
  };

  return {
    async append(sample: RideSample) {
      if (sample.elapsedMs <= lastElapsed) return; // replayed tick after a reload
      lastElapsed = sample.elapsedMs;
      current.samples.push(sample);
      total += 1;
      unsaved += 1;
      if (current.samples.length >= chunkSize) {
        await persist();
        current = { executionId, chunkIndex: current.chunkIndex + 1, samples: [], uploaded: false };
      } else if (unsaved >= persistEvery) {
        await persist();
      }
    },
    async flush() {
      if (current.samples.length) await persist();
    },
    count: () => total,
  };
}

export type RideRecorder = Awaited<ReturnType<typeof createRideRecorder>>;

export type ChunkSender = (executionId: string, chunkIndex: number, samples: RideSample[]) => Promise<void>;

/** Sends every chunk not yet confirmed; the server upserts by (execution, chunkIndex). */
export async function uploadPendingChunks(executionId: string, storage: RecordingStorage, send: ChunkSender) {
  const chunks = await storage.load(executionId);
  let uploaded = 0;
  let pending = 0;
  for (const chunk of chunks.filter((item) => !item.uploaded && item.samples.length > 0)) {
    try {
      await send(executionId, chunk.chunkIndex, chunk.samples);
      await storage.put({ ...chunk, uploaded: true });
      uploaded += 1;
    } catch {
      pending += 1;
    }
  }
  return { uploaded, pending };
}
