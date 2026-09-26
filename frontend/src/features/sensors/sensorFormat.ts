import type { Tone } from '@/ui';

export function trustTone(trust?: string | null): Tone {
  if (trust === 'TRUSTED') return 'success';
  if (trust === 'SUSPECT') return 'warning';
  if (trust === 'UNTRUSTED') return 'error';
  return 'neutral';
}

export type TrustKey = 'trust.TRUSTED' | 'trust.SUSPECT' | 'trust.UNTRUSTED';
export type SensorKey = 'sensor.POWER' | 'sensor.HR';
export type StatusKey = 'status.ACTIVE' | 'status.PROPOSED' | 'status.REJECTED';
export type VerdictKey = 'verdict.OK' | 'verdict.UNTRUSTED' | 'verdict.MISSING';
