import { fileURLToPath } from 'node:url';

import { expect, test, type Page } from '../fixtures';

const START = Date.now();
const WEBM = fileURLToPath(new URL('../fixtures-media/tiny.webm', import.meta.url));

const execution = {
  id: 'exec-e2e', scheduledWorkoutId: 'plan-e2e', workoutNameSnapshot: '3 × 5 min próg',
  stepsSnapshot: [
    { type: 'warmup', name: 'Rozgrzewka', durationSec: 600, powerPctFtpLow: 50, powerPctFtpHigh: 70 },
    { type: 'steady', name: 'Próg', durationSec: 300, powerPctFtpLow: 95, powerPctFtpHigh: 100 },
  ],
  ftpWatts: 250, lthrBpm: null, maxHrBpm: null, restingHrBpm: null,
  startedAt: new Date(START).toISOString(), finishedAt: null, status: 'RUNNING',
  currentStepIndex: 0, workoutElapsedMs: 240_000, stepElapsedMs: 240_000, runningSince: new Date(START).toISOString(),
  intensityAdjustmentPct: 0, skippedStepIndexes: [], repeatedStepIndexes: [], rpe: null, feeling: null, notes: null,
  activityId: null, activityMatchStatus: 'PENDING', complianceStatus: 'UNKNOWN', complianceScore: null,
  complianceAlgorithmVersion: 'v1', deliveryMethod: 'ON_DEVICE', stateVersion: 1, updatedAt: new Date(START).toISOString(),
};

/** The stub of the YouTube embed records every player command the cockpit posts to it. */
const YOUTUBE_STUB = `<!doctype html><body><script>
window.cmds = [];
addEventListener('message', (e) => { try { window.cmds.push(JSON.parse(e.data)); } catch (_) {} });
</script>stub player</body>`;

async function setup(page: Page, viewport: { width: number; height: number }) {
  await page.setViewportSize(viewport);
  await page.route('**/api/**', async (route) => {
    const path = new URL(route.request().url()).pathname;
    if (!path.startsWith('/api/')) return route.continue();
    if (path.endsWith('/executions/active') || path.endsWith('/executions/exec-e2e')) return route.fulfill({ json: execution });
    if (/\/(events|complete|abort)$/.test(path)) return route.fulfill({ status: 204, body: '' });
    if (path === '/api/v2/reader') {
      return route.fulfill({ json: { title: 'Jazda w strefie 2', siteName: 'example.com', url: 'https://example.com/article',
        blocks: [{ kind: 'PARAGRAPH', text: 'Spokojna jazda buduje bazę tlenową.' }] } });
    }
    return route.fulfill({ json: {} });
  });
  await page.route('https://www.youtube.com/embed/**', (route) => route.fulfill({ contentType: 'text/html', body: YOUTUBE_STUB }));
  await page.goto('/workout/exec-e2e?devices=sim');
  await expect(page.getByRole('heading', { level: 1, name: 'Rozgrzewka' })).toBeVisible();
  await page.getByRole('button', { name: 'Urządzenia' }).click();
  const sheet = page.getByRole('presentation');
  await sheet.getByRole('button', { name: 'Połącz' }).first().click();
  await sheet.getByRole('button', { name: 'Połącz' }).first().click();
  await expect(sheet.getByRole('button', { name: 'Rozłącz' })).toHaveCount(2);
  await page.getByRole('button', { name: 'Zamknij panel urządzeń' }).click();
  await page.getByRole('button', { name: 'Tryb mediów' }).click();
}

const noHorizontalScroll = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1);

