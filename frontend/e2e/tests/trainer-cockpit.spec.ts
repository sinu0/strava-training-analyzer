import { expect, test, type Page } from '../fixtures';

const START = Date.now();

function execution(overrides: Record<string, unknown> = {}) {
  return {
    id: 'exec-e2e', scheduledWorkoutId: 'plan-e2e', workoutNameSnapshot: '3 × 5 min próg',
    stepsSnapshot: [
      { type: 'warmup', name: 'Rozgrzewka', durationSec: 600, powerPctFtpLow: 50, powerPctFtpHigh: 70, cadenceRpmLow: 85, cadenceRpmHigh: 95 },
      { type: 'steady', name: 'Próg', durationSec: 300, powerPctFtpLow: 95, powerPctFtpHigh: 100 },
      { type: 'recovery', name: 'Odpoczynek', durationSec: 180, powerPctFtpLow: 50, powerPctFtpHigh: 55 },
      { type: 'steady', name: 'Próg', durationSec: 300, powerPctFtpLow: 95, powerPctFtpHigh: 100 },
      { type: 'cooldown', name: 'Schłodzenie', durationSec: 420, powerPctFtpLow: 40, powerPctFtpHigh: 60 },
    ],
    ftpWatts: 250, lthrBpm: null, maxHrBpm: null, restingHrBpm: null,
    startedAt: new Date(START).toISOString(), finishedAt: null, status: 'RUNNING',
    currentStepIndex: 0, workoutElapsedMs: 240_000, stepElapsedMs: 240_000, runningSince: new Date(START).toISOString(),
    intensityAdjustmentPct: 0, skippedStepIndexes: [], repeatedStepIndexes: [], rpe: null, feeling: null, notes: null,
    activityId: null, activityMatchStatus: 'PENDING', complianceStatus: 'UNKNOWN', complianceScore: null,
    complianceAlgorithmVersion: 'v1', deliveryMethod: 'ON_DEVICE', stateVersion: 1, updatedAt: new Date(START).toISOString(),
    ...overrides,
  };
}

async function mockWorkoutApi(page: Page, overrides: Record<string, unknown> = {}) {
  const calls: Array<{ path: string; body: unknown }> = [];
  await page.route('**/api/**', async (route) => {
    const url = new URL(route.request().url());
    if (!url.pathname.startsWith('/api/')) return route.continue();
    const body = route.request().postDataJSON?.() ?? null;
    calls.push({ path: url.pathname, body });
    if (url.pathname.endsWith('/executions/active') || url.pathname.endsWith('/executions/exec-e2e')) return route.fulfill({ json: execution(overrides) });
    if (url.pathname.endsWith('/events') || url.pathname.endsWith('/complete') || url.pathname.endsWith('/abort')) return route.fulfill({ status: 204, body: '' });
    return route.fulfill({ json: {} });
  });
  return calls;
}

async function connectSimulatedDevices(page: Page) {
  await page.getByRole('button', { name: 'Urządzenia' }).click();
  const sheet = page.getByRole('presentation');
  await expect(sheet.getByText(/Tryb demo/)).toBeVisible();
  const connectButtons = sheet.getByRole('button', { name: 'Połącz' });
  await connectButtons.first().click();
  await connectButtons.first().click();
  await expect(sheet.getByRole('button', { name: 'Rozłącz' })).toHaveCount(2);
  await page.getByRole('button', { name: 'Zamknij panel urządzeń' }).click();
}

