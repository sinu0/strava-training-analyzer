# Strava Training Analyzer

Self-hosted, single-user app for cycling training analysis (Strava → metrics, planning, workout execution on a smart trainer).
Java 21/Spring Boot 3 (hexagonal) + React 19/TypeScript/MUI + PostgreSQL/PostGIS. Dark theme, mobile-first.
**Language: code, docs and commits in English; UI text via i18n keys (Polish default + English).**

## Project knowledge — load only what you need

| File | When to read |
|---|---|
| `docs/agents/STATUS.md` | auto-loaded in Claude Code; other tools read it first (current state, `## Now` handoff) |
| `docs/agents/FEATURE_MAP.md` | before changing a feature — grep your row: `rg -n -i '<area>' docs/agents/FEATURE_MAP.md` |
| `docs/agents/ARCHITECTURE.md` | cross-cutting change, new module, flows (import, metrics, jobs, AI), large files, code graph |
| `docs/agents/WORKFLOW.md` | new feature, verification, knowledge updates, session handoff |
| `docs/agents/DECISIONS.md` | before a product/technical decision — binding rules |
| `docs/DESIGN_SYSTEM.md` | any UI change |
| `docs/FORM_MONITORING_SCIENCE.md` | form, fitness, sensors, training state, thresholds |
| `docs/plans/` | multi-session work in progress (linked from STATUS `## Now`) |
| `.claude/skills/` | step-by-step recipes (Claude Code loads them on demand; other tools read them as plain files) |
| `docs/WORKOUT_EXECUTION_PWA.md`, `docs/LAN_ACCESS.md`, `docs/BACKUP_AND_RECOVERY.md` | only for those areas |

Context-saving rules (the only copy):
- Codebase questions → `rg -n`/`rg -l "<symbol>"` first, then read only the lines found; `graphify explain/path` (below) when you need relations across many files.
- Do not read README, whole directories or files "just in case"; search with `rg -n "<symbol>" <dir>` instead of listing trees.
- Read large files in ranges (list in `ARCHITECTURE.md`); `api/generated/schema.ts` — grep only; `backend/src/main/resources/ai/prompts/` only for prompt tasks.
- Delegate broad research (> ~5 files) to a sub-agent if supported.
- Ignore: `do_usuniecia/`, `node_modules/`, `build/`, `dist/`, `test-results/`, `package-lock.json`, `graphify-out/`.

## Commands

```bash
# backend (Gradle needs JDK 21: the sdkman default 25 breaks the Kotlin DSL)
# run from the repo root in a subshell, so the working directory does not change: (cd backend && …)
export JAVA_HOME=/usr/lib/jvm/java-21-openjdk  # in the same shell command as gradle (each call is a new shell)
(cd backend && ./gradlew compileJava)  # compile
(cd backend && ./gradlew test)  # unit (no Docker); single test: test --tests '*NameTest'
(cd backend && ./gradlew integrationTest)  # PostgreSQL + OpenAPI contract (Docker) → build/openapi.json
(cd backend && ./gradlew bootRun)  # dev :8080

# frontend
(cd frontend && npx tsc --noEmit)  # typecheck
(cd frontend && npm run test -- <path>)  # vitest (all: npm run test)
(cd frontend && npm run lint)  # ESLint + design-system guard
(cd frontend && npm run api:generate)  # TS types from openapi.json
(cd frontend && npm run quality)  # lint+typecheck+test+build+budget (as CI)
(cd frontend && npm run dev)  # :5173, proxy /api → :8080
(cd frontend && npm run storybook)  # component catalogue :6006; test:stories = story tests (docs/DESIGN_SYSTEM.md)

# stack
docker compose up -d --build backend frontend  # :80 frontend, :8080 backend (db :5432 loopback; rebuild db only on purpose)
docker compose --profile ai up -d  # + Ollama
docker compose --profile ml up -d --build  # + ML sidecar (day-form model; ML_ENABLED=true)
node scripts/valhalla-regions.mjs --write .env  # OSM regions for map matching: Poland + where you rode

# code graph (graphify-out/, local, refreshed by git hooks; details in ARCHITECTURE.md)
graphify explain "X"  # node + neighbours (file:line); also affected "X", path "A" "B"

node scripts/check-agent-docs.mjs  # dead-path lint of agent docs (CI)
```

