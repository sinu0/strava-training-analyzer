# Current status

Auto-loaded every Claude session — keep ≤ 25 lines. History is in `git log`.

## Now

- **Close-out in progress** (from 2026-12-20): checklist, decisions to review and findings in `docs/plans/close-out.md` (on `chore/close-out`). Nothing merged into master; branches below wait for review.
- `feat/ui-redesign-v2`: all four G6 screens landed (ride detail, analysis compare, cockpit, plan); **G6 gate waits for the user** (overlay shots in `frontend/.shots/reference-screens-*-overlay.png`); critical e2e 5/5 green (Today layout fix `a57298a`); worktree removal after the gate. Phase 2 starts after the gate.
- Ready for review: `chore/close-out` (config cleanup, docs sync, tests, streak fix), `chore/close-out-frontend` (dead UI parts, 3.7 MB images, @dnd-kit; based on the redesign branch), `fix/route-planner` (easier overshoot, BRouter busy roads), `fix/pmc-chain` (**CTL/ATL/TSB were null everywhere**; needs a daily-metrics rebuild after merge), `feat/today-forecast`, `feat/ai-explain` (8.1 harness, prompt v2: directions right, Polish still weak). Also `feat/route-planner-elevation` (backend target climb). In progress before the G6 gate: `feat/redesign-batch-a`, `feat/redesign-batch-d`. Trial merge of all of them is green; order in close-out.md `## Merge plan`.
- Phase 2 integrated on `feat/redesign-phase2` (batches A–D + fixes; 589 tests, 728 stories, e2e full + `test:e2e:prod` green); legacy-sx clean-up running on `feat/redesign-legacy-{1,2}`. Also ready: `fix/generated-id-save` (route suggestions / first health entry never saved), `fix/strava-rate-limit-guard`, `perf/streak-start-dates`, `chore/deps-patch`. **Fixed live:** blank production page (chunk cycle) on the redesign branch, stack rebuilt.
- Blockers: disk 99 % full (no more models for 8.1); G6 gate; grading 8.1 (`ai-eval-out/2026-12-20T02-58-25/grading.md` in the `ai-eval` worktree).
- DB is at Flyway v73. Valhalla: compose profile `maps`, Poland, SRTM elevation; `MAP_MATCHING_ENABLED=true` in `.env`. Ollama + GPU work (CDI visible).

## Recently finished (newest first)

- 2026-11-13 — planner prefers own roads (heatmap) and OSM cycle routes, multi-waypoint routes chosen leg by leg among Valhalla alternates, cycle-route + cycle-path overlay (Waymarked Trails, CyclOSM lite; default on). On 40 own rides: 84 % overlap / 91 % own roads / 47 % cycle routes, +1 % km.
- 2026-11-12 — route planner on local Valhalla: engine chain `ROUTING_ENGINES` (BRouter opt-in, OSRM removed), SRTM elevation + `/api/v2/elevation` (open-elevation removed), busy-road / unpaved scoring of alternates, loop generator penalises out-and-back; on 40 own rides 83 % overlap, main roads 19.5 → 7 km.

## Open

- Monitoring v2 data waits: meter-failure proposals (2023-08-27…09-16, 2025-04-23…06-01) to confirm; Strava metadata job resuming (API limit); block associations need ≥ 6 blocks; RPE states need ~30 ratings.
- Day form next: 1b more comparison points from streams, Garmin HRV/sleep (no Garmin import exists yet), post-ride rating; blocks use HR-model power, not day form.
- Trainer hardware test (Elite Suito + Garmin HRM), checklist in `docs/WORKOUT_EXECUTION_PWA.md`.
- Prediction model validation: needs versioned expert labels + backtest methodology.
- AI providers other than Ollama untested live (no keys).
- i18n: rule-based backend text still Polish only — needs an `Accept-Language`-aware backend.
