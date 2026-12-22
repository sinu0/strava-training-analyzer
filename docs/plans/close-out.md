# Plan: project close-out

Source of truth since 2026-12-20 (copied from a local plan file). Tick items as you go; delete this file at the end of phase 8.

## Context

Last commit on `master` was 2026-11-13. The UI redesign v2 stopped half way (4 screens sat uncommitted in worktrees for 5 weeks), the AI stage waited for the GPU, docs describe the state of a month ago, the repo holds ~45 merged branches and 91 MB in `do_usuniecia/`.
Goal: one consistent look on every screen, the AI decision made, no dead code, docs that match the code, a clean repo, open threads in one task list.

User decisions (2026-12-20, do not ask again): AI → evaluate first (8.1), then keep it narrow or remove it · redesign → all screens · deletion of merged local and remote branches, the stash + `archive/all-changes-temp`, `do_usuniecia/` approved, **only in phase 8** · route planner (3 fixes) and the day-form forecast on Today are in scope.

## Findings

| Area | Finding |
|---|---|
| G6 worktrees | cockpit (46 files), analysis compare (20), ride detail (36): `tsc` clean. **Plan (20 files): 23 TS errors** — only `PlanCalendarView` + models, page not switched. Base `59c3814`, master is 47 commits ahead. |
| Merge conflicts | with master: `FEATURE_MAP.md`, `api/generated/schema.ts`; between worktrees: `ui/index.ts`, `eslint.legacy-sx.json` (×3), `DataTable`, `PageHeader`, `PowerProfileThumb`, `ui.test.tsx` (×2) |
| Screens | 19 routes: 2 done (Today, History), 4 in worktrees, **13 in the old look** (11 from the plan + `ScheduledWorkoutPage`, `NotFoundPage`; plus Plan tabs `context`/`review`) |
| Frontend legacy | `eslint.legacy-sx.json`: 108 entries; `src/components/`: 178 files / 16.8k lines; dead `@/ui` parts (`WidgetHeader`, `HeroCard`, `GlassStat`, `StatRow`, `DotMatrix*`); ~8 MB unused images in `public/`; `@dnd-kit/*` unused |
| AI | ~7.6k lines + 9.4k test lines, 7 tables, 41 prompts; UI uses only status, report, batch, settings; 9 of 13 endpoints uncalled; two RAG services, two Ollama adapters. **GPU and Docker CDI now visible** (RTX 4060 8 GB) |
| Backend (non-AI) | clean: 0 TODO/FIXME, 0 disabled tests, Flyway V1–V73 without gaps. Small: dead `GARMIN_*` block in `application.yml:58-60`, `.env.example` misses 7 vars, `JWT_SECRET` unread, `POST /api/routes/generate/persist` uncalled |
| Docs | 20 mismatches (navigation in 5 places, Node 20→24, bundle budgets, STATUS, plans); `check-agent-docs` passes but checks only 6 files |

## Working rules

- Branches: `feat/ui-redesign-v2` (synced with master) for the redesign, `chore/close-out` for cleanup, `feat/ai-explain`, `feat/route-planner-elevation`, `feat/today-forecast`. **Merge and push only with the user's consent.**
- Every redesign gate ends with screenshots and the user's OK (rule from `docs/plans/ui-redesign-v2.md`).
- TDD; after each phase: tests green → `docker compose up -d --build` (services by name) → STATUS.
- Agents in worktrees **commit on their branch before finishing**; new `@/ui` parts are added by the lead before screens are handed out (avoids `ui/index.ts` and legacy-list conflicts).
- No Flyway migration during autonomous work; `V74` only after the user grades 8.1.
- Rewriting old code is allowed, and anything inconsistent or in the way of the architecture gets straightened (user, 2026-12-20: much code was written long ago by weaker models): audit first, pick targets by measurement, own branch per change, tests first and green after.

## Phase 0 — secure work, baseline

- [x] Commit WIP in each of the 4 worktrees on its branch (`wip: G6 <screen>`)
- [x] Copy this plan to `docs/plans/close-out.md`, link it in STATUS `## Now`
- [x] Commit pending master changes (`AGENTS.md`, `image-gen/generate.py`); delete empty `.zshrc`
- [x] Start the stack, fresh DB backup (`scripts/backup.sh`, then `scripts/verify-backup.sh`)
- [x] Record baseline: `npm run quality`, `./gradlew test`, `node scripts/check-agent-docs.mjs`

## Phase 1 — land G6 (4 worktree screens)

Merge order into `feat/ui-redesign-v2`; each: rebase on master → `tsc`, `lint`, `test`, `test:stories` → overlay screenshot.

