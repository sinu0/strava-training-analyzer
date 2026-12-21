/** Indices of an evenly strided sample of at most ~`maxPoints` from a stream of `length` points (always includes 0). */
export function strideIndices(length: number, maxPoints: number): number[] {
  const step = Math.max(1, Math.floor(length / maxPoints));
  const out: number[] = [];
  for (let i = 0; i < length; i += step) out.push(i);
  return out;
}

/** Where a pause lies between two kept samples: indices `i` of `time` whose gap to the sample before exceeds `maxGap` seconds. */
export function pauseIndices(time: number[], maxGap = 10): number[] {
  const out: number[] = [];
  for (let i = 1; i < time.length; i++) if ((time[i] ?? 0) - (time[i - 1] ?? 0) > maxGap) out.push(i);
  return out;
}
