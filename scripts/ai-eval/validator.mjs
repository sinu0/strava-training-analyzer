// Number validator: every number in the model's text must come from the facts.
//
// A text number matches a fact value when the fact, rounded to the precision the text shows, equals it.
// Accepted derived forms: absolute value (text sign is ignored), fraction ↔ percent (0.77 ↔ 77 %),
// minutes ↔ hours ("1,5 h", "2 h", "1:30 h" for 90 min), rounding to tens ("około 180 W" for 177),
// and the parts of dates in the facts ("6 września" for 2026-09-06).
// shortcut: the sign is not checked ("-12" and "12" are equal) and thousands separators ("1 054") are not
// parsed; upgrade if the graded answers show sign errors or large numbers.

const NUMBER = /(\d+):(\d{2})(?!\d)|\d+(?:[.,]\d+)?/g;

/** Collects every number in the facts, from numeric leaves and from numbers inside strings. */
export function factNumbers(facts) {
  const values = [];
  const walk = (node, key) => {
    if (node == null) return;
    if (typeof node === 'number') {
      values.push(Math.abs(node));
      if (/_min$/.test(key)) values.push(node / 60); // minutes → hours
      if (!Number.isInteger(node) && Math.abs(node) <= 1.5) values.push(Math.abs(node) * 100); // fraction → %
    } else if (typeof node === 'string') {
      for (const m of node.matchAll(/\d+(?:\.\d+)?/g)) values.push(Number(m[0]));
    } else if (Array.isArray(node)) {
      node.forEach((item) => walk(item, key));
    } else if (typeof node === 'object') {
      for (const [k, v] of Object.entries(node)) {
        walk(v, k);
        for (const m of k.matchAll(/\d+/g)) values.push(Number(m[0])); // e.g. "peak_5min_w", "Z2"
      }
    }
  };
  walk(facts, '');
  return values;
}

/** Extracts numbers from text; zone labels such as "Z2" are skipped, "1:30" becomes 1.5 (hours). */
export function textNumbers(text) {
  const found = [];
  for (const m of text.matchAll(NUMBER)) {
    const before = text[m.index - 1] ?? '';
    if (/[A-Za-z]/.test(before)) continue; // Z2, TE2 …: labels, not quantities
    if (m[1] !== undefined) {
      found.push({ raw: m[0], value: Number(m[1]) + Number(m[2]) / 60, decimals: 2, clock: true });
      continue;
    }
    const raw = m[0].replace(',', '.');
    found.push({ raw: m[0], value: Number(raw), decimals: raw.includes('.') ? raw.split('.')[1].length : 0 });
  }
  return found;
}

function supported(num, allowed) {
  return allowed.some((fact) => {
    if (num.clock) return Math.abs(fact - num.value) < 1 / 60 + 1e-9; // H:MM within a minute
    const p = 10 ** num.decimals;
    if (Math.round(fact * p) / p === num.value) return true;
    // "około 180" for 177: a round number (tens) the fact rounds to
    return num.decimals === 0 && num.value >= 50 && num.value % 10 === 0 && Math.round(fact / 10) * 10 === num.value;
  });
}

const KNOWN_KEYS = /\b(?:ctl|atl|tsb|tss)\b/g; // lowercase only: "TSB" as an abbreviation is allowed
const FRESH = /świeży|świeża|dobra forma|dobrej formie|wypoczęt/i; // not "świeżości": the noun is used neutrally ("wpływa na świeżość")
const TIRED = /(?:jesteś|czujesz się|jest)\s+(?:\S+\s+)?(?:zmęczon|przemęczon)/i;

/** Key names (snake_case or known abbreviations in lowercase) that leaked into the text. */
export const leakedKeys = (text) => [...text.matchAll(/\b[a-z][a-z0-9]*(?:_[a-z0-9]+)+\b/g), ...text.matchAll(KNOWN_KEYS)].map((m) => m[0]);

/** Letters outside the Latin script (Cyrillic, CJK …); Polish diacritics are Latin. */
export const nonLatin = (text) => [...text.matchAll(/(?!\p{Script=Latin})\p{L}/gu)].map((m) => m[0]);

/** Judgements that contradict the TSB label in the facts (cheap regex checks, negations are not handled). */
export function contradictions(text, facts) {
  const band = facts?.load?.ocena_tsb;
  const out = [];
  if ((band === 'zmęczenie' || band === 'duże zmęczenie') && FRESH.test(text)) out.push(`text says fresh/good form, TSB label is "${band}"`);
  if (band === 'świeżość' && TIRED.test(text)) out.push('text says tired, TSB label is "świeżość"');
  return out;
}

/** Returns the numbers found in the text, the ones the facts do not support, and the other flags. */
export function validate(text, facts) {
  const allowed = factNumbers(facts);
  const numbers = textNumbers(text);
  return {
    numbers: numbers.map((n) => n.raw),
    flags: numbers.filter((n) => !supported(n, allowed)).map((n) => n.raw),
    leaks: leakedKeys(text),
    nonLatin: nonLatin(text),
    contradictions: contradictions(text, facts),
  };
}