- [x] Ride detail (`agent-a7affa…`): has a backend change (`MatchedRidePointDto`, `RouteMatchingService`) — after rebase `./gradlew integrationTest` → `npm run api:generate` instead of hand-merging `schema.ts` — merged without conflicts; integrationTest green, regenerated `schema.ts` identical
- [x] Analysis compare (`agent-a55c…`): hand-merge `FEATURE_MAP.md` — merged without conflicts
- [x] Player cockpit (`agent-a120…`): BLE/runner/recording unchanged — check the diff for that — diff touches no BLE/runner/recording file; all control callbacks kept
- [x] Plan (`agent-ac33…`): **finish** — `PlanPage` as adapter over `PlanCalendarView` + `calendarModel`/`libraryModel`/`scenarioModel`, library and scenario views, delete replaced `PlanCalendar`/`PlanLibrary`, fix `PlanPage.test.tsx` — `feat/g6-plan` → merged `2fbfec3`; tsc 0, 536 unit + 719 story tests green
- [ ] G6 gate: screenshots of the 4 screens next to mockups → user's OK (shots ready in `frontend/.shots/reference-screens-{activity-detail,analysis,player,plan}--*-overlay.png`)
- [ ] `npm run test:e2e:critical`; remove worktrees and `worktree-agent-*` branches — e2e 5/5 green on `feat/ui-redesign-v2` `a57298a` (Today failed on master too: layout bug, fixed); removal waits for the gate

## Phase 2 — remaining screens on the View + adapter pattern

Each screen: `*View.tsx` (props only) + `*Model.ts` with a test + story in `storybook/reference/`, its legacy-list entries removed, replaced components deleted. Four batches, each with a gate:

- [x] Batch A (list like History): segments, matched rides — `feat/redesign-batch-a` (4 commits; 544 tests, 724 story tests, budget ok; shots `reference-screens-segments--*`, `matched-rides--*`); also fixes `DataTable` widening phone pages (History was 1231 px wide at 390 px). Merges after the gate
- [x] Batch B (like ride detail, `feat/redesign-batch-b`, + elevation field): segment detail, routes (`pages/RoutePlannerPage`), `ScheduledWorkoutPage`
- [x] Batch C (hero + list / chart panel, `feat/redesign-batch-c`; weight goal delete now confirms): weather, profile, health, weight
- [x] Batch D (split list, `feat/redesign-batch-d`; `StatusRow` wraps on phones): settings, more, data, `NotFoundPage`, Plan tabs `context`/`review`
- [ ] Open v2 items: hero illustration (`TODAY_BACKDROP` in `features/today/todayModel.tsx:23`, also imported by a story), Manrope text face (`theme/theme.ts:6`, `features/routes/map/RouteDrawingMap.tsx:80,112`)
- [x] Legacy list = 0 → delete `eslint.legacy-sx.json` and its handling in `eslint.config.mjs` (`a29248e` on `feat/redesign-phase2`, after merging `feat/redesign-legacy-{1,2}`; duplicated MapFrame/MapOverlay/PageDots/ToggleGroup-multiple unified in the merge)
- [x] Retire `Surface`/`Widget`/`WidgetGrid` (+ `WidgetHeader`, `HeroCard`) — `feat/redesign-retire-widget`, merged into phase 2; `Panel` header now wraps a wide action under the title on phones

## Phase 3 — dead frontend code (`chore/close-out`, after phase 1; rest after phase 2)

- [x] Delete unimported parts: `WidgetHeader`, `HeroCard`, `GlassStat`, `StatRow`, `DotMatrix*` (+ stories, 48 baselines), `components/common/TabsNav`, `storybook/RedesignProposals.stories.tsx`, 4 empty `src/storybook/*` legacy-list entries — `chore/close-out-frontend`; `WidgetHeader` kept (used by `Widget`), no baselines existed
- [x] Delete unused images in `public/` (~8 MB: `readiness-*`, `hero-*`, `bg-*`, `weather-*`, some `empty-*`, `badge-*`) — `rg` each name, badges and weather are looked up by name at runtime — 3.7 MB; `empty-*`, `weather-ui-*`, live `badge-*` kept
- [x] Remove `@dnd-kit/*`; move `@testing-library/dom` to `devDependencies`
- [ ] After phase 2: delete new `@/ui` parts still unused; keep one implementation each of streams chart, route preview, elevation profile, tabs
- [x] Rename "V2": `ActivityDetailV2Page`, `useV2Analytics`, `HistoryPageV2.test`, `v2-critical-flows.spec.ts` (+ script `test:e2e:critical`) — `chore/close-out-frontend` (`useV2Analytics` → `useAnalyticsQueries`)
- [ ] Move what finished screens take from `@/components` into `features/*` or `@/ui`; delete emptied folders
- [ ] Record visual baselines for `Reference/Screens/*` (after the gate); ~~fix the guard message~~ done ("Surface / Widget" → `Panel`) and `aria-label` in `ui/Page.tsx:63`

## Phase 4 — AI: evaluate, then execute the decision (`feat/ai-explain`)

