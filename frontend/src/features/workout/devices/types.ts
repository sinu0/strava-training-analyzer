/** Contract between the workout player and any source of live data (Bluetooth or simulation). */

export type DeviceKind = 'trainer' | 'heartRate' | 'powerMeter';

export const DEVICE_KINDS: DeviceKind[] = ['trainer', 'heartRate', 'powerMeter'];

export type DeviceState = 'IDLE' | 'CONNECTING' | 'CONNECTED' | 'RECONNECTING' | 'ERROR';

export interface DeviceCapabilities {
  power: boolean;
  cadence: boolean;
  heartRate: boolean;
  speed: boolean;
  /** Trainer can hold a target power (ERG). */
  erg: boolean;
  /** Trainer accepts a resistance level. */
  resistance: boolean;
  simulation: boolean;
  /** Trainer can run a spin-down calibration. */
  spinDown: boolean;
}

/** Spin-down calibration as the rider sees it: speed up past the window, stop pedalling, wait for the result. */
export type SpinDownState =
  | { phase: 'starting' }
  | { phase: 'speedUp'; targetKph: { low: number; high: number } | null }
  | { phase: 'coast' }
  | { phase: 'done' }
  | { phase: 'failed'; message: string };

export const spinDownActive = (state: SpinDownState | null | undefined) =>
  state?.phase === 'starting' || state?.phase === 'speedUp' || state?.phase === 'coast';

export interface DeviceStatus {
  kind: DeviceKind;
  state: DeviceState;
  name: string | null;
  batteryPct: number | null;
  error: string | null;
  capabilities: DeviceCapabilities;
  /** Target currently applied by the trainer, when known. */
  targetWatts: number | null;
  /** Calibration in progress or its last result; absent when never started. */
  spinDown?: SpinDownState | null;
}

export interface DeviceReading {
  powerWatts?: number | null;
  cadenceRpm?: number | null;
  heartRateBpm?: number | null;
  speedKph?: number | null;
}

export interface FitnessDevice {
  readonly kind: DeviceKind;
  status(): DeviceStatus;
  onStatus(listener: (status: DeviceStatus) => void): () => void;
  onReading(listener: (reading: DeviceReading, atMs: number) => void): () => void;
  disconnect(): Promise<void>;
}

export interface TrainerControl {
  setTargetPower(watts: number): Promise<void>;
  /** 0–100 % of the trainer's supported resistance range. */
  setResistance(percent: number): Promise<void>;
  /** Road feel at this gradient (%): the load follows the wheel speed, as on a hill. */
  setSimulation(gradePct: number): Promise<void>;
  /** Stops ERG/resistance control so the trainer spins freely (pause, finish). */
  release(): Promise<void>;
  /** Starts a spin-down; progress and result arrive in `status().spinDown`. Rejects when unsupported or refused. */
  startSpinDown(): Promise<void>;
}

export type Trainer = FitnessDevice & TrainerControl;

export const NO_CAPABILITIES: DeviceCapabilities = {
  power: false, cadence: false, heartRate: false, speed: false, erg: false, resistance: false, simulation: false, spinDown: false,
};

export function isTrainer(device: FitnessDevice | null | undefined): device is Trainer {
  return device?.kind === 'trainer';
}
