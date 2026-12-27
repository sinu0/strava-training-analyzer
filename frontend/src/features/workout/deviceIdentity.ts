import type { WorkoutExecution } from '@/types/training';

const DEVICE_KEY = 'workout-device-id';
let memoryId: string | null = null;

/** Stable id of this browser: tells the server which device holds the active workout. */
export function deviceId(): string {
  try {
    const stored = localStorage.getItem(DEVICE_KEY);
    if (stored) return stored;
  } catch { /* without storage the id lives as long as the page */ }
  memoryId ??= globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random()}`;
  try { localStorage.setItem(DEVICE_KEY, memoryId); } catch { /* as above */ }
  return memoryId;
}

const BROWSERS: Array<[RegExp, string]> = [
  [/Edg/, 'Edge'], [/OPR\//, 'Opera'], [/SamsungBrowser/, 'Samsung Internet'], [/Firefox|FxiOS/, 'Firefox'], [/Chrome|CriOS/, 'Chrome'], [/Safari/, 'Safari'],
];
const SYSTEMS: Array<[RegExp, string]> = [
  [/iPhone/, 'iPhone'], [/iPad/, 'iPad'], [/Android/, 'Android'], [/Windows/, 'Windows'], [/CrOS/, 'ChromeOS'], [/Macintosh/, 'Mac'], [/Linux/, 'Linux'],
];

/** "Android Pixel 9 · Chrome", "Windows · Edge": enough for the rider to recognise the device. */
export function describeDevice(userAgent: string, model = '', touchPoints = 0): string {
  const find = (list: Array<[RegExp, string]>) => list.find(([pattern]) => pattern.test(userAgent))?.[1];
  const system = find(SYSTEMS);
  // an iPad asks for desktop pages by default and calls itself a Mac
  const name = system === 'Mac' && touchPoints > 1 ? 'iPad' : system;
  return [[name, model].filter(Boolean).join(' '), find(BROWSERS)].filter(Boolean).join(' · ');
}

type ModelNavigator = Navigator & { userAgentData?: { getHighEntropyValues(hints: string[]): Promise<{ model?: string }> } };

export async function deviceName(): Promise<string> {
  // Chrome hides the phone model in the user agent and tells it only here
  const model = await (navigator as ModelNavigator).userAgentData?.getHighEntropyValues(['model']).then((data) => data.model, () => '');
  return describeDevice(navigator.userAgent, model, navigator.maxTouchPoints);
}

/** The workout is unfinished and another device holds it. */
export function heldElsewhere(execution: WorkoutExecution | null | undefined): boolean {
  return Boolean(execution?.deviceId && execution.deviceId !== deviceId()
    && execution.status !== 'COMPLETED' && execution.status !== 'ABORTED');
}