- [x] Check `docker compose --profile ai up -d ollama` (CDI is there now) — works, ollama sees the RTX 4060
- [ ] 8.1: 3 local models that fit in 8 GB on 20 real cases; **user grades** — threshold ≥ 80 % good/acceptable
  - prompt v2 (`794ef1f` on `feat/ai-explain`): judgements computed in code (TSB band, load vs usual, decoupling words), unreliable values dropped, Polish labels, example answers, validator flags leaked keys / non-Latin letters / TSB contradictions. qwen2.5:7b: directions now right in the 3 problem cases, 0 % leaks, 0 % contradictions, 3 % unsupported numbers, 3.4 s median; still garbled Polish words and 1 Cyrillic answer. **Grade:** `.claude/worktrees/ai-eval/ai-eval-out/2026-12-20T02-58-25/grading.md` (ignore `02-56-56`). A bigger model (needs disk) is the likely fix for the language
  - progress: harness on `feat/ai-explain` (`scripts/ai-eval/`), run with qwen2.5:7b on 20 cases → grading form `.claude/worktrees/ai-eval/ai-eval-out/2026-12-20T02-37-24/grading.md`; only 1 of 3 models (disk full). Agent's read: wrong judgement directions and poor Polish — likely below 80 %. Before 8.2: pre-computed judgement labels in facts, drop stale/low-confidence values, Polish labels + example answer, key-leak and non-Latin checks in the validator
  - **user's verdict 2026-12-21: qwen2.5:7b is too weak for these analyses** (not graded case by case)
  - 2026-12-22: no local model on the home server (no GPU) → hosted model or removal. The user does not want to depend on one vendor: the harness talks to any OpenAI-compatible API (address + key + model), 8.2 must do the same and the app must stay complete with AI off
  - prompt v3: says when nothing is planned (qwen invented a plan in 5 of 10 day texts, now 0; the rest is as weak as before)
- [x] Run the same 20 cases on Claude Haiku 5.5 and Sonnet 5.6 (2026-12-22, graded by Claude Opus 5.6): Sonnet 20/20 (14 good, 6 acceptable), about 0.01 USD a text; Haiku 17/20 (3 with a wrong or invented statement), under 0.001 USD a text
- [ ] User confirms a sample of the Sonnet answers; before 8.2: Polish grammar of the judgement labels ("czas wyższe niż zwykle") and no English class codes in the facts
- [ ] If the threshold is met — 8.2: day explanation + ride comment (facts → prompt → JSON schema → number validator)
- [ ] 8.3 (always): remove predictions, both RAG services, the duplicate `OllamaAdapter`, `McpToolService`, `ToolCallingLoop`, `CustomPromptService`, unused prompts, `BlockHealthService` (AI-only), `useAi.ts`; one migration `V74` dropping unused `ai_*` tables (after a backup); `AI_KNOWLEDGE_*` from yml
- [ ] If the threshold is not met: remove the whole module incl. the AI tab, compose profile `ai`, env vars and README mentions

## Phase 5 — small backend and config cleanup (`chore/close-out`)

- [x] Delete the dead `GARMIN_*` block from `application.yml:58-60`
- [x] `.env.example`: add `ROUTING_ENGINES`, `ROUTING_VALHALLA_URL`, `ROUTING_VALHALLA_TIMEOUT`, `MAP_MATCHING_TIMEOUT`, `APP_TIMEZONE`, `STRAVA_AUTO_SYNC_INTERVAL_MS`, `VALHALLA_FORCE_REBUILD`
- [x] `JWT_SECRET`, `STRAVA_WEBHOOK_TOKEN`: confirm with `rg` nothing reads them, remove from yml, `.env.example`, docs — JWT removed; the webhook token is read and editable in Settings but no webhook endpoint uses it: kept, docs say so (see Found during work)
- [x] Delete `POST /api/routes/generate/persist` + `npm run api:generate`
- [x] Add small tests: `SeasonWrappedService`, `StreakService`, `EquipmentService` — 13 tests (`9ab246a`)
- [x] Compose: if `docker compose up -d --build` still needs the GPU, move the GPU reservation to `docker-compose.gpu.yml` — no change: ollama is in profile `ai` and CDI works now

Deliberately skipped: moving 20 controllers under `/api/v2`, splitting `AnalyticsService` (1208 lines) and `TrainingPlanService` (1043), merging `ActivityService` with `V2ActivityService` — no user benefit.

## Phase 6 — features

- [ ] Route planner (`feat/route-planner-elevation`, after the routes screen moves in batch B): target elevation in the loop generator (`RouteGenerationRequestDto`, `RouteGeneratorService` — term in `templateScore`/`scoreGeneratedPreview`, field in `pages/route-planner/`, `hooks/useRoutePlanner.ts`)
  - backend done: `feat/route-planner-elevation` `601e2fb` (based on `fix/route-planner`), `targetElevationM` in `POST /api/routes/generate`, unit + integration tests green; not tried on real routes yet. UI waits for batch B
