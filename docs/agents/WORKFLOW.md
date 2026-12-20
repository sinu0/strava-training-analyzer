# Workflow — step-by-step recipes

## Session start

- Claude Code: `AGENTS.md` + `STATUS.md` are imported and git status is injected — start from STATUS `## Now`.
- Other tools: read `docs/agents/STATUS.md`, run `git status -sb && git log --oneline -5`.
- Then grep your row in `FEATURE_MAP.md` or ask `graphify`; context rules are in `AGENTS.md` (single copy).

## Session end (handoff)

- Unfinished work → update STATUS `## Now`: branch, what is done, next step, blockers.
- Work spanning sessions → approved plan in `docs/plans/<name>.md` with a checklist, linked from `## Now`; tick items as you go, delete the file when done.

## New feature

1. Propose a branch `feat/<short-name>` (fixes to the current work stay on the same branch).
2. Clarify scope with the user if ambiguous; check `DECISIONS.md`.
3. **TDD**: failing test first → implementation → refactor.
4. Implement in recipe order (backend → contract → frontend).
5. Verify (section below), commit using `feat:/fix:/chore:/docs:`.
6. Update knowledge (section below).
7. Finish with `docker compose up -d --build`.

## Recipes (step-by-step in `.claude/skills/<name>/SKILL.md`)

- **Endpoint** (`backend-endpoint`): DTO class in `application/dto/` → service in `application/` (ports only) → controller in `infrastructure/web/` under `/api/v2/...`; after a DTO change `./gradlew integrationTest` → `npm run api:generate`.
- **Persistence** (`backend-persistence`): port in `domain/port/` → entity/jpa/mapper/adapter in `infrastructure/persistence/` → next Flyway `V<n+1>__description.sql`; `@Tag("integration")` test.
- **Metric** (`metric-calculator`): `ActivityMetricCalculator` in `domain/metrics/calculator/`, `@Bean` in `infrastructure/config/MetricsConfig`; bump the version when the algorithm changes.
- **External integration** (`external-integration`): port → adapter in `infrastructure/<area>/` → env config (`application.yml` + `.env.example`), WireMock tests.
- **Frontend area** (`frontend-feature`): `features/<name>/` page + hook + types + `messages.ts` + tests, lazy route in `App.tsx`.
- **UI** (`ui-component`): only `@/ui` + tokens; a missing component goes to `src/ui` + `index.ts` + a `<Name>.stories.tsx` next to it + test.
- **Images**: `image-gen/` or `tools/llm-svg-studio/` (needs GPU — tell the user before running).

## Verification (run what the change touches)

| Change | Command |
|---|---|
| Backend | `cd backend && ./gradlew test` (+ `integrationTest` for DB/contract) |
| Single BE test | `./gradlew test --tests '*NameTest'` |
| Frontend | `cd frontend && npx tsc --noEmit && npm run test -- <file>`; before commit `npm run lint && npm run test` |
| Full CI gate | `cd frontend && npm run quality && npm run api:check` |
| UI / design system | `npm run test:stories` (every story renders + a11y), `npm run storybook` to look |
| Build config, chunks, lazy routes | `npm run test:e2e:prod` (critical flows on `vite preview` of the production build; dev mode has no chunks) |

A failing test gets fixed right away, not later.

## Knowledge update (mandatory after a feature)

| What changed | Update |
|---|---|
| New screen / endpoint / service / moved files | row in `FEATURE_MAP.md` |
| New rule, trade-off, "don't do X because Y" | item in `DECISIONS.md` |
| Layers, flow, stack, commands | `ARCHITECTURE.md` / `AGENTS.md` |
| Finished work / open threads | `STATUS.md` (≤ 25 lines, 5 newest finished, drop the oldest — history is in git) |
| Any session with unfinished work | STATUS `## Now` |
| User-visible or installation change | `docs/USAGE.md` / `docs/INSTALLATION.md` (README only for a new area) |
| Operational procedure (LAN, backup, PWA) | the matching file in `docs/` |

All docs in English. Never create AUDIT/PROGRESS/HANDOFF files in the root. A plan for large work → `docs/plans/<name>.md`; delete it when done and move the conclusions to `DECISIONS.md`/`STATUS.md`.
