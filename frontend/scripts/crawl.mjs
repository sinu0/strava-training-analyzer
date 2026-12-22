// Screenshots of every screen of the running app, plus what a user would trip over: page errors, failed
// requests, horizontal overflow, controls smaller than 24 px or without a name. Read-only: it only opens pages.
// usage: node scripts/crawl.mjs <outDir> [baseUrl] [pl|en]
import { mkdirSync } from 'node:fs';

import { chromium } from 'playwright';

const [out, base = 'http://localhost', language = 'pl'] = process.argv.slice(2);
if (!out) {
  console.error('usage: node scripts/crawl.mjs <outDir> [baseUrl] [pl|en]');
  process.exit(1);
}
mkdirSync(out, { recursive: true });
const get = async (path) => (await fetch(`${base}/api${path}`)).json().catch(() => null);
const ride = (await get('/v2/activities?size=1'))?.items?.[0]?.id;
const segment = (await get('/v2/segments?size=1'))?.items?.[0]?.id;
const routes = ['/', '/activities', '/activities?view=calendar', '/analytics', '/analytics?tab=form', '/analytics?tab=fitness', '/training',
  '/training?tab=library', '/training?tab=scenario', '/training?tab=context', '/training?tab=review', '/segments', '/routes', '/weather', '/more',
  '/profile', '/health', '/weight', '/data', '/settings', ...['athlete', 'integrations', 'sync', 'ai', 'weather', 'equipment', 'maintenance', 'sensors'].map((tab) => `/settings?tab=${tab}`),
  ...(ride ? [`/activities/${ride}`] : []), ...(segment ? [`/segments/${segment}`] : [])];

const browser = await chromium.launch();
const jobs = routes.flatMap((route) => [[route, 390], [route, 1440]]);
const visit = async ([route, width]) => {
  const context = await browser.newContext({ viewport: { width, height: width === 390 ? 844 : 900 }, locale: language === 'en' ? 'en-GB' : 'pl-PL', timezoneId: 'Europe/Warsaw' });
  await context.addInitScript((lang) => localStorage.setItem('strava-analizator.language', lang), language);
  const page = await context.newPage();
  const problems = [];
  page.on('pageerror', (e) => problems.push(`error: ${e.message}`));
  page.on('console', (m) => { if (m.type() === 'error') problems.push(`console: ${m.text().slice(0, 200)}`); });
  page.on('response', (r) => { if (r.status() >= 400) problems.push(`${r.status()} ${r.url().replace(base, '')}`); });
  await page.goto(base + route, { waitUntil: 'networkidle', timeout: 20_000 }).catch((e) => problems.push(e.message.split('\n')[0]));
  problems.push(...await page.evaluate(() => {
    const found = [];
    const { scrollWidth, clientWidth } = document.documentElement;
    if (scrollWidth > clientWidth) found.push(`overflow ${scrollWidth} > ${clientWidth}`);
    for (const el of document.querySelectorAll('button, a[href], input:not([aria-hidden="true"]), [role="button"]')) {
      const { width: w, height: h } = el.getBoundingClientRect();
      const name = el.getAttribute('aria-label') || el.textContent?.trim() || el.getAttribute('title') || el.labels?.[0]?.textContent || el.getAttribute('aria-labelledby');
      if (w && h && !name) found.push(`no name: ${el.outerHTML.slice(0, 120)}`);
      if (w > 1 && h > 1 && (w < 24 || h < 24) && el.tagName === 'BUTTON') found.push(`small ${Math.round(w)}×${Math.round(h)}: ${name?.slice(0, 40)}`);
    }
    return found;
  }));
  const file = `${route.replace(/[^a-z0-9]+/gi, '-').replace(/^-|-$/g, '').slice(0, 40) || 'today'}-${width}.png`;
  await page.screenshot({ path: `${out}/${file}`, fullPage: true });
  if (problems.length) console.log(`${file}\n  ${[...new Set(problems)].join('\n  ')}`);
  await context.close();
};
await Promise.all(Array.from({ length: 6 }, async () => { for (let job = jobs.shift(); job; job = jobs.shift()) await visit(job); }));
await browser.close();
