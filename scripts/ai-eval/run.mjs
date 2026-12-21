#!/usr/bin/env node
// Evaluation of LLMs for the day explanation and the ride comment (stage 8.1).
// Usage: node scripts/ai-eval/run.mjs --models qwen2.5:7b[,llama3.1:8b] [--cases ai-eval-out/cases.json]
//        node --env-file=.env scripts/ai-eval/run.mjs --saved [--models a,b]   (provider and key from Settings → AI)
//        [--api http://127.0.0.1:11435/v1] [--key-env NAME] [--backend http://localhost:8080] [--out ai-eval-out]
// --api takes any OpenAI-compatible base URL. A hosted one receives the training facts of every case.
// Outputs hold private training data: they go to ai-eval-out/ (git-ignored), never commit them.
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { parseArgs } from 'node:util';
import { dayFacts, loadContext, makeApi, rideFacts, selectCases } from './facts.mjs';
import { ask } from './client.mjs';
import { messages } from './prompt.mjs';
import { savedProvider } from './saved-provider.mjs';
import { validate } from './validator.mjs';

const HOSTED_PARALLEL = 8;

const { values: args } = parseArgs({
  options: {
    models: { type: 'string' },
    saved: { type: 'boolean', default: false },
    cases: { type: 'string' },
    backend: { type: 'string', default: 'http://localhost:8080' },
    api: { type: 'string', default: 'http://127.0.0.1:11435/v1' },
    'key-env': { type: 'string' },
    out: { type: 'string', default: 'ai-eval-out' },
  },
});

const flat = (obj, prefix = '') =>
  Object.entries(obj ?? {}).flatMap(([k, v]) =>
    v && typeof v === 'object' && !Array.isArray(v) ? flat(v, `${prefix}${k}.`) : [[`${prefix}${k}`, Array.isArray(v) ? v.join(', ') : v]],
  );
const pct = (a, b) => (b ? `${Math.round((100 * a) / b)} %` : '–');
const quantile = (xs, q) => {
  const s = [...xs].sort((a, b) => a - b);
  return s.length ? s[Math.min(s.length - 1, Math.floor(q * s.length))] : 0;
};

function gradingMarkdown(stamp, models, cases, rows) {
  const out = [`# AI eval ${stamp}`, '', 'Prompt v3 (Polish labels, pre-computed judgements, example answers, "no plan" stated)', '', 'Grade each answer: tick one box in its `ocena:` line (good / acceptable / bad). Threshold to keep the feature: >= 80 % good or acceptable.', ''];
  out.push('| model | answers | valid JSON | latency median / p90 (s) | answers with flags | flagged numbers | leaked keys | non-Latin | contradictions |', '|---|---|---|---|---|---|---|---|---|');
  for (const m of models) {
    const mine = rows.filter((x) => x.model === m);
    const lat = mine.map((x) => x.latencyMs / 1000);
    const nums = mine.reduce((s, x) => s + x.validator.numbers.length, 0);
    const flags = mine.reduce((s, x) => s + x.validator.flags.length, 0);
    out.push(`| ${m} | ${mine.length} | ${mine.filter((x) => x.parsed).length} | ${quantile(lat, 0.5).toFixed(1)} / ${quantile(lat, 0.9).toFixed(1)} | ${pct(mine.filter((x) => x.validator.flags.length).length, mine.length)} | ${flags} / ${nums} (${pct(flags, nums)}) | ${pct(mine.filter((x) => x.validator.leaks.length).length, mine.length)} | ${pct(mine.filter((x) => x.validator.nonLatin.length).length, mine.length)} | ${pct(mine.filter((x) => x.validator.contradictions.length).length, mine.length)} |`);
  }
  cases.forEach((c, i) => {
    const facts = rows.find((x) => x.caseId === c.id)?.facts;
    out.push('', `## ${i + 1}. ${c.id}: ${c.type}, ${c.kind}`, '', '| fact | value |', '|---|---|');
    for (const [k, v] of flat(facts)) if (v != null && k !== 'case_type') out.push(`| ${k} | ${v} |`);
    for (const row of rows.filter((x) => x.caseId === c.id)) {
      out.push('', `### ${row.model} (${(row.latencyMs / 1000).toFixed(1)} s)`, '');
      if (row.parsed) {
        out.push(`**${row.parsed.summary}**`, '', ...row.parsed.points.map((p) => `* ${p}`));
      } else {
        out.push('Invalid answer:', '', '```', row.raw, '```');
      }
      const v = row.validator;
      out.push('', v.flags.length ? `Unsupported numbers: ${v.flags.join(', ')}` : 'Unsupported numbers: none');
      if (v.leaks.length) out.push(`Leaked keys: ${v.leaks.join(', ')}`);
      if (v.nonLatin.length) out.push(`Non-Latin letters: ${v.nonLatin.join('')}`);
      for (const c of v.contradictions) out.push(`Contradiction: ${c}`);
      out.push('', 'ocena: [ ] dobra [ ] akceptowalna [ ] zła', '', 'uwagi:');
    }
  });
  return out.join('\n') + '\n';
}

