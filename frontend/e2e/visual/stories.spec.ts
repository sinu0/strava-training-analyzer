import { readFileSync } from 'node:fs';

import { expect, test } from '@playwright/test';

interface IndexEntry { id: string; title: string; name: string; type: 'story' | 'docs' }

// Foundations, @/ui and the sheet reference (Reference/*, dark only: the mockups are dark) are the visual contract
// of the app; Playground stories follow the controls, so they are not part of it.
const stories = Object.values(
  (JSON.parse(readFileSync('storybook-static/index.json', 'utf8')) as { entries: Record<string, IndexEntry> }).entries,
).filter((entry) => entry.type === 'story' && /^(UI|Foundations|Reference)\//.test(entry.title) && entry.name !== 'Playground');

for (const story of stories) {
  for (const theme of story.title.startsWith('Reference/') ? (['dark'] as const) : (['light', 'dark'] as const)) {
    test(`${story.title} / ${story.name} (${theme})`, async ({ page }) => {
      // Baselines are rendered on the development machine; CI fonts differ, so only local runs compare pixels.
      test.skip(Boolean(process.env.CI), 'Screenshot baselines depend on the rendering system.');
      await page.goto(`/iframe.html?id=${story.id}&viewMode=story&globals=theme:${theme};language:pl`);
      // Storybook marks the body once the story has rendered (also for stories that render nothing or only a portal)
      await page.waitForFunction(() => document.body.classList.contains('sb-show-main'));
      await page.waitForLoadState('networkidle');
      await page.evaluate(() => document.fonts.ready);
      // only the story itself keeps baselines small; portals (dialogs, tooltips) render outside the root
      const root = page.locator('#storybook-root');
      const box = await root.boundingBox();
      const target = /dialog|tooltip/i.test(story.name) || !box || box.height < 1 ? page : root;
      await expect(target).toHaveScreenshot(`${story.id}-${theme}.png`);
    });
  }
}
