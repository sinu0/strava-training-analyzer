import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { GATT } from '../ble/gatt';
import { FtmsResult } from '../ble/protocol/ftmsControlPoint';
import { connectHeartRate, connectPowerMeter, connectTrainer, HEART_RATE_REQUEST, POWER_METER_REQUEST, TRAINER_REQUEST } from '../bleDevices';
import { FakeBleTransport } from '../testing/FakeBleTransport';
import { fakeFtmsTrainer, fakeHeartRateStrap, fakePowerOnlyTrainer, fakePowerPedals } from '../testing/peripherals';

async function flush() {
  for (let i = 0; i < 5; i += 1) await Promise.resolve();
}

describe('heart rate strap', () => {
  it('connects through the chooser, reports battery and heart rate', async () => {
    const transport = new FakeBleTransport();
    const strap = transport.add(fakeHeartRateStrap());
    transport.chooser = strap.id;
    const device = await connectHeartRate(transport);
    const readings: number[] = [];
    device.onReading((reading) => { if (reading.heartRateBpm != null) readings.push(reading.heartRateBpm); });

    strap.notify(GATT.heartRateService, GATT.heartRateMeasurement, 0b0000_0110, 138);

    expect(transport.requests[0]).toEqual(HEART_RATE_REQUEST);
    expect(device.status()).toMatchObject({ state: 'CONNECTED', name: 'HRM-Pro:123456', batteryPct: 80 });
    expect(device.status().capabilities.heartRate).toBe(true);
    expect(readings).toEqual([138]);
  });

  it('reports no heart rate while the strap has lost skin contact', async () => {
    const transport = new FakeBleTransport();
    const strap = transport.add(fakeHeartRateStrap());
    transport.chooser = strap.id;
    const device = await connectHeartRate(transport);
    const readings: Array<number | null | undefined> = [];
    device.onReading((reading) => readings.push(reading.heartRateBpm));
    strap.notify(GATT.heartRateService, GATT.heartRateMeasurement, 0b0000_0100, 0);
    expect(readings).toEqual([null]);
  });
});

describe('FTMS trainer (Elite Suito)', () => {
  it('takes control, exposes ERG and streams power, cadence and speed', async () => {
    const transport = new FakeBleTransport();
    const suito = transport.add(fakeFtmsTrainer());
    transport.chooser = suito.id;
    const trainer = await connectTrainer(transport);
    const readings: unknown[] = [];
    trainer.onReading((reading) => readings.push(reading));

    suito.notify(GATT.fitnessMachineService, GATT.indoorBikeData, 0x44, 0x00, 0xb0, 0x0f, 0xb4, 0x00, 0xc8, 0x00);

    expect(transport.requests[0]).toEqual(TRAINER_REQUEST);
    expect(trainer.status()).toMatchObject({ state: 'CONNECTED', name: 'SUITO 12345', batteryPct: 64 });
    expect(trainer.status().capabilities).toMatchObject({ erg: true, resistance: true, power: true, cadence: true, speed: true });
    expect(suito.writes[0]?.bytes).toEqual([0x00]);
    expect(readings).toEqual([{ powerWatts: 200, cadenceRpm: 90, speedKph: 40.16 }]);
  });

  it('writes ERG targets through the control point and reports the applied target', async () => {
    const transport = new FakeBleTransport();
    const suito = transport.add(fakeFtmsTrainer());
    transport.chooser = suito.id;
    const trainer = await connectTrainer(transport);

    await trainer.setTargetPower(215);
    await trainer.setResistance(50);
    await trainer.release();

    expect(suito.writes.map((write) => write.bytes)).toEqual([[0x00], [0x07], [0x05, 0xd7, 0x00], [0x04, 128], [0x08, 0x02]]);
    expect(trainer.status().targetWatts).toBeNull();
  });

  it('writes the gradient as simulation parameters (wind, grade, rolling, drag)', async () => {
    const transport = new FakeBleTransport();
    const suito = transport.add(fakeFtmsTrainer());
    transport.chooser = suito.id;
    const trainer = await connectTrainer(transport);
    await trainer.setSimulation(-3.5);
    expect(suito.writes[suito.writes.length - 1]?.bytes).toEqual([0x11, 0, 0, 0xa2, 0xfe, 40, 51]);
  });

  it('resumes the trainer after a pause before the next target (FTMS may ignore targets while paused)', async () => {
    const transport = new FakeBleTransport();
    const suito = transport.add(fakeFtmsTrainer());
    transport.chooser = suito.id;
    const trainer = await connectTrainer(transport);

    await trainer.release();
    await trainer.setTargetPower(200);
    await trainer.setTargetPower(210);

    expect(suito.writes.map((write) => write.bytes)).toEqual([[0x00], [0x07], [0x08, 0x02], [0x07], [0x05, 0xc8, 0x00], [0x05, 0xd2, 0x00]]);
  });

  it('surfaces a refused command without breaking the session', async () => {
    const transport = new FakeBleTransport();
    const suito = transport.add(fakeFtmsTrainer({ result: FtmsResult.ControlNotPermitted }));
    transport.chooser = suito.id;
    const trainer = await connectTrainer(transport);

    await expect(trainer.setTargetPower(200)).rejects.toThrow(/sterowania/);
    expect(trainer.status().state).toBe('CONNECTED');
    expect(trainer.status().error).toMatch(/Inna aplikacja/);
  });

  it('falls back to the Cycling Power service without ERG and derives cadence', async () => {
    const transport = new FakeBleTransport();
    const meter = transport.add(fakePowerOnlyTrainer());
    transport.chooser = meter.id;
    const trainer = await connectTrainer(transport);
    const cadence: Array<number | null | undefined> = [];
    trainer.onReading((reading) => cadence.push(reading.cadenceRpm));

    meter.notify(GATT.cyclingPowerService, GATT.cyclingPowerMeasurement, 0x20, 0x00, 0xfa, 0x00, 0x0a, 0x00, 0x00, 0x04);
    meter.notify(GATT.cyclingPowerService, GATT.cyclingPowerMeasurement, 0x20, 0x00, 0xfa, 0x00, 0x0b, 0x00, 0x00, 0x07);

    expect(trainer.status().capabilities).toMatchObject({ erg: false, resistance: false, power: true, cadence: true });
    expect(cadence).toEqual([undefined, 80]);
    await expect(trainer.setTargetPower(200)).rejects.toThrow(/ERG/);
  });
});

