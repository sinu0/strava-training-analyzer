# Current status

Auto-loaded every Claude session — keep ≤ 25 lines. History is in `git log`.

## Now

- **Close-out in progress** (from 2026-12-20): checklist, decisions to review and findings in `docs/plans/close-out.md` (on `chore/close-out`). Nothing merged into master; branches below wait for review.
- `feat/ui-redesign-v2`: all four G6 screens landed (ride detail, analysis compare, cockpit, plan); **G6 gate waits for the user** (overlay shots in `frontend/.shots/reference-screens-*-overlay.png`); critical e2e 5/5 green (Today layout fix `a57298a`); worktree removal after the gate. Phase 2 starts after the gate.
- Ready for review: `chore/close-out` (config cleanup, docs sync, tests, streak fix), `chore/close-out-frontend` (dead UI parts, 3.7 MB images, @dnd-kit; based on the redesign branch), `fix/route-planner` (easier overshoot, BRouter busy roads), `fix/pmc-chain` (**CTL/ATL/TSB were null everywhere**; needs a daily-metrics rebuild after merge), `feat/today-forecast`, `feat/ai-explain` (8.1 harness, prompt v2: directions right, Polish still weak). Also `feat/route-planner-elevation` (backend target climb). In progress before the G6 gate: `feat/redesign-batch-a`, `feat/redesign-batch-d`. Trial merge of all of them is green; order in close-out.md `## Merge plan`.
- Two integration branches carry everything since: **`feat/redesign-phase2`** (frontend: phase 2 + clean-up — components in features, one formatter, theme tokens only, thin pages, types from the schema, one Leaflet map base, route trace and elevation profile in `@/ui`, Settings on persistent jobs, weather no-data; 608 tests, 693 stories, e2e 18/18, prod e2e 5/5) and **`integration/backend-cleanup`** (master + backend fixes and splits: row rewrite (4.7 GB TOAST — `VACUUM FULL` after backup is the user's call), summary reads, sport type, 404s, weather hexagonal, SyncService split, typed statuses, time-based zones/NP/TE, legacy endpoints out; unit + integration green). Merge them together. Checklist: `docs/plans/architecture-cleanup.md` (incl. "After the merge to master"); user decisions in close-out.md.
- DB at Flyway v73; Valhalla profile `maps`, `MAP_MATCHING_ENABLED=true`; Ollama + GPU work. Blockers: disk 99 % full (no more models for 8.1); G6 gate; grading 8.1 (`ai-eval-out/2026-12-20T02-58-25/grading.md` in the `ai-eval` worktree).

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
