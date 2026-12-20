# Current status

Auto-loaded every Claude session — keep ≤ 25 lines. History is in `git log`.

## Now

- **Close-out in progress** (from 2026-12-20): plan and checklist `docs/plans/close-out.md` (phases 0–8, decisions to review, findings). G6 worktree work is committed (`wip: G6 …` on `worktree-agent-*`).
- UI redesign **v2** (`feat/ui-redesign-v2`, merged into `master` 2026-11-12 together with `feat/design-system-reference` and the heatmap; plan `docs/plans/ui-redesign-v2.md`). Done: Phase 0, G1–G5, history list. **G6 unfinished**: four agent worktrees (`git worktree list`, branches `worktree-agent-*`) hold uncommitted work (ride detail, analysis compare, plan, player cockpit) — review, commit and merge them, then `test:e2e:critical`. Open: hero illustration (`TODAY_BACKDROP`), text face (Manrope). Storybook: 599 stories, axe-clean (`docs/DESIGN_SYSTEM.md`). Audit plan: `docs/plans/audit-fixes.md`.
- Route planner next: target elevation (m) in the loop generator; `easier` style overshoots km; BRouter fallback has no busy-road penalty.
- DB is at Flyway v73 (`heatmap_tracks`): a backend built from a branch without V73 will not start — merge `master` into older branches first. Valhalla: compose profile `maps`, Poland, SRTM elevation; `MAP_MATCHING_ENABLED=true` in `.env`.
- Done: stage 1 (#6, #4, #8, #9, #20, 8.0), stage 2 (#2, #3, #15), stage 3 code (#7, #16, #17), stage 4 (#10, #11; key rotated), stage 5 (#5, #12, #13, #14 + history recalculated), stage 6 skipped, stage 7 (a, b, c). Next: user's Suito test; stage 8 (AI) needs the GPU visible.
- Gradle needs JDK 21 (`JAVA_HOME=/usr/lib/jvm/java-21-openjdk`; the sdkman default 25 breaks the Kotlin DSL). `docker compose up` fails on `ollama` (no NVIDIA CDI) — start the other services by name.

## Recently finished (newest first)

- 2026-11-13 — planner prefers own roads (heatmap) and OSM cycle routes, multi-waypoint routes chosen leg by leg among Valhalla alternates, cycle-route + cycle-path overlay (Waymarked Trails, CyclOSM lite; default on). On 40 own rides: 84 % overlap / 91 % own roads / 47 % cycle routes, +1 % km.
- 2026-11-12 — route planner on local Valhalla: engine chain `ROUTING_ENGINES` (BRouter opt-in, OSRM removed), SRTM elevation + `/api/v2/elevation` (open-elevation removed), busy-road / unpaved scoring of alternates, loop generator penalises out-and-back; on 40 own rides 83 % overlap, main roads 19.5 → 7 km.
- 2026-11-12 — road-matched route heatmap: full GPS snapped to OSM by local Valhalla, per-activity `heatmap_tracks` cache, in-memory aggregate, blurred density tiles (`?v=` versioned); OSM regions via `scripts/valhalla-regions.mjs`.

## Open

- Monitoring v2 data waits: meter-failure proposals (2023-08-27…09-16, 2025-04-23…06-01) to confirm; Strava metadata job resuming (API limit); Garmin export import needs a real export; block associations need ≥ 6 blocks; RPE states need ~30 ratings.
- Day form next: 1b more comparison points from streams, Garmin HRV/sleep, post-ride rating; show the forecast on Today (forecast and block effects exist only in Analysis → Fitness; blocks use HR-model power, not day form).
- Trainer hardware test (Elite Suito + Garmin HRM), checklist in `docs/WORKOUT_EXECUTION_PWA.md`.
- Prediction model validation: needs versioned expert labels + backtest methodology.
- AI providers other than Ollama untested live (no keys).
- i18n: rule-based backend text still Polish only — needs an `Accept-Language`-aware backend.