describe('spin-down calibration (FTMS)', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  async function suitoWithSpinDown(options: { spinDown?: boolean } = { spinDown: true }) {
    const transport = new FakeBleTransport();
    const suito = transport.add(fakeFtmsTrainer(options));
    transport.chooser = suito.id;
    const trainer = await connectTrainer(transport);
    return { suito, trainer };
  }

  it('reads support from the feature bits', async () => {
    expect((await suitoWithSpinDown()).trainer.status().capabilities.spinDown).toBe(true);
    expect((await suitoWithSpinDown({})).trainer.status().capabilities.spinDown).toBe(false);
  });

  it('walks speed up → coast → done from the trainer status notifications', async () => {
    const { suito, trainer } = await suitoWithSpinDown();

    await trainer.startSpinDown();
    expect(suito.writes[suito.writes.length - 1]?.bytes).toEqual([0x13, 0x01]);
    expect(trainer.status().spinDown).toEqual({ phase: 'speedUp', targetKph: { low: 25, high: 35 } });

    suito.notify(GATT.fitnessMachineService, GATT.fitnessMachineStatus, 0x14, 0x04);
    expect(trainer.status().spinDown).toEqual({ phase: 'coast' });
    suito.notify(GATT.fitnessMachineService, GATT.fitnessMachineStatus, 0x14, 0x02);
    expect(trainer.status().spinDown).toEqual({ phase: 'done' });
  });

  it('reports a failed spin-down and a trainer that never answers', async () => {
    const { suito, trainer } = await suitoWithSpinDown();
    await trainer.startSpinDown();
    suito.notify(GATT.fitnessMachineService, GATT.fitnessMachineStatus, 0x14, 0x03);
    expect(trainer.status().spinDown?.phase).toBe('failed');

    await trainer.startSpinDown();
    await vi.advanceTimersByTimeAsync(120_000);
    expect(trainer.status().spinDown?.phase).toBe('failed');
  });

  it('holds ERG commands during the spin-down and applies the last one after it', async () => {
    const { suito, trainer } = await suitoWithSpinDown();
    await trainer.startSpinDown();
    const before = suito.writes.length;

    await trainer.setTargetPower(200);
    await trainer.release();
    await trainer.setTargetPower(220);
    expect(suito.writes.length).toBe(before);

    suito.notify(GATT.fitnessMachineService, GATT.fitnessMachineStatus, 0x14, 0x02);
    await flush();
    expect(suito.writes[suito.writes.length - 1]?.bytes).toEqual([0x05, 0xdc, 0x00]);
  });

  it('refuses to start on a trainer without spin-down support', async () => {
    const { trainer } = await suitoWithSpinDown({});
    await expect(trainer.startSpinDown()).rejects.toThrow();
  });
});