test.describe('Tryb mediów w kokpicie', () => {
  test('YouTube pod półprzezroczystą nakładką z liczbami, pauza razem z treningiem', async ({ page }) => {
    await setup(page, { width: 360, height: 740 });
    await page.getByLabel('Link YouTube, wideo lub strony').fill('https://youtu.be/dQw4w9WgXcQ?t=30');
    await page.getByRole('button', { name: 'Odtwórz' }).click();

    const iframe = page.locator('iframe[title="Odtwarzacz mediów"]');
    await expect(iframe).toHaveAttribute('src', /^https:\/\/www\.youtube\.com\/embed\/dQw4w9WgXcQ\?.*enablejsapi=1.*start=30/);
    await expect(iframe).toHaveAttribute('referrerpolicy', 'strict-origin-when-cross-origin');
    const frame = page.frames().find((f) => f.url().includes('/embed/'))!;

    const band = page.getByRole('region', { name: 'Dane treningu' });
    await expect(band.getByText(/cel \d+ W/)).toBeVisible();
    await expect(band.getByText(/^\d{2,3}$/).first()).toBeVisible({ timeout: 10_000 });
    await expect(band.getByText('Rozgrzewka')).toBeVisible();

    // media fills the screen and the band floats over it; nothing scrolls sideways
    const [media, bandBox] = [await iframe.boundingBox(), await band.boundingBox()];
    expect(media!.height).toBeGreaterThanOrEqual(740 * 0.6);
    expect(bandBox!.y).toBeGreaterThanOrEqual(media!.y - 1);
    expect(bandBox!.y + bandBox!.height).toBeLessThanOrEqual(media!.y + media!.height + 1);
    expect(await noHorizontalScroll(page)).toBe(true);
    await page.screenshot({ path: '../artifacts/trainer-cockpit/media-half-width.png' });

    await band.getByRole('button', { name: 'Pauza' }).click();
    await expect.poll(() => frame.evaluate(() => (window as unknown as { cmds: Array<{ func: string }> }).cmds.map((c) => c.func))).toContain('pauseVideo');
    await band.getByRole('button', { name: 'Wznów' }).click();
    await expect.poll(() => frame.evaluate(() => (window as unknown as { cmds: Array<{ func: string }> }).cmds.map((c) => c.func))).toContain('playVideo');

    await band.getByRole('button', { name: 'Wyjdź z trybu mediów' }).click();
    await expect(page.getByRole('heading', { level: 1, name: 'Rozgrzewka' })).toBeVisible();
    expect(await page.evaluate(() => localStorage.getItem('strava-analizator.workout-media'))).toContain('youtu.be/dQw4w9WgXcQ');

    // back to media mode: the same player is still there, the video did not start over
    await page.getByRole('button', { name: 'Tryb mediów' }).click();
    await expect(iframe).toBeVisible();
    expect(await frame.evaluate(() => (window as unknown as { cmds: unknown[] }).cmds.length)).toBeGreaterThan(0);
  });

  test('lokalny plik wideo gra na całym ekranie także w poziomie', async ({ page }) => {
    await setup(page, { width: 640, height: 360 });
    await page.locator('input[type="file"]').setInputFiles(WEBM);
    const video = page.locator('video');
    await expect(video).toBeVisible();
    await expect.poll(() => video.evaluate((v: HTMLVideoElement) => v.readyState)).toBeGreaterThanOrEqual(1);

    const media = await video.boundingBox();
    expect(media!.width).toBeGreaterThanOrEqual(640 * 0.9);
    expect(await noHorizontalScroll(page)).toBe(true);
    await page.screenshot({ path: '../artifacts/trainer-cockpit/media-landscape.png' });
  });

  test('strona: najpierw tryb czytania, potem oryginał w ramce; nieprawidłowy adres daje błąd', async ({ page }) => {
    await setup(page, { width: 1280, height: 800 });
    await page.getByLabel('Link YouTube, wideo lub strony').fill('to nie jest adres');
    await page.getByRole('button', { name: 'Odtwórz' }).click();
    await expect(page.getByText('To nie wygląda na adres http(s).')).toBeVisible();
    await page.getByLabel('Link YouTube, wideo lub strony').fill('https://example.com/article');
    await page.getByRole('button', { name: 'Odtwórz' }).click();
    await expect(page.getByRole('heading', { name: 'Jazda w strefie 2' })).toBeVisible();
    await expect(page.getByText('Spokojna jazda buduje bazę tlenową.')).toBeVisible();
    await page.getByRole('button', { name: 'Tryb czytania', pressed: true }).click();
    await expect(page.locator('iframe[title="Odtwarzacz mediów"]')).toHaveAttribute('src', 'https://example.com/article');
    await expect(page.getByText(/odmawia|nie pozwala na osadzenie/)).toBeVisible();
    await expect(page.getByRole('button', { name: 'Otwórz w nowym oknie' })).toBeVisible();
  });
});
