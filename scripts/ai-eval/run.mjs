#!/usr/bin/env node
// Offline evaluation of local LLMs for the day explanation and the ride comment (stage 8.1).
// Usage: node scripts/ai-eval/run.mjs --models qwen2.5:7b[,llama3.1:8b] [--cases ai-eval-out/cases.json]
//        [--backend http://localhost:8080] [--ollama http://127.0.0.1:11435] [--out ai-eval-out]
// Outputs hold private training data: they go to ai-eval-out/ (git-ignored), never commit them.
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { parseArgs } from 'node:util';
import { dayFacts, loadContext, makeApi, rideFacts, selectCases } from './facts.mjs';
import { messages, SCHEMA } from './prompt.mjs';
import { validate } from './validator.mjs';

const { values: args } = parseArgs({
  options: {
    models: { type: 'string', default: 'qwen2.5:7b' },
    cases: { type: 'string' },
    backend: { type: 'string', default: 'http://localhost:8080' },
    ollama: { type: 'string', default: 'http://127.0.0.1:11435' },
    out: { type: 'string', default: 'ai-eval-out' },
  },
});

async function ask(model, facts) {
  const started = performance.now();
  const res = await fetch(`${args.ollama}/api/chat`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ model, messages: messages(facts), stream: false, format: SCHEMA, options: { temperature: 0.2, seed: 42 } }),
    signal: AbortSignal.timeout(600_000),
  });
  const latencyMs = Math.round(performance.now() - started);
  if (!res.ok) return { raw: `HTTP ${res.status}: ${await res.text()}`, parsed: null, latencyMs };
  const raw = (await res.json()).message?.content ?? '';
  try {
    const parsed = JSON.parse(raw);
    const valid = typeof parsed.summary === 'string' && Array.isArray(parsed.points) && parsed.points.every((p) => typeof p === 'string');
    return { raw, parsed: valid ? parsed : null, latencyMs };
  } catch {
    return { raw, parsed: null, latencyMs };
  }
}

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
  const out = [`# AI eval ${stamp}`, '', 'Prompt v2 (Polish labels, pre-computed judgements, example answers)', '', 'Grade each answer: tick one box in its `ocena:` line (good / acceptable / bad). Threshold to keep the feature: >= 80 % good or acceptable.', ''];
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
const installed = new Set(((await (await fetch(`${args.ollama}/api/tags`)).json()).models ?? []).map((m) => m.name));
const models = args.models.split(',').map((m) => m.trim()).filter((m) => {
  const ok = installed.has(m) || installed.has(`${m}:latest`);
  if (!ok) console.warn(`skip ${m}: not installed in Ollama at ${args.ollama} (this harness never pulls models)`);
  return ok;
});
if (!models.length) throw new Error('no installed model to run');

const ctx = await loadContext(get);
const cases = args.cases ? JSON.parse(await readFile(args.cases, 'utf8')) : await selectCases(ctx, get);
await mkdir(args.out, { recursive: true });
const casesFile = `${args.out}/cases.json`;
if (!args.cases && !existsSync(casesFile)) await writeFile(casesFile, JSON.stringify(cases, null, 2));
const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
const dir = `${args.out}/${stamp}`;
await mkdir(dir, { recursive: true });
await writeFile(`${dir}/cases.json`, JSON.stringify(cases, null, 2));

const rows = [];
for (const c of cases) {
  const facts = c.type === 'day' ? dayFacts(ctx, c.date) : await rideFacts(ctx, get, c.activityId);
  for (const model of models) {
    const answer = await ask(model, facts);
    const text = answer.parsed ? [answer.parsed.summary, ...answer.parsed.points].join('\n') : answer.raw;
    const row = { caseId: c.id, kind: c.kind, model, facts, ...answer, validator: validate(text, facts) };
    rows.push(row);
    await writeFile(`${dir}/answers.jsonl`, JSON.stringify(row) + '\n', { flag: 'a' });
    console.log(`${c.id} ${model} ${(answer.latencyMs / 1000).toFixed(1)} s, flags: ${row.validator.flags.join(' ') || '-'}`);
  }
}
await writeFile(`${dir}/grading.md`, gradingMarkdown(stamp, models, cases, rows));
console.log(`done: ${dir}/grading.md`);