describe('automatic reconnection', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it('reconnects with backoff after the link drops and restores ERG', async () => {
    const transport = new FakeBleTransport();
    const suito = transport.add(fakeFtmsTrainer());
    transport.chooser = suito.id;
    const trainer = await connectTrainer(transport);
    await trainer.setTargetPower(180);
    const states: string[] = [];
    trainer.onStatus((status) => states.push(status.state));

    transport.failConnects = 1;
    suito.dropConnection();
    expect(trainer.status().state).toBe('RECONNECTING');

    await vi.advanceTimersByTimeAsync(1_000);
    await flush();
    expect(trainer.status().state).toBe('RECONNECTING');
    await vi.advanceTimersByTimeAsync(2_000);
    await flush();

    expect(trainer.status().state).toBe('CONNECTED');
    expect(transport.connectCount).toBe(3);
    expect(suito.writes[suito.writes.length - 1]?.bytes).toEqual([0x05, 0xb4, 0x00]);
    expect(states).toContain('RECONNECTING');
  });

  it('runs one reconnect at a time when the link drops again during setup', async () => {
    const transport = new FakeBleTransport();
    const suito = transport.add(fakeFtmsTrainer());
    transport.chooser = suito.id;
    const trainer = await connectTrainer(transport);

    // the drop is reported twice (disconnect event + failed setup): only one retry may follow
    transport.dropDuringSetup = 1;
    suito.dropConnection();
    await vi.advanceTimersByTimeAsync(60_000);
    await flush();

    expect(trainer.status().state).toBe('CONNECTED');
    expect(transport.connectCount).toBe(3);
  });

  it('does not reconnect after the rider disconnects on purpose', async () => {
    const transport = new FakeBleTransport();
    const strap = transport.add(fakeHeartRateStrap());
    transport.chooser = strap.id;
    const device = await connectHeartRate(transport);
    await device.disconnect();
    strap.dropConnection();
    await vi.advanceTimersByTimeAsync(60_000);
    expect(device.status().state).toBe('IDLE');
    expect(transport.connectCount).toBe(1);
  });
});

describe('power pedals', () => {
  beforeEach(() => { vi.useFakeTimers(); });
  afterEach(() => { vi.useRealTimers(); });
  // power 210 W (0x00d2) with crank data: flags 0x0020
  const notify = (pedals: ReturnType<typeof fakePowerPedals>, revolutions: number, time: number) => pedals.notify(
    GATT.cyclingPowerService, GATT.cyclingPowerMeasurement, 0x20, 0, 0xd2, 0, revolutions & 0xff, revolutions >> 8, time & 0xff, time >> 8);

  it('reads power, cadence and battery, and shows no cadence spike on the first turn after a stop', async () => {
    const transport = new FakeBleTransport();
    const pedals = transport.add(fakePowerPedals());
    transport.chooser = pedals.id;
    const device = await connectPowerMeter(transport);
    expect(transport.requests).toEqual([POWER_METER_REQUEST]);
    expect(device.status()).toMatchObject({ kind: 'powerMeter', state: 'CONNECTED', batteryPct: 91 });
    const readings: unknown[] = [];
    device.onReading((reading) => readings.push(reading));

    notify(pedals, 10, 1_000);
    await vi.advanceTimersByTimeAsync(1_000);
    notify(pedals, 12, 2_365); // 2 turns in 1.333 s
    await vi.advanceTimersByTimeAsync(65_000);
    notify(pedals, 13, 2_400); // the event time wrapped during the stop
    await vi.advanceTimersByTimeAsync(1_000);
    notify(pedals, 14, 3_083);
    expect(readings).toEqual([{ powerWatts: 210 }, { powerWatts: 210, cadenceRpm: 90 }, { powerWatts: 210, cadenceRpm: 0 }, { powerWatts: 210, cadenceRpm: 90 }]);
  });

  it('refuses a trainer picked as pedals', async () => {
    const transport = new FakeBleTransport();
    transport.chooser = transport.add(fakeFtmsTrainer()).id;
    await expect(connectPowerMeter(transport)).rejects.toThrow('To jest trenażer');
  });
});
