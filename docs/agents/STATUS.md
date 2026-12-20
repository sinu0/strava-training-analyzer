# Current status

Auto-loaded every Claude session — keep ≤ 25 lines. History is in `git log`.

## Now

- **Close-out in progress** (from 2026-12-20): checklist, decisions to review and findings in `docs/plans/close-out.md` (on `chore/close-out`). Nothing merged into master; branches below wait for review.
- **Stopped by the user 2026-12-20.** Everything now sits in two integration branches (both fully green): `integration/backend-cleanup` (backend: weather hexagonal, sync split, typed statuses, legacy endpoints dropped, time-based zones/NP/TE, no fabricated values, AI unknown-value guards, ML null TSS) and `feat/redesign-phase2` (frontend: phase 2 screens, feature folders, generated types, route-planner queries, unknown values shown as '—'). Merge both together (`## Merge plan`), regenerate `schema.ts`, then the "After the merge to master" list in `docs/plans/architecture-cleanup.md`.
- Waiting for the user: G6 gate (overlay shots `frontend/.shots/reference-screens-*-overlay.png`), merges/pushes, `## Decisions to review`, recalculation + VACUUM after backup.
- Next autonomous step if resumed: backend audit of transactions / jobs / N+1 (stopped before it reported).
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