`ml/` venv setup and illustrations (`image-gen/`, GPU) → `ARCHITECTURE.md`.

## Conventions

- backend: hexagonal — `domain` free of Spring/JPA (ArchUnit), `application` depends on ports, controllers call services only
- backend: `@RequiredArgsConstructor` instead of `@Autowired`; DTOs are separate public classes (not `record`)
- backend: tests — MockMvc (`@WebMvcTest`) for controllers, WireMock for external HTTP, `@Tag("integration")` for a real database
- backend: Flyway migrations forward-only (`V<n+1>__description.sql`); new APIs under `/api/v2/...`
- frontend: new areas in `features/<name>/` (page + hook + types + tests); pages lazy-loaded via `React.lazy`
- frontend: REST through `apiClient` from `@/api/client`, data through TanStack Query hooks
- frontend: UI only from `@/ui` and `theme.ts` tokens (`getAppThemeTokens(theme)` / `useTokens()`), `sx` prop; no color literals and no `Card`/`Paper` outside `src/ui`
- frontend: UI text never hard-coded — feature text in colocated `messages.ts` (`defineMessages({ pl, en })` → `xMessages.useT()` / `.t()`), label maps via `localized({ pl, en })`, shell text in `src/i18n/locales/{pl,en}.ts` (`useI18n().t`); dates/numbers with `getLocale()`
- frontend: types in `types/` or `features/*/types.ts`, hooks in `hooks/` or `features/*/`, components in `components/` or `features/*/`
- configuration via environment variables (`.env`, `.env.example`), nothing hardcoded; `AI_ENABLED=true` enables the AI module, `ML_ENABLED=true` (+ profile `ml`) the day-form model
- commit messages: conventional commits (`feat:`, `fix:`, `chore:`, `docs:`)

## How to work

- use TDD: test → implementation → refactor; a failing test gets fixed immediately
- new feature (not a fix to previous work) → propose a new branch `feat/<name>`
- design for reuse: isolated, clean and easy to extend (port/adapter, `features/<name>`, component in `@/ui`)
- need images → consider generating them (`image-gen/`, needs a running GPU — tell the user)
- when work is finished run `docker compose up -d --build backend frontend` so the stack reloads
- **after every feature update the knowledge** per the table in `docs/agents/WORKFLOW.md` (FEATURE_MAP / DECISIONS / STATUS); never create AUDIT/PROGRESS/HANDOFF files in the root
- **session end** with unfinished work → update `STATUS.md ## Now` (branch, done, next step, blockers)
- **multi-session plan** → copy the approved plan to `docs/plans/<name>.md` with a checklist, link it in `## Now`; delete when done
- never push or merge without the user's consent
- **sub-agents**: one task = one screen or service (~40 tool calls, ~8 files); split bulk work across agents on disjoint files. Model: `haiku` for mechanical, fully specified edits; `sonnet` for well-defined implementation and bulk migrations; `opus` only when judgement is the task (design, audit, risky refactor), at most 2 at once. They already have AGENTS.md + STATUS.md — never tell them to read these; name only the extra doc sections. Brief = goal, known facts with `file:line`, out of scope, report in ≤ 15 lines. Verify the result (diff + checks) before merging.

CLAUDE.md imports this file + STATUS.md; `.github/copilot-instructions.md` and `opencode.json` point here. Edit `AGENTS.md` only; Claude-only settings live in `.claude/settings.json`.

## Task lists

Open and finished work in `docs/plans/` and `STATUS.md` is written as markdown task lists (`- [ ]` open, `- [x]` done), so progress can be read and counted by tools. Use checkboxes only for tasks.
