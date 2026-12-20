import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { gzipSync } from 'node:zlib';

const assetsDirectory = new URL('../dist/assets/', import.meta.url);
const distDirectory = new URL('../dist/', import.meta.url);
const files = readdirSync(assetsDirectory).filter((file) => file.endsWith('.js'));

const budgets = [
  { label: 'wejście aplikacji', pattern: /^index-[\w-]+\.js$/, maxGzipKb: 115 },
  { label: 'ekran Dzisiaj', pattern: /^TodayPage-[\w-]+\.js$/, maxGzipKb: 30 },
  { label: 'ekran Tras', pattern: /^RoutePlannerPage-[\w-]+\.js$/, maxGzipKb: 25 },
];

let failed = false;

for (const budget of budgets) {
  const file = files.find((candidate) => budget.pattern.test(candidate));
  if (!file) {
    console.error(`Brak artefaktu dla budżetu: ${budget.label}`);
    failed = true;
    continue;
  }
  const gzipKb = gzipSync(readFileSync(join(assetsDirectory.pathname, file))).byteLength / 1024;
  const status = gzipKb <= budget.maxGzipKb ? 'OK' : 'PRZEKROCZONY';
  console.log(`${budget.label}: ${gzipKb.toFixed(2)} kB gzip / ${budget.maxGzipKb} kB — ${status}`);
  if (gzipKb > budget.maxGzipKb) failed = true;
}

const indexHtml = readFileSync(join(distDirectory.pathname, 'index.html'), 'utf8');
const initialFiles = [...new Set(
  [...indexHtml.matchAll(/(?:src|href)="\/(assets\/[^" ]+\.js)"/g)].map((match) => match[1]),
)];
const initialGzipKb = initialFiles.reduce((total, file) => (
  total + gzipSync(readFileSync(join(distDirectory.pathname, file))).byteLength / 1024
), 0);
const initialBudgetKb = 210;
const initialStatus = initialGzipKb <= initialBudgetKb ? 'OK' : 'PRZEKROCZONY';
console.log(`początkowy JavaScript: ${initialGzipKb.toFixed(2)} kB gzip / ${initialBudgetKb} kB — ${initialStatus}`);
if (initialGzipKb > initialBudgetKb) failed = true;

const largest = files
  .map((file) => ({
    file,
    gzipKb: gzipSync(readFileSync(join(assetsDirectory.pathname, file))).byteLength / 1024,
  }))
  .sort((left, right) => right.gzipKb - left.gzipKb)[0];

if (largest && largest.gzipKb > 110) {
  console.error(`Największy chunk ${largest.file} ma ${largest.gzipKb.toFixed(2)} kB gzip (limit 110 kB).`);
  failed = true;
}

// chunks that statically import each other run in an order where one sees the other unset at load
// (the ui ↔ charts cycle blanked the whole app); dev mode has no chunks, so only this catches it
const imports = new Map(files.map((file) => [file, [...readFileSync(join(assetsDirectory.pathname, file), 'utf8')
  .matchAll(/(?:from|import)\s*"\.\/([^"]+\.js)"/g)].map((match) => match[1])]));
const cycle = (start) => {
  const stack = [[start, [start]]];
  const seen = new Set();
  while (stack.length) {
    const [file, path] = stack.pop();
    for (const next of imports.get(file) ?? []) {
      if (next === start) return [...path, next];
      if (!seen.has(next)) { seen.add(next); stack.push([next, [...path, next]]); }
    }
  }
  return null;
};
const found = files.map(cycle).find(Boolean);
if (found) {
  console.error(`Cykl importów między chunkami: ${found.join(' → ')} — rozbij go (vite.config.ts codeSplitting / moduleSideEffects).`);
  failed = true;
}

if (failed) process.exitCode = 1;
