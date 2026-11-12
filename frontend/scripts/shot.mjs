// Screenshot one story for a design review. Needs `npm run storybook` running (:6006).
// usage: node scripts/shot.mjs <storyId> [side|overlay]  → .shots/<storyId>[-<mode>].png
import { mkdirSync } from 'node:fs';

import { chromium } from 'playwright';

const [id, mode = 'off'] = process.argv.slice(2);
if (!id || !['off', 'side', 'overlay'].includes(mode)) {
  console.error('usage: node scripts/shot.mjs <storyId> [side|overlay]');
  process.exit(1);
}
const base = process.env.STORYBOOK_URL ?? 'http://localhost:6006';
const out = `.shots/${id}${mode === 'off' ? '' : `-${mode}`}.png`;
mkdirSync('.shots', { recursive: true });

const browser = await chromium.launch();
try {
  // the `mockup` viewport: one mockup px = one CSS px
  const page = await browser.newPage({ viewport: { width: 1586, height: 992 } });
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(`${base}/iframe.html?id=${encodeURIComponent(id)}&viewMode=story&globals=theme:dark;compare:${mode}`, { waitUntil: 'networkidle' });
  // compare modes: just the compare frame; otherwise the story's largest top-level element (skips skip links, portals)
  await page.locator(mode === 'off' ? '#storybook-root > *' : '[data-compare]').first().waitFor();
  const index = mode === 'off' ? await page.evaluate(() => {
    const areas = [...document.querySelectorAll('#storybook-root > *')].map((el) => el.getBoundingClientRect().width * el.getBoundingClientRect().height);
    return areas.indexOf(Math.max(...areas));
  }) : 0;
  const root = page.locator(mode === 'off' ? '#storybook-root > *' : '[data-compare]').nth(index);
  await page.evaluate(async () => {
    await document.fonts.ready;
    await Promise.all([...document.images].map((img) => img.decode().catch(() => undefined)));
  });
  // side mode can be wider than the viewport: grow it so nothing is clipped
  const width = await page.evaluate(() => document.documentElement.scrollWidth);
  if (width > 1586) await page.setViewportSize({ width, height: 992 });
  await root.screenshot({ path: out, animations: 'disabled' });
  if (errors.length) console.error(`page errors:\n${errors.join('\n')}`);
  console.log(out);
} finally {
  await browser.close();
}
