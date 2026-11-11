# Audit fixes (2026-11-10 audit, 20 findings)

Branch `fix/audit` (on top of `chore/remove-legacy-backend`). One commit per finding: `fix: ... (#N)`.
TDD; end of each stage: tests green → `docker compose up -d --build` → STATUS → stop and report to the user.
Full original plan (Polish, with file:line refs): `~/.claude/plans/ultra-sparkling-crown.md` (local only).

Corrections found while planning: `ftp_history` exists but is empty (stage 6 needs dated FTP from the user);
the user's encryption key turned out to be the public repo default — rotated on 2026-11-11 (new 64-hex key, old one kept in `backups/env.before-key-rotation-2026-11-11` for older DB dumps); #18 (memory on
recalculation) postponed until a container memory limit or > 5000 rides; of the legacy tables only
`journal_entries` has data (1 row).

## Stage 1 — quick and safe
- [x] #6 `a.until(b).getDays()` → `ChronoUnit.DAYS.between` (`WeeklyBudgetService` + `Clock`, `TrainingPlanOptimizerService` ×6)
- [x] #4 `RestTemplateConfig`: connect 10 s / read 5 min (check LLM adapters)
- [x] #8 `features/workout/devices/trainerSession.ts`: reset `lastErg`/`lastResistance` on write failure
- [x] #9 `useWorkoutExecution.ts`: re-acquire wake lock when `!sentinel || sentinel.released`
- [x] #20 `docker-compose.yml`: `APP_FRONTEND_URL` for the backend (check `docker-compose.https.yml`)
- [x] 8.0 `AI_BATCH_ENABLED=false` in `.env`

## Stage 2 — import and sync
- [x] #2 RECENT sync does not lose rides: cursor = newest ride − 7 days; transient errors → RETRYABLE (also `syncFull`, `ImportJobRunner`)
- [x] #3 status does not hang during import: no `synchronized` on `getLastSyncStatus`; auto-sync tick → `ProcessingJobRetryScheduler` via `newActivitiesDue()`
- [x] #15 token refresh does not revert the profile: reload profile, save only token fields, `synchronized`

## Stage 3 — workout execution (frontend `features/workout/`)
- [x] #7 offline queue: 5xx queued (`isRetryableApiError`), 4xx dropped in flush, flush before `GET /executions/active`
- [x] #16 recording storage errors visible: fall back to memory storage, upload failure → `'failed'`, commit on `oncomplete`
- [x] #17 no orphaned BLE connection: reconnect only with an execution, disconnect after cleanup
- [ ] user: Suito hardware test (`docs/WORKOUT_EXECUTION_PWA.md` + backend restart, tab switch, BT off 10 s)

## Stage 4 — security
- [x] #10 remove AI SQL tools (`McpToolService`, `AiSqlQueryPort`, `AiSqlQueryAdapter` + tests); `/api/mcp` already removed
- [x] #11 `EncryptionUtil`: fail start on non-hex / wrong length (32/48/64) / repo default key; no default in yml; fix `.env.example`

## Stage 5 — metrics (changes stored numbers → new calculator versions + one RECALCULATION)
- [x] #5 `DailyMetricsService.recalculateAll` deletes derived rows first (`deleteByNames`), transactional
- [x] #12 NP and power curve on 1 Hz time base (share the resampling step with `HrSeriesBuilder`)
- [x] #13 time in zones vs FTP and HRmax from profile
- [x] #14 training effect: `null` instead of invented 200 W / TSS 30 / IF 0.70; use stored `normalized_power`
- [x] compare 3 rides before/after (auto-pause, HR only, sprint)

Stage 5 result (2026-11-11, RECALCULATION 49 s): auto-pause ride NP 208→189 W, IF 0.90→0.82, TSS 102→85; power zones spread over Z1–Z7 instead of ~99 % Z1; HR zones on LTHR (profile has no HRmax) and their sum = moving time; a ride without a power meter lost its invented training score.

## Stage 6 — FTP over time (#1) — skipped 2026-11-11: no dated past FTP values; limitation recorded in DECISIONS

## Stage 7 — dead code (#19)
- [x] legacy controllers/services (done on `chore/remove-legacy-backend`)
- [x] rest of 7a: `evaluate()`, `domain/coach/**`, `/api/training/adapt`, 74 unused FE hooks/utils, 6 npm packages
- [ ] 7c (user decision): backend endpoints whose last UI caller went with those hooks: `/activities/timeline`, `/activities/{}`, `/activities/{}/map`, `/activities/{}/recalculate-metrics`, `/analytics/block-health`, `/analytics/compare`, `/analytics/daily-optimal-load`, `/analytics/durability`, `/analytics/pmc`, `/analytics/power-curve`, `/analytics/progression-levels`, `/analytics/summary`, `/analytics/training-status`, `/analytics/trends`, `/analytics/weekly-brief`, `/analytics/weekly-budget`, `/analytics/weekly-optimal-load`, `/analytics/zones`, `/equipment/alerts`, `/events`, `/events/active`, `/events/active/projection`, `/events/{}`, `/fatigue-energy/load-focus`, `/fatigue-energy/state`, `/routes/generate`, `/training/programs`, `/training/programs/{}`, `/weather/forecast`, `/weight/history`, `/weight/{}` (AI ones — `/activities/{}/ai-note`, `/activities/{}/ai-note/generate`, `/activities/{}/ai-note/refresh`, `/ai/today-tips` — belong to stage 8)
- [ ] 7b (user decision): journal + challenges + migration dropping empty tables

## Stage 8 — AI rebuilt narrowly (day explanation + ride comment, local model only)
- [ ] user: make the NVIDIA GPU visible (`nvidia-smi` fails today)
- [ ] 8.1 offline evaluation of 3 models on 20 real cases (≥ 80 % good/acceptable, else drop AI)
- [ ] 8.2 build on `feat/ai-explain` (facts builder → prompt → JSON schema → number validator)
- [ ] 8.3 remove predictions, V1/V2 stacks, tool calling, RAG, custom prompts, AI tables

## Outside the plan
#18 postponed; ~24 minor findings — review after stage 5.
