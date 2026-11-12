/** Indices of an evenly strided sample of at most ~`maxPoints` from a stream of `length` points (always includes 0). */
export function strideIndices(length: number, maxPoints: number): number[] {
  const step = Math.max(1, Math.floor(length / maxPoints));
  const out: number[] = [];
  for (let i = 0; i < length; i += step) out.push(i);
  return out;
}
