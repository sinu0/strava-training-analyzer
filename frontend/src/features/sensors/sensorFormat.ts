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
export type VerdictKey = 'verdict.OK' | 'verdict.UNTRUSTED' | 'verdict.MISSING' | 'verdict.NOT_CHECKED';

/**
 * TRUSTED without a stream verdict or an override is the server's default for a ride no check has run on yet,
 * not a finding: shown as "not checked". A period that marks the ride suspect or untrusted still shows.
 */
export function isUnchecked(status: { trust?: string | null; streamVerdict?: string | null; override?: string | null }) {
  return status.trust === 'TRUSTED' && !status.streamVerdict && !status.override;
}