const get = makeApi(args.backend);
const keyName = args['key-env'];
if (keyName && !process.env[keyName]) throw new Error(`${keyName} is empty: set it in .env and run node with --env-file=.env`);
const provider = args.saved ? savedProvider(process.env.ENCRYPTION_KEY) : { baseUrl: args.api, model: 'qwen2.5:7b', apiKey: keyName && process.env[keyName] };
const models = (args.models ?? provider.model).split(',').map((m) => m.trim());

/** Cases with their facts; facts already saved in the file are used as they are, so every model sees the same data. */
async function loadCases() {
  const saved = args.cases && JSON.parse(await readFile(args.cases, 'utf8'));
  if (saved && saved.every((c) => c.facts)) return saved;
  const ctx = await loadContext(get);
  const cases = saved || (await selectCases(ctx, get));
  for (const c of cases) c.facts ??= c.type === 'day' ? dayFacts(ctx, c.date) : await rideFacts(ctx, get, c.activityId);
  return cases;
}

const cases = await loadCases();
await mkdir(args.out, { recursive: true });
const casesFile = `${args.out}/cases.json`;
if (!args.cases && !existsSync(casesFile)) await writeFile(casesFile, JSON.stringify(cases, null, 2));
const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
const dir = `${args.out}/${stamp}`;
await mkdir(dir, { recursive: true });
await writeFile(`${dir}/cases.json`, JSON.stringify(cases, null, 2));

async function evaluate({ c, model }) {
  const { facts } = c;
  const answer = await ask({ ...provider, model, messages: messages(facts) });
  const text = answer.parsed ? [answer.parsed.summary, ...answer.parsed.points].join('\n') : answer.raw;
  const row = { caseId: c.id, kind: c.kind, model, facts, ...answer, validator: validate(text, facts) };
  await writeFile(`${dir}/answers.jsonl`, JSON.stringify(row) + '\n', { flag: 'a' });
  console.log(`${c.id} ${model} ${(answer.latencyMs / 1000).toFixed(1)} s, flags: ${row.validator.flags.join(' ') || '-'}`);
  return row;
}

const jobs = cases.flatMap((c) => models.map((model) => ({ c, model })));
const parallel = provider.apiKey ? HOSTED_PARALLEL : 1; // a local GPU answers one at a time, or the latencies mean nothing
const rows = [];
for (let i = 0; i < jobs.length; i += parallel) rows.push(...(await Promise.all(jobs.slice(i, i + parallel).map(evaluate))));
await writeFile(`${dir}/grading.md`, gradingMarkdown(stamp, models, cases, rows));
for (const m of models) {
  const sum = (kind) => rows.filter((x) => x.model === m).reduce((s, x) => s + x.tokens[kind], 0);
  console.log(`${m}: ${sum('input')} input + ${sum('output')} output tokens`);
}
console.log(`done: ${dir}/grading.md`);