- [x] Route planner: `easier` style overshoots km — regression test in `RouteGeneratorServiceTest`, then fix scoring — `fix/route-planner` `f2d64c2`
- [x] Route planner: BRouter has no busy-road penalty — reuse the alternates scoring (`RoutingChainAdapter`/`RoutePlannerService`); if not cheap, propose removing the BRouter engine — `fix/route-planner` `9829b74`
- [x] Day-form forecast on Today (`feat/today-forecast`): no new endpoint — `ForecastService` via `V2FitnessController` and `features/fitness/useFitness.ts`; mapping in `buildTodayModel` (`features/today/todayModel.tsx`) with a test; render in `TodayView` from existing `@/ui` parts — `feat/today-forecast` (list row, test, FEATURE_MAP)

## Phase 7 — docs match the code

- [x] Navigation (Routes is in the main menu): `DECISIONS.md:7`, `FEATURE_MAP.md:7,27`, `USAGE.md:24`, `README.md:12`; menu labels in `USAGE.md:11`, `README.md:25`
- [x] `INSTALLATION.md`: Node 24+, vars after phase 5, `docker-compose.gpu.yml` paragraph; `DEVELOPMENT.md:13,26,29`: what CI really runs, full script list
- [x] `DECISIONS.md:51`: real bundle budgets (entry 115 / Today 30 / Routes 25 kB); duplicated dark-theme rule
- [x] `ARCHITECTURE.md:14,66,76`: large-file list, `image-gen/` is in git; `FEATURE_MAP.md:31`: `sensors` tab; `DESIGN_SYSTEM.md:3,25,29,35`
- [x] `STATUS.md:21`, `FORM_MONITORING_SCIENCE.md:26,60`: Garmin import does not exist — say so
- [x] `AGENTS.md`: `JAVA_HOME` for JDK 21 once in Commands (remove from STATUS and skills); `backend-persistence/SKILL.md:14`: example without a version number
- [ ] Delete plans: ~~`ui-redesign.md` (now)~~ done, `ui-redesign-v2.md` (after phase 2), `audit-fixes.md` (after phase 4); lessons into `DECISIONS.md`
- [ ] Rewrite `STATUS.md` (≤ 25 lines): `## Now` + `## Open` as `- [ ]`: Suito test (user), meter-failure confirmation (user), day form 1b, prediction model validation, backend i18n (enums instead of Polish text — `HealthPage.tsx:44`, `WeightOverview.tsx:18`), #18 memory during recalculation
- [ ] README: new collage from `Reference/Screens/*` stories, then delete `Showcase.stories.tsx`

## Phase 8 — repo cleanup (last; approved; done together with the user, not autonomously)

- [ ] `git branch -d` for ~44 merged branches (`-d` refuses unmerged ones)
- [ ] `git push origin --delete` for 6 remote branches: `chore/agent-docs`, `feat/application-coherence`, `feat/cycling-editorial-v4`, `feat/design-system-reference`, `feat/ui-redesign-v2`, `feature/centrum-danych-v2`
- [x] `git stash drop` + `git branch -D archive/all-changes-temp` (dump from 2026-05-01) — done 2026-12-21
- [ ] `rm -rf do_usuniecia/` (91 MB) and `artifacts/` (2 old PNGs outside git)
- [x] `tools/` is gitignored but `tools/setup-lan-https.sh` is tracked and documented — narrow the rule to `tools/llm-svg-studio/`
- [ ] `graphify update .`; delete `docs/plans/close-out.md`, final STATUS entry

## Verification

- After each phase: `cd frontend && npm run quality && npm run api:check && npm run test:stories`; `cd backend && JAVA_HOME=/usr/lib/jvm/java-21-openjdk ./gradlew test integrationTest`; `node scripts/check-agent-docs.mjs`.
- Redesign: overlay story matches the mockup, real page at `http://localhost/<route>` on live data, `npm run test:e2e:critical` **and `npm run test:e2e:prod`** green (the production build — dev mode has no chunks), legacy list shrinks to zero.
- AI: after `V74` the backend starts on a copy of the DB from backup; with `AI_ENABLED=false` the app works unchanged.
- Features: planner — regression test + a loop with target elevation on Valhalla (profile `maps`) by hand; forecast — `buildTodayModel` test + Today screen.
- End: `docker compose up -d --build`, `git branch -a` shows only `master`, `git status` clean, `git worktree list` one entry, GitHub CI green after push (with consent).

## Needs the user

Redesign gates (5 approvals), grading the 20 AI cases, Suito hardware test, confirming meter-failure proposals, consent for every merge and push.

## Merge plan (proposed, needs the user's consent)

