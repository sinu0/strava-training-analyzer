#!/usr/bin/env node
// Dead-path lint for docs: every backticked path in AGENTS.md, docs/*.md, docs/agents/*.md and the skills must exist in git.
// Usage: node scripts/check-agent-docs.mjs [--self-test]
import { execFileSync } from 'node:child_process';
import { readFileSync, readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const BE = 'backend/src/main/java/pl/strava/analizator/';
const SHORTHANDS = { 'app/': `${BE}application/`, 'web/': `${BE}infrastructure/web/` };
// Listed on purpose (git-ignored or local-only dirs), never tracked; matched as any path segment.
const IGNORED = ['node_modules', 'build', 'dist', 'test-results', 'do_usuniecia', 'graphify-out', '.opencode', 'backups', 'llm-svg-studio', 'ai-eval-out', 'certs'];
const FILE_EXT = /\.(md|mdx|ts|tsx|js|mjs|cjs|java|kts|py|sh|sql|ya?ml|json|toml|conf|html|css|txt)$/;
const CLASS_EXT = ['.java', '.ts', '.tsx', '.py'];
const BRANCH = /^(feat|fix|chore|refactor|perf|test|docs|wip|integration)\//;

/** Returns the path to check, or null when the code span is not a repo path. */
export function candidate(span) {
  const s = span.replace(/^(FE|BE) /, '').trim();
  if (!s || /\s/.test(s) || /[<>*{}()$|=:…]/.test(s) || s.includes('...')) return null;
  if (s.startsWith('/') || s.startsWith('@/') || s.startsWith('~') || BRANCH.test(s)) return null;
  if (!s.includes('/') && !FILE_EXT.test(s)) return null;
  if (!FILE_EXT.test(s) && s.split('/').filter(Boolean).every((p) => /^[A-Z][A-Za-z]*$/.test(p))) return null; // prose: Box/Stack/Grid
  if (s.split('/').some((part) => IGNORED.includes(part))) return null;
  return s;
}

/** True when the path is a tracked file/dir, a suffix of one, or a class name without extension. */
export function exists(path, files, dirs) {
  let p = path.replace(/^\.\//, '');
  for (const [short, full] of Object.entries(SHORTHANDS)) if (p.startsWith(short) && !dirs.has(p.replace(/\/$/, ''))) p = full + p.slice(short.length);
  const bare = p.replace(/\/$/, '');
  const options = p.endsWith('/') ? [bare] : [bare, ...CLASS_EXT.map((e) => bare + e)];
  return options.some((o) => files.has(o) || dirs.has(o)) ||
    [...files, ...dirs].some((f) => options.some((o) => f.endsWith('/' + o)));
}

function codeSpans(markdown) {
  return markdown.replace(/^```[\s\S]*?^```/gm, '').match(/`[^`\n]+`/g)?.map((s) => s.slice(1, -1)) ?? [];
}

function selfTest() {
  const files = new Set([`${BE}application/V2TodayService.java`, 'frontend/src/features/today/TodayPage.tsx', 'docs/agents/STATUS.md']);
  const dirs = new Set(['frontend', 'frontend/src', 'frontend/src/features', 'frontend/src/features/today', 'docs', 'docs/agents']);
  for (const skip of ['/v2/today', '@/ui', 'locales/{pl,en}.ts', 'feat/x', 'perf/x', 'Box/Stack/Grid', 'null', 'node_modules/', 'graphify-out/graph.json', 'backend/build/openapi.json', 'src/test/.../X.java', 'a | b']) assert.equal(candidate(skip), null, skip);
  assert.equal(candidate('FE features/today/'), 'features/today/');
  assert.ok(exists('app/V2TodayService', files, dirs));
  assert.ok(exists('features/today', files, dirs) && exists('features/today/', files, dirs));
  assert.ok(exists('STATUS.md', files, dirs));
  assert.ok(!exists('app/GoneService', files, dirs));
  console.log('self-test ok');
}

function main() {
  const files = new Set(execFileSync('git', ['-C', ROOT, 'ls-files'], { encoding: 'utf8' }).split('\n').filter(Boolean));
  const dirs = new Set();
  for (const f of files) for (let i = f.indexOf('/'); i > 0; i = f.indexOf('/', i + 1)) dirs.add(f.slice(0, i));
  const md = (dir) => readdirSync(join(ROOT, dir)).filter((f) => f.endsWith('.md')).map((f) => `${dir}/${f}`);
  const skills = readdirSync(join(ROOT, '.claude/skills')).map((d) => `.claude/skills/${d}/SKILL.md`).filter((f) => files.has(f));
  const docs = ['AGENTS.md', ...md('docs/agents'), ...md('docs'), ...skills];
  const dead = [];
  for (const doc of docs) {
    for (const span of new Set(codeSpans(readFileSync(join(ROOT, doc), 'utf8')))) {
      const path = candidate(span);
      if (path && !exists(path, files, dirs)) dead.push(`${doc}: ${span}`);
    }
  }
  if (dead.length) {
    console.error(`Dead paths in agent docs (${dead.length}):\n  ${dead.join('\n  ')}`);
    process.exit(1);
  }
  console.log(`agent docs ok (${docs.length} files)`);
}

if (process.argv.includes('--self-test')) selfTest(); else main();
