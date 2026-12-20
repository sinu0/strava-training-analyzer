// Self-check: node scripts/ai-eval/validator.test.mjs
import assert from 'node:assert/strict';
import { contradictions, leakedKeys, nonLatin, validate } from './validator.mjs';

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

assert.deepEqual(leakedKeys('Twoje form_index_pct i tsb są niskie, ale TSB -12 i TSS są ok.'), ['form_index_pct', 'tsb'], 'leaked keys');
assert.deepEqual(leakedKeys('Świeżość (TSB) to -12, TSS 120.'), [], 'abbreviations are fine');
assert.deepEqual(nonLatin('Jazda była łatwa, żółć. Это плохо'), ['Э', 'т', 'о', 'п', 'л', 'о', 'х', 'о'], 'cyrillic');
assert.deepEqual(nonLatin('Zażółć gęślą jaźń, 12 % – ok.'), [], 'Polish diacritics and punctuation are fine');
const tired = { load: { ocena_tsb: 'duże zmęczenie' } };
assert.equal(contradictions('Jesteś w dobrej formie i świeży.', tired).length, 1, 'fresh vs tired label');
assert.equal(contradictions('Jesteś mocno zmęczony po tygodniu.', tired).length, 0, 'tired matches tired label');
assert.equal(contradictions('Jesteś lekko zmęczony.', { load: { ocena_tsb: 'świeżość' } }).length, 1, 'tired vs fresh label');
assert.equal(contradictions('Jesteś świeży.', { case_type: 'ride' }).length, 0, 'no TSB label, no check');
assert.equal(validate('Jesteś świeży, tsb -12.', tired).leaks.length, 1, 'validate reports the new flags');

assert.equal(contradictions('Zmęczenie odbija się na Twojej świeżości.', tired).length, 0, 'neutral noun is not a claim');
console.log('validator ok');
