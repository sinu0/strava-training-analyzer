// Self-check: node scripts/ai-eval/validator.test.mjs
import assert from 'node:assert/strict';
import { validate } from './validator.mjs';

const facts = {
  date: '2026-09-06',
  duration_min: 90,
  np_w: 177.1484,
  if: 0.7702,
  tsb: -12,
  aerobic_decoupling_pct: 2.35,
  planned: 'Sweet Spot 3×15',
  hr_zone_min: { Z2: 78 },
};

const flags = (text) => validate(text, facts).flags;

assert.deepEqual(flags('NP 177 W, IF 0,77, TSB -12.'), [], 'rounded values and sign');
assert.deepEqual(flags('NP około 180 W przy 77 % FTP.'), [], 'tens rounding and fraction → percent');
assert.deepEqual(flags('Jazda trwała 1,5 h (1:30 h), czyli 90 min.'), [], 'minutes ↔ hours');
assert.deepEqual(flags('Dryf tętna 2,4 %, 78 min w Z2, plan 3×15, 6 września.'), [], 'decimals, zones, strings, dates');
assert.deepEqual(flags('NP 185 W, TSS 120 i 4 h jazdy.'), ['185', '120', '4'], 'invented numbers are flagged');
assert.deepEqual(flags('IF 0,8'), [], 'one decimal rounds 0.7702 to 0.8');
assert.deepEqual(flags('IF 0,78'), ['0,78'], 'two decimals must match 0.77');
assert.deepEqual(validate('Bez liczb.', facts).numbers, []);

console.log('validator ok');
