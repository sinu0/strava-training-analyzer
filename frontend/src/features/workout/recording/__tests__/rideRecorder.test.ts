import { describe, expect, it, vi } from 'vitest';

import { createRideRecorder, fallbackRecordingStorage, memoryRecordingStorage, uploadPendingChunks, type RecordingStorage } from '../rideRecorder';

import type { RideSample } from '../../devices/trainerSession';

function sample(second: number): RideSample {
  return { atMs: 1_700_000_000_000 + second * 1000, elapsedMs: second * 1000, stepIndex: 0, powerWatts: 200 + second, heartRateBpm: 140, cadenceRpm: 90, speedKph: 32 };
}

describe('ride recorder', () => {
  it('groups samples into fixed chunks and persists the growing chunk', async () => {
    const storage = memoryRecordingStorage();
    const recorder = await createRideRecorder('exec-1', { storage, chunkSize: 3, persistEvery: 1 });
    for (let second = 0; second < 7; second += 1) await recorder.append(sample(second));

    const chunks = await storage.load('exec-1');
    expect(chunks.map((chunk) => [chunk.chunkIndex, chunk.samples.length])).toEqual([[0, 3], [1, 3], [2, 1]]);
    expect(recorder.count()).toBe(7);
  });

  it('continues after a reload without losing or duplicating samples', async () => {
    const storage = memoryRecordingStorage();
    const first = await createRideRecorder('exec-1', { storage, chunkSize: 3, persistEvery: 1 });
    for (let second = 0; second < 4; second += 1) await first.append(sample(second));

    const second = await createRideRecorder('exec-1', { storage, chunkSize: 3, persistEvery: 1 });
    await second.append(sample(4));
    const chunks = await storage.load('exec-1');
    expect(chunks.flatMap((chunk) => chunk.samples.map((item) => item.elapsedMs / 1000))).toEqual([0, 1, 2, 3, 4]);
    expect(second.count()).toBe(5);
  });

  it('uploads each chunk once, idempotently by index, and keeps failures for later', async () => {
    const storage = memoryRecordingStorage();
    const recorder = await createRideRecorder('exec-1', { storage, chunkSize: 2, persistEvery: 1 });
    for (let second = 0; second < 5; second += 1) await recorder.append(sample(second));
    await recorder.flush();

    const send = vi.fn()
      .mockResolvedValueOnce(undefined)
      .mockRejectedValueOnce(new Error('offline'))
      .mockResolvedValue(undefined);

    // A failed chunk does not block the ones after it; it is retried on the next pass.
    await expect(uploadPendingChunks('exec-1', storage, send)).resolves.toEqual({ uploaded: 2, pending: 1 });
    await expect(uploadPendingChunks('exec-1', storage, send)).resolves.toEqual({ uploaded: 1, pending: 0 });
    expect(send.mock.calls.map(([, chunkIndex]) => chunkIndex)).toEqual([0, 1, 2, 1]);
  });

  it('keeps recording in memory and reports it when the browser store fails mid-ride', async () => {
    const broken = memoryRecordingStorage();
    let failing = false;
    const flaky: RecordingStorage = {
      load: (id) => (failing ? Promise.reject(new Error('IDB gone')) : broken.load(id)),
      put: (chunk) => (failing ? Promise.reject(new Error('QuotaExceededError')) : broken.put(chunk)),
      clear: (id) => broken.clear(id),
    };
    const onDegraded = vi.fn();
    const storage = fallbackRecordingStorage(flaky, onDegraded);
    const recorder = await createRideRecorder('exec-1', { storage, chunkSize: 2, persistEvery: 1 });
    await recorder.append(sample(0));
    await recorder.append(sample(1));
    failing = true;
    await recorder.append(sample(2));
    await recorder.append(sample(3));
    await recorder.flush();

    expect(onDegraded).toHaveBeenCalledTimes(1);
    const sent: number[] = [];
    await uploadPendingChunks('exec-1', storage, async (_id, index) => { sent.push(index); });
    expect(sent).toEqual([1]); // chunk 0 stays in the browser store, chunk 1 lives in memory
  });

  it('starts recording even when the browser store cannot be opened', async () => {
    const onDegraded = vi.fn();
    const storage = fallbackRecordingStorage({
      load: () => Promise.reject(new Error('blocked')),
      put: () => Promise.reject(new Error('blocked')),
      clear: () => Promise.reject(new Error('blocked')),
    }, onDegraded);
    const recorder = await createRideRecorder('exec-1', { storage, chunkSize: 2, persistEvery: 1 });
    await recorder.append(sample(0));

    expect(recorder.count()).toBe(1);
    expect(await storage.load('exec-1')).toHaveLength(1);
    expect(onDegraded).toHaveBeenCalled();
  });
});