**Current shape (2026-12-20, afternoon):** two integration branches hold everything (since then also `fix/pmc-chain` + `feat/ai-explain` → backend integration, `feat/today-forecast` → phase 2, `chore/deps-patch` → both; only `chore/close-out` (docs) stays separate) — `integration/backend-cleanup` (master + all backend branches) and `feat/redesign-phase2` (redesign + phase 2 + all frontend branches). Trial `git merge-tree integration/backend-cleanup feat/redesign-phase2`: code merges cleanly; conflicts only in `DECISIONS.md`, `FEATURE_MAP.md`, `STATUS.md`, `close-out.md` (take `chore/close-out`'s versions, then re-add rows from both). After merging: `./gradlew integrationTest` → `npm run api:generate` (schema.ts auto-merges but must be regenerated) → `npm run quality && npm run test:stories && npm run test:e2e:prod`. Backend weather change needs the phase 2 frontend (nullable weather) — merge both or neither.

Trial integration on 2026-12-20 (throwaway branch, deleted): all green — tsc, lint, 531 frontend tests, 674 story tests, bundle budget, OpenAPI contract, docs lint (21 files), backend unit + integration tests. Order:
1. `feat/ui-redesign-v2` → master, after the G6 gate (contains master + 4 G6 screens + chunk/Today fixes)
2. `chore/close-out` (config, docs, tests, streak fix, docs lint, v2 mockups)
3. ~~`chore/close-out-frontend`~~ — merged into `feat/redesign-phase2` (`d09af20`, conflicts resolved; GlassStat/StatRow/DotMatrix gone)
4. `fix/route-planner`, `fix/pmc-chain` (then rebuild daily metrics), `feat/today-forecast`
5. `feat/ai-explain` only after the 8.1 decision
6. `chore/deps-patch` (from master): npm audit fix (prod advisories 3 → 0) + Spring Boot 3.5.16 / springdoc 2.8.17; regenerates `schema.ts` — after merging it, rerun `integrationTest` + `npm run api:generate` on the merged tree (the elevation branch also touches `schema.ts`)
7. `fix/generated-id-save` (from master): planned routes and the day's first health entry were never saved — **user-facing, merge early**
8. Phase 2: **`feat/redesign-phase2`** = redesign branch + batches A, D, C, B (conflicts in legacy list / FEATURE_MAP / ui test resolved); 589 tests, 728 story tests, e2e 5/5, budget 205 kB — merge after the G6 gate instead of the four batch branches
9. `perf/streak-start-dates` (from `chore/close-out`): `/api/streak/stats` loaded every activity entity (2.4 s); a start-times projection takes 2 ms. Unit + integration green.
10. `fix/strava-rate-limit-guard` (from master): after a 429 the client sends nothing until the known reset (was ~40 wasted 429s per morning from page loads). Unit tests green.
11. ~~`feat/redesign-legacy-1`, `feat/redesign-legacy-2`~~ — merged into `feat/redesign-phase2` (601 tests, 759 stories, e2e 18/18, `test:e2e:prod` 5/5, initial JS 204.6 kB); merge phase 2 only.
12. `fix/today-reason-labels` (from master): Today's recommendation reasons showed raw codes (AVAILABLE, CONSISTENCY, INDOOR) — now Polish words. Unit tests green.
13. `fix/streams-dirty-check` (from master): reads no longer rewrite activity rows + TOAST — **merge early**, then (user) backup + `VACUUM FULL activities` to free ~4.7 GB
14. `perf/streak-start-dates` now also carries the summary read model (season wrapped 1.2 s, calendar, analytics, daily metrics, weight, gamification)
15. Architecture clean-up branches (`docs/plans/architecture-cleanup.md`): `fix/query-invalidation` (from phase 2, ready), `fix/sport-type` (from master, ready; records need a rebuild — see the clean-up plan), `fix/not-found-404` (from master, ready: one `NotFoundException`, 12 throw sites 400→404, route-not-found 500→404)

Found in the live backend log (2026-12-20): the nightly route suggestions failed every run; root cause — services set ids on entities with generated UUIDs, so planned routes (0 in the DB) and the first health entry of a day never saved. Fixed on `fix/generated-id-save` `d90d3a7` with a PostgreSQL integration test; rule in DECISIONS.

Independent review (Opus agent, 2026-12-20) of the fix branches, all findings fixed with tests:
- `fix/pmc-chain` `400ddae`: the restart kept only the last chain segment, so CTL/ATL/TSB + monotony before the latest unknown day were lost, and an unknown ride today erased everything — now every segment is saved
- `feat/today-forecast` `1f5a088`: a forecast from an old model run is hidden instead of shown as current
- `fix/route-planner` `09b8023`: one failing BRouter alternative no longer aborts the call; busy metres null without rows
- `feat/route-planner-elevation` is based on `fix/route-planner` before `09b8023`: merge `fix/route-planner` first

Dry run (2026-12-20, throw-away branch `integration/dry-run` from phase 2): `fix/route-planner`, `fix/pmc-chain`, `feat/today-forecast`, `chore/deps-patch`, `fix/generated-id-save`, `fix/strava-rate-limit-guard`, `fix/today-reason-labels` merge cleanly together; backend unit + integration green, `npm run quality` green (605 tests), `api:check` OK. `chore/close-out` and `perf/streak-start-dates` conflict only in agent docs (`DECISIONS`, `FEATURE_MAP`, `STATUS`).

Backend dry run 2 (2026-12-20, throw-away `integration/backend-cleanup` from master): `fix/streams-dirty-check`, `fix/sport-type`, `chore/backend-dead-code` (incl. `fix/not-found-404`), `refactor/shared-domain`, `fix/strava-rate-limit-guard`, `fix/generated-id-save`, `fix/today-reason-labels` merge cleanly; + `perf/streak-start-dates`: one conflict in `AnalyticsService` (take the deletion of `getSummary`), and `EquipmentServiceTest` (from `chore/close-out`) loses its `getById`/`update` cases. Then 1053+ backend tests, unit + integration, green.

## User decisions (2026-12-20, end of the autonomous session)

- Merge: user reviews G6 in the browser first, then both integration branches merge locally into master together (no push without consent).
- After the merge, the agent takes a fresh backup, runs "Przelicz wszystko" + `VACUUM FULL activities` + the personal-records rebuild, then checks the results read-only.
- Backend: package by feature, one feature at a time (start with weather), after the merge.
- PMC chart: the Plan's area chart (`ui/PmcChart`) everywhere; Analysis switches to it.
- Personal records: idempotent rebuild job (rides only), run after the merge.
- FTP over time: "do it the right way" → follow DECISIONS: the FTP series and TSS use only the profile FTP and its history; the power-curve estimate is shown separately as a suggestion and never feeds TSS or the series.
- Duration: 3 styles (clock `1:05:30`, text `1 h 05 min`, compact `1h05`).
- UI looks changed by clean-up: all kept (none picked for revert).

## Decisions to review

- **Backend package layout** (proposal, user decides; only after both integration branches are in master): keep the hexagonal rules (pure domain, ports, ArchUnit) but package by feature instead of by layer — `<feature>/{domain,application,adapters}` with a shared core (`metrics`, `geo`, activity model) and an ArchUnit rule against reaching into another feature's internals. Not full vertical slice: the shared training maths (PMC, TE, zones, NP) must stay in one place. Frontend is already feature-sliced. Move one feature at a time (weather is nearly there).

- **UI looks changed by clean-up** (easy to revert per commit on phase 2): Season Wrapped slides now use the shared `StorySlide` (gradient + icon, like the weekly story); weather map uses the standard OSM tiles/attribution; segment map refits on resize; Settings: three recalculation buttons → one "Przelicz wszystko" job. **PMC chart**: Analysis (lines + legend stats) and Plan (`ui/PmcChart`, areas) draw CTL/ATL/TSB differently — pick one.

- **Recalculate after the backend merge** (user): zone time, lap NP, anaerobic TE and peak efforts now count seconds, not samples (smart recording 2–3 s gave too-low values, e.g. anaerobic TE 2.3 vs 2.8). Stored values change only after Settings → "Przelicz wszystko" (now one persistent job: metrics + training effect + CTL/ATL/TSB). The job needs an athlete profile (the old training-effect endpoint did not).

(plain list, newest last: what and where, alternatives, why, how to revert)

- **G6 merged with `--no-ff` merges, not rebases** (`feat/ui-redesign-v2`). The plan said rebase each worktree on master; merging kept the agents' WIP commits intact and resolved the same conflicts once. Revert one screen with `git revert -m 1 <merge>`.
- **`PowerProfileThumb` has two axes** (`feat/g6-plan` `deb7752`): `ticks` stays the cockpit's left level axis, the Plan's time axis became `timeTicks`. Alternative: one `ticks` union type — rejected as two meanings behind one prop name.
- **Plan screen on its own branch `feat/g6-plan`** until it is green; it merges into `feat/ui-redesign-v2` after review, so the three finished screens are not blocked by it.
- **Plan library "Uruchom na trenażerze" creates a plan entry for today** (`feat/g6-plan` `3004933`), then opens the workout. New behaviour (the mockup and messages had the button); the player only runs scheduled workouts. Alternative: hide the button. Revert: remove the action in `PlanPage`.
- **Plan: mockup elements left out** because nothing supports them: calendar Month/Week/List toggle, week-panel arrow, favourite stars, "Strefy i cele" accordion, dropdown on the start button. On phones a library tap no longer opens the details dialog; the detail panel stacks under the list and the dialog is behind "…".
- **Plan: new from the mockup** — library filters by duration/TSS/IF + sorting, scenario "Start docelowy" (defaults to the training-context deadline), "Oznacz jako wykonaną" on the calendar day card.
- **PMC restarts after an unknown day with an 84-day warm-up** (`fix/pmc-chain` `0d74030`): honest `null` only where the unknown seed still matters. Alternatives: skip only the unknown day (biased), keep the old rule (no CTL at all), 126-day warm-up (≤ 5 % bias; same result today because the last gap is 2023). One old test now allows CTL≈0 published long after an unknown day with no later rides. Revert the commit.
- **Streak counts as current only if the last ride was today or yesterday** (`fix/streak-calendar`, merged into `chore/close-out`); the calendar's first week starts on the Monday before 1 January. Revert the merge.
- **Checklist ticks live on `chore/close-out`**, not master: master only got the step 0.3 commits and the plan itself.
- **`STRAVA_WEBHOOK_TOKEN` kept** (`chore/close-out` `1ac3745`): the plan assumed nothing reads it, but `StravaConfigProvider` and Settings do; removing it means a backend + Settings UI change for a feature that may come back (Strava push). Docs now mark it optional. Revert: nothing to revert; removal is a backlog item.
- **`easier` route style pays for overshoot** (`fix/route-planner` `f2d64c2`): 3× template overshoot, 1.5× preview overshoot. Alternative: drop templates longer than the target — rejected, it can leave no candidate. Revert the commit to restore the old ranking.
- **BRouter fetches alternatives for QUIETER** (`fix/route-planner` `9829b74`): with QUIETER being the default, every BRouter fallback call now asks brouter.de for 2 routes instead of 1 (opt-in engine only). Without it the busy-road score had nothing to choose from.
- **Lazy `charts` chunk** (`feat/ui-redesign-v2` `94a9b2b`, `frontend/vite.config.ts`): recharts + the `@/ui` chart parts (StreamChart, CompareChart, PmcChart) in one chunk with `includeDependenciesRecursively: false`. Alternative: move the chart parts out of `@/ui` — more churn. Revert: drop the group (budget then fails, ui chunk 139 kB).
- **Today hero: four columns only from xl (1536 px)** (`a57298a`): below that the check-in goes under the hero row. Alternative: narrower check-in column (488 → ~360 px) — the 4 rating rows would wrap. Revert: the two `gridTemplateColumns`/`gridColumn` values in `TodayView.tsx:52,77`.
- **v2 mockups tracked in git** (`chore/close-out` `c1aa35a`, 300 KB, `.gitignore` exception): reference stories use them. Revert: delete the exception + files.
- **Elevation target overrides the style's climb pull** (`feat/route-planner-elevation` `601e2fb`): with a target, `harder`/`easier` no longer push climb up/down (routing prefs and the easier overshoot penalty stay). Weights: 1 m climb off ≈ 50 m distance off (template), 15 m (routed attempt). Alternative: add the target on top of the style — the two would fight. Revert: drop the commit.
- **Phase 2 started before the G6 gate** (2026-12-20, `feat/redesign-batch-a` segments + matched rides, `feat/redesign-batch-d` settings/more/data/404/Plan context+review; both from `feat/ui-redesign-v2`): waiting on the gate left the work idle. Nothing merges before the user's G6 OK. If the gate changes the pattern, the branches get adjusted or deleted (`git branch -D`).
- **Dependency patch, not a full update** (`chore/deps-patch` `212cf6b`): `npm update` (React 19.3, MUI 9.6, axios 1.22…) pushed initial JS from 206 to 218 kB (> 210), so only `npm audit fix` (lockfile) went in. Spring Boot 3.5 instead of 4.0: same major, no code changes. Revert: drop the commits.

## Found during work

- [x] Make `scripts/*.sh` executable in git (`git update-index --chmod=+x`); docs call `scripts/backup.sh` directly and it fails with permission denied
- [x] Fix CTL/ATL/TSB being null everywhere: one ride without TSS (35 such days, last 2023-06-21) stopped the PMC chain for good — `fix/pmc-chain` `0d74030`, rule in DECISIONS
- [ ] Rebuild daily metrics after merging `fix/pmc-chain` (RECALCULATION job or `recalculateAll`) and check `/api/v2/analytics/load` and Today's load section
  - checked read-only on live `daily_tss` from 2023-06-22: CTL 42 (2023-09-14), 37.5 (2026-09-06, last ride), 3.1 today — sane. Not run against the DB: a backend on a restored copy would also start Strava sync with the real tokens
- [x] Check why the last ride in the DB is from 2026-09-06 — sync works (`Auto-sync: no new activities found`); no rides since
- [x] Fix Today on 1200–1535 px: the check-in card covered the recommendation (four-column hero left it ~0 px wide) — `a57298a` on `feat/ui-redesign-v2`
- [ ] Free disk space (user): `/` is 99 % full (7.2 GB free of 556 GB, 2026-12-20); blocks pulling 2 more models for 8.1. `docker system df`: 5.1 GB reclaimable images, 3.9 GB build cache; `do_usuniecia/` 91 MB (phase 8) — 2026-12-20 noon: 5.1 GB free. Safe to reclaim without touching data: `docker builder prune` (~1.5 GB build cache, shared with other projects), `docker image prune` (11 dangling images), Playwright browsers (2.1 GB, below)
- [x] Fix `StreakService` calendar skipping 1–5 Jan when 1 Jan is not a Monday (`StreakService.java:45-46`; test: `getActivityCalendar(2025)` should start on 2024-12-30 or 2025-01-01)
- [x] Fix `StreakService.currentStreak` ignoring today: a streak that ended a year ago is still "current" (`StreakService.java:74-82`)
- [x] ~~Rename `tssByDay`~~ (done in the streak fix); fix the TSS comment in `SeasonWrappedService.java:49-55`
- [ ] Decide on `STRAVA_WEBHOOK_TOKEN`: build the Strava webhook endpoint or remove the token from config, Settings and `AdminController`
- [ ] Prune old Playwright browsers in `~/.cache/ms-playwright` (2.1 GB, three Chromium versions; the repo needs 1243 for `shot.mjs`)
- [x] Fix the chunk budget on `feat/ui-redesign-v2`: G6 chart parts pulled recharts into the shared `ui` chunk (139 kB > 110) — `94a9b2b`, lazy `charts` chunk; now 109 kB, close to the limit
- [ ] Watch the initial-JS budget: 206.85 / 210 kB gzip at baseline (2026-12-20), almost no headroom for the redesign
- [x] Segments: the backfill row shows raw `capability: AVAILABLE` — removed (`3e146c0` on batch A)
- [ ] Generate local visual baselines (`npm run test:visual -- --update-snapshots`) once phase 2 and the legacy clean-up land — baselines are git-ignored and none exist on this machine yet
- [ ] Route elevation target: with a target set, the harder/easier/longer alternatives chase the same climb and may collapse into fewer distinct suggestions — check on real routes when the UI lands
- [ ] Dev-only npm advisories (7 moderate): vitest 5.0.0 is pinned by Storybook 10 peer ranges, glob via react-docgen — retry with Storybook 11
- [ ] Minor npm updates (React 19.3, MUI 9.6, TanStack Query, axios) cost ~11 kB of initial JS — find what grew before taking them
- [ ] Spring Boot 4 / Storybook 11 / ESLint 10 / TypeScript 7: major upgrades, each its own branch

- [x] **Fix the blank production page** (found 2026-12-20 by crawling `http://localhost`): since the charts-chunk commit `94a9b2b` the built app showed nothing (`D is not a function` in `charts-*.js`) — `ui` ↔ `charts` chunk cycle; fixed `6ca5c1f` on `feat/ui-redesign-v2` (stack rebuilt, all screens checked), budget script now fails on any chunk cycle, new `npm run test:e2e:prod` (5/5 fail on the broken config, pass on the fix)
- [x] ~~Replace the other full-table `activityRepository.findAll()` loads~~ — measured: not needed. They run only in batch work (records recompute, achievements evaluate, data-quality assess, recalculate-all, admin training effects); the GET endpoints answer in ~3 ms
- [x] Weight: deleting the goal had no confirmation — now asks (`ab9556d` on batch C); chart axis in the locale number format, unit in the panel title
- [x] Weather gauge shows the condition score as "74%" — it is a 0–100 score, not a percentage
- [x] Route planner map: the "Profil rowerowy · OpenStreetMap" badge covered the zoom "+" button — moved top-right (legacy-1)
- [x] Route planner alternatives overlay, Settings tab contents — cleared by the legacy branches; `FormModelCard` Widget → in the retire-widget task
- [x] UI bug hunt on the production build (real data, 390/1440 px, PL and EN crawl) — fixed on `feat/redesign-phase2`: stream chart ticks wrapped ('1440 / W') + grey focus ring after a drag; calendar day dialog titled '2026-12-23'; English UI showed Polish record/achievement names (now mapped by type/id); 'by 1 pts'; Polish UI showed 'Power'; `FilterSelect` leaked `notched` to the DOM; a11y e2e waited for the old Plan heading
- [ ] Backend rule texts are Polish-only (weather warnings, Today reasons, record labels): the frontend maps what has stable keys; the rest needs the `Accept-Language` backend (STATUS Open)
- [x] Endpoint timing sweep (54 GET paths, live): slow ones were `/api/season-wrapped` 1.2 s and `/api/streak/stats` 1.0 s — both loaded full activities (streams jsonb ~285 kB/ride). Fixed on `perf/streak-start-dates` via `ActivityReadRepository.findCoresBetween` (summary projection)
- [x] Move the other summary-only callers of `findByStartedAtBetween`/`findAll` to the summary read model (`perf/streak-start-dates`: analytics, daily metrics, weight, gamification)
- [ ] `fix/streams-dirty-check` ready: reads no longer rewrite activity rows. Live table holds 4.7 GB TOAST for 44 MB of data — reclaim with `VACUUM FULL activities` after a backup (**user**, takes a lock for ~seconds)
- [ ] Architecture clean-up: audit results and branch checklist in `docs/plans/architecture-cleanup.md`

Baseline 2026-12-20 on master `e7f1d6d`: `check-agent-docs` ok, `./gradlew test` green, `npm run quality` green; backup `backups/strava-20261220T021821Z-1260323.tar` verified (1143 activities, 73 migrations).