test.describe('Tryb trenażera', () => {
  test('pokazuje, że trening przejęło inne urządzenie, i pozwala go odebrać', async ({ page }) => {
    let holder: string | null = null;
    await mockWorkoutApi(page);
    await page.route('**/api/v2/workouts/executions/exec-e2e/claim', (route) => {
      const body = route.request().postDataJSON() as { deviceId: string; takeover: boolean };
      if (holder == null || body.takeover) holder = body.deviceId;
      return route.fulfill({ json: execution({ deviceId: holder, deviceName: 'Android Pixel 9 · Chrome', deviceSeenAt: new Date().toISOString() }) });
    });
    await page.goto('/workout/exec-e2e?devices=sim');
    await connectSimulatedDevices(page);
    holder = 'phone';
    await expect(page.getByText('Otwarty na innym urządzeniu: Android Pixel 9 · Chrome · działa teraz')).toBeVisible({ timeout: 15_000 });
    await expect(page.getByText(/^ERG \d+ W$/)).toHaveCount(0);
    await page.getByRole('button', { name: 'Przejmij na to urządzenie' }).click();
    await expect(page.getByRole('heading', { level: 1, name: 'Rozgrzewka' })).toBeVisible();
  });

  test('pokazuje moc z pedałów, gdy trenażer steruje oporem', async ({ page }) => {
    await mockWorkoutApi(page);
    await page.goto('/workout/exec-e2e?devices=sim');
    await connectSimulatedDevices(page);
    await page.getByRole('button', { name: 'Urządzenia' }).click();
    const sheet = page.getByRole('presentation');
    await sheet.getByRole('button', { name: 'Połącz' }).click();
    await expect(sheet.getByText(/Teraz: pedały \d+ W, trenażer \d+ W/)).toBeVisible();
    await page.getByRole('button', { name: 'Zamknij panel urządzeń' }).click();
    await expect(page.getByText('ASSIOMA (symulator) · 91%', { exact: true })).toBeVisible();
    await expect(page.getByText(/^ERG \d+ W$/)).toBeVisible();
  });

  test('łączy symulowany Suito i pasek, trzyma ERG i reaguje na sterowanie', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 1000 });
    await page.addInitScript(() => localStorage.setItem('strava-analizator.color-mode', 'dark'));
    const calls = await mockWorkoutApi(page);
    await page.goto('/workout/exec-e2e?devices=sim');
    await expect(page.getByRole('heading', { level: 1, name: 'Rozgrzewka' })).toBeVisible();

    await connectSimulatedDevices(page);
    const live = page.getByRole('region', { name: 'Dane na żywo' });
    await expect(live.getByText(/cel \d+ W/)).toBeVisible();
    await expect(page.getByText(/^ERG \d+ W$/)).toBeVisible({ timeout: 10_000 });
    // Cadence and heart rate stream from the simulated devices (NP only appears after 30 s).
    await expect(live.getByText(/^\d{2,3}$/)).toHaveCount(3, { timeout: 10_000 });

    const before = Number((await page.getByText(/^ERG \d+ W$/).textContent())?.match(/\d+/)?.[0]);
    await page.getByRole('button', { name: 'Intensywność +5%' }).click();
    await expect.poll(async () => Number((await page.getByText(/^ERG \d+ W$/).textContent())?.match(/\d+/)?.[0])).toBeGreaterThan(before);

    await page.getByRole('button', { name: 'Pauza' }).click();
    await expect(page.getByRole('button', { name: 'Wznów' })).toBeVisible();
    await expect(page.getByText(/^ERG \d+ W$/)).toHaveCount(0);
    await expect.poll(() => calls.some((call) => call.path.endsWith('/events') && (call.body as { type?: string })?.type === 'PAUSE')).toBe(true);

    await page.getByRole('button', { name: 'Wznów' }).click();
    await page.getByRole('button', { name: 'Pomiń' }).click();
    await expect(page.getByRole('heading', { level: 1, name: 'Próg' })).toBeVisible();

    await page.evaluate(() => (window as unknown as { __trainerSim: { drop: (kind: string, ms: number) => void } }).__trainerSim.drop('trainer', 3_000));
    await expect(page.getByText(/Trenażer: utracono/)).toBeVisible();
    await expect(page.getByText(/Trenażer: utracono/)).toHaveCount(0, { timeout: 10_000 });

    await page.screenshot({ path: '../artifacts/trainer-cockpit/cockpit-desktop-dark.png' });
  });

  test('zegar staje, gdy kolarz przestaje pedałować, i rusza, gdy wraca', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
    const calls = await mockWorkoutApi(page);
    await page.goto('/workout/exec-e2e?devices=sim');
    await expect(page.getByRole('heading', { level: 1, name: 'Rozgrzewka' })).toBeVisible();
    await connectSimulatedDevices(page);
    const events = () => calls.filter((call) => call.path.endsWith('/events')).map((call) => (call.body as { type?: string })?.type);
    const pedal = (on: boolean) => page.evaluate((value) => (window as unknown as { __trainerSim: { setPedalling: (on: boolean) => void } }).__trainerSim.setPedalling(value), on);

    await pedal(false);
    await expect(page.getByRole('button', { name: 'Wznów' })).toBeVisible({ timeout: 15_000 });
    // the button flips at once (optimistic), the event request follows a moment later
    await expect.poll(events).toContain('PAUSE');

    await pedal(true);
    await expect(page.getByRole('button', { name: 'Pauza' })).toBeVisible({ timeout: 10_000 });
    await expect.poll(events).toContain('RESUME');
  });

  test('jazda swobodna: jeden otwarty krok bez celu, "Zakończ" kończy trening jako ukończony', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
    const calls = await mockWorkoutApi(page, {
      workoutNameSnapshot: 'Jazda swobodna', stepsSnapshot: [{ type: 'freeRide', name: 'Jazda swobodna', durationType: 'OPEN' }],
    });
    await page.goto('/workout/exec-e2e?devices=sim');
    await expect(page.getByRole('heading', { level: 1, name: 'Jazda swobodna' })).toBeVisible();
    await connectSimulatedDevices(page);
    await expect(page.getByText(/^ERG \d+ W$/)).toHaveCount(0);

    await page.getByRole('button', { name: 'Zakończ' }).click();
    await expect(page.getByText('Trening ukończony')).toBeVisible();
    await expect.poll(() => calls.some((call) => call.path.endsWith('/complete'))).toBe(true);
  });

  test('tryb trasy: dawna jazda steruje nachyleniem, pozycja przeżywa odświeżenie', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 1000 });
    await mockWorkoutApi(page, {
      workoutNameSnapshot: 'Jazda swobodna', stepsSnapshot: [{ type: 'freeRide', name: 'Jazda swobodna', durationType: 'OPEN' }],
    });
    const ride = { id: 'hill', name: 'Podjazd', sportType: 'Ride', indoor: false, startedAt: '2026-08-01T08:00:00Z', distanceM: 5_000, elevationGainM: 250, summaryPolyline: '_p~iF~ps|U_ulLnnqC_mqNvxq`@' };
    const distance = Array.from({ length: 101 }, (_, i) => i * 50);
    await page.route('**/api/routes', (route) => route.fulfill({ json: [] }));
    await page.route('**/api/v2/activities?*', (route) => route.fulfill({ json: { items: [ride], page: 0, size: 100, totalElements: 1 } }));
    await page.route('**/api/v2/activities/hill', (route) => route.fulfill({ json: ride }));
    let streamsReady = Promise.resolve();
    await page.route('**/api/v2/activities/hill/streams?*', async (route) => { await streamsReady; await route.fulfill({ json: { distance, altitude: distance.map((d) => 300 + d * 0.05) } }); });
    await page.goto('/workout/exec-e2e?devices=sim');
    await connectSimulatedDevices(page);

    const control = page.getByRole('region', { name: 'Sterowanie' });
    await control.getByRole('button', { name: 'Trasa', exact: true }).click();
    await expect(control.getByText(/Wybierz trasę poniżej/)).toBeVisible();
    await control.getByRole('combobox', { name: 'Trasa do przejechania' }).click();
    await page.getByRole('option', { name: /Podjazd/ }).click();
    await expect(page.getByRole('region', { name: 'Dane na żywo' }).getByText(/^nachylenie [45],\d%$/)).toBeVisible({ timeout: 15_000 });
    await expect(control.getByRole('img', { name: 'Mapa trasy z Twoją pozycją' })).toBeVisible();
    await page.getByRole('button', { name: 'Intensywność -5%' }).click();
    await expect(control.getByText(/trenażer 4,\d% \(trudność 90%/)).toBeVisible();

    // the trace is saved every 15 s; the place on the route comes back with it
    const meters = () => page.evaluate(() => JSON.parse(localStorage.getItem('workout-trace:exec-e2e') ?? '{}').route?.meters ?? 0);
    await expect.poll(meters, { timeout: 40_000 }).toBeGreaterThan(20);
    const saved = await meters();
    let release = () => {};
    streamsReady = new Promise<void>((resolve) => { release = resolve; });
    await page.reload();
    await connectSimulatedDevices(page);
    // media mode hides the route panel: a route still loading must reach the trainer all the same
    await page.getByRole('button', { name: 'Tryb mediów', exact: true }).click();
    release();
    await expect(page.getByText(/^nachylenie \d,\d%$/).first()).toBeVisible({ timeout: 10_000 });
    await page.getByRole('button', { name: 'Wyjdź z trybu mediów' }).click();
    await expect(control.getByText(/trudność 90%/)).toBeVisible();
    expect(await meters()).toBeGreaterThanOrEqual(saved);
  });

  test('tryb tętna: jazda swobodna z mocą dobieraną do tętna, cel ± i zapamiętany tryb', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 1000 });
    await mockWorkoutApi(page, {
      workoutNameSnapshot: 'Jazda swobodna', stepsSnapshot: [{ type: 'freeRide', name: 'Jazda swobodna', durationType: 'OPEN' }],
    });
    await page.goto('/workout/exec-e2e?devices=sim');
    await connectSimulatedDevices(page);
    await expect(page.getByText(/^ERG \d+ W$/)).toHaveCount(0);

    const control = page.getByRole('region', { name: 'Sterowanie' });
    await control.getByRole('button', { name: 'Tętno', exact: true }).click();
    // the controller drives ERG even though the step has no power target
    await expect(page.getByText(/^ERG \d+ W$/)).toBeVisible({ timeout: 10_000 });
    await expect(control.getByText('Cel tętna: 130 bpm', { exact: true })).toBeVisible();
    await page.getByRole('button', { name: 'Podnieś cel tętna' }).click();
    await expect(control.getByText('Cel tętna: 132 bpm', { exact: true })).toBeVisible();
    await expect(page.getByRole('region', { name: 'Dane na żywo' }).getByText(/cel 132 bpm/)).toBeVisible();

    await page.reload();
    await connectSimulatedDevices(page);
    await expect(control.getByText('Cel tętna: 132 bpm', { exact: true })).toBeVisible();
    await expect(page.getByText(/^ERG \d+ W$/)).toBeVisible({ timeout: 10_000 });
  });

  test('nagrywa przejazd w aplikacji i po treningu udostępnia plik FIT', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
    const calls = await mockWorkoutApi(page);
    await page.goto('/workout/exec-e2e?devices=sim');
    await expect(page.getByRole('heading', { level: 1, name: 'Rozgrzewka' })).toBeVisible();
    await connectSimulatedDevices(page);

    await page.getByRole('button', { name: 'Urządzenia' }).click();
    await page.getByLabel('Nagrywaj przejazd w aplikacji').check();
    await page.getByRole('button', { name: 'Zamknij panel urządzeń' }).click();
    await expect(page.getByText('REC', { exact: true })).toBeVisible();
    await page.waitForTimeout(4_000);

    await page.getByRole('button', { name: 'Zakończ' }).click();
    await page.getByRole('dialog', { name: 'Przerwać trening?' }).getByRole('button', { name: 'Przerwij' }).click();
    await expect(page.getByText('Trening przerwany')).toBeVisible();
    await expect(page.getByRole('link', { name: 'Pobierz plik FIT' })).toHaveAttribute('href', '/api/v2/workouts/executions/exec-e2e/export/activity.fit');
    await expect(page.getByLabel('Dane z trenażera')).toBeVisible();

    const uploads = calls.filter((call) => call.path.endsWith('/executions/exec-e2e/samples'));
    expect(uploads.length).toBeGreaterThan(0);
    const first = uploads[0]?.body as { chunkIndex: number; samples: Array<{ powerWatts: number | null; atMs: number }> };
    expect(first.chunkIndex).toBe(0);
    expect(first.samples.length).toBeGreaterThanOrEqual(3);
    expect(first.samples.some((sample) => (sample.powerWatts ?? 0) > 0)).toBe(true);
  });

  test('układ mobilny bez poziomego przewijania', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await mockWorkoutApi(page);
    await page.goto('/workout/exec-e2e?devices=sim');
    await expect(page.getByRole('heading', { level: 1, name: 'Rozgrzewka' })).toBeVisible();
    await connectSimulatedDevices(page);
    await page.waitForTimeout(3_000);
    expect(await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1)).toBe(false);
    await page.screenshot({ path: '../artifacts/trainer-cockpit/cockpit-mobile.png', fullPage: true });
  });
});
