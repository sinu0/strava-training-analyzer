# Current status

Auto-loaded every Claude session — keep ≤ 25 lines. History is in `git log`.

## Now

- **Released 2026-12-22** (merged to master; backend v1.3.55, frontend v1.8.30 on the home server): Settings/Data screens fixed, daily metrics replaced in one transaction, repairs as jobs, `AnalyticsService`/`TrainingPlanService` split, strict sensor checks tracked, timestamps in Europe/Warsaw, V76–V78. Next: F6/F7 of the indoor plan, `Accept-Language` in the backend, then the leftovers in `docs/plans/architecture-cleanup.md`. To do (user): AI — qwen2.5:7b too weak and no GPU on the server, so a hosted model (vendor-neutral) or removal; the key field is in Settings → AI, the 20-case test passed (Sonnet 5.6 20/20).
- **Branch `feat/ai-explain-texts`** (2026-12-22, not merged or released): the old AI module is gone (V79 drops its tables), Today explains the day and the ride page comments on the ride through the provider from Settings → AI (tested live only with Claude). Next: the user looks at it locally, then merge + release (server: back up the DB first, turn the texts on in Settings → AI, drop `AI_ENABLED` from the stack).
- **Night 2026-12-21** (branch `integration/indoor-night` = `feat/hr-target-mode` + `feat/reader-mode` + `feat/zwo-import` + review fixes + backend feature packages equipment/weight/heatmap/health/routes/gamification/records/feedback/segments/elevation/quality/form; merged to master and pushed to GitHub 2026-12-21): heart-rate mode + ride summary, manual workout–ride link, reader mode (backend package `reader`), ZWO import, trainer, Plan-calendar and Today fixes from code reviews, trainer rides marked indoor in History, rhythm band shows partial load. Then reviews and fixes of sensor quality/day form (sensor checks and training state now run without ML; 517 rides re-checked nightly), athlete thresholds (a workout runs at today's FTP), jobs and repairs, analytics (rides only), ride page, Strava sync (one failing ride, Strava edits), records, workout export (ZWO/FIT), weekly review and load scenario; open decisions in `docs/plans/architecture-cleanup.md`. Deployed: backend v1.3.54, frontend v1.8.29. User decisions of 2026-12-21 implemented (NP skips stops, dated FTP history, rides deleted on Strava hidden, weekly full sync Sun 03:30, profile height/sex, equipment km from rides, records/badges rules, program read path removed); profile filled in and Recalculate all (incl. records) run locally 2026-12-21; to do (user): hardware checks in `docs/plans/indoor-training.md`.
- **Home server** (since 2026-12-20): https://strava.mariuszpacek.pl (VM103 `192.168.0.139`, homes@docker only), stack `strava` in the homelab-compose repo; images `git.mariuszpacek.pl/mariusz.pacek/strava-{backend,frontend,db}` built and pushed by hand, pinned by digest; Arcane GitOps auto-sync applies a new pin within 5 min. To do (user): Gitea repo `strava-training-analyzer` + secrets `REGISTRY_TOKEN`/`DEPLOY_KEY` for `.gitea/workflows/release.yml`; Strava callback domain → strava.mariuszpacek.pl; only one instance syncing Strava.
- Indoor training plan + checklist: `docs/plans/indoor-training.md` (F0, F1, F3, F4, F5, calibration, media overlay, floating window, reader done; F6/F7 later).
- `db/Dockerfile` fixed (PostGIS 3.7 needs PostgreSQL 16.16); the local live DB container still runs the previous image (`stravaanalizator-db:latest`); the next `--build` of `db` switches (tested on a copy).
- DB is at Flyway v78 (local and home server). Valhalla: compose profile `maps`; `MAP_MATCHING_ENABLED=true` in `.env`. Gradle needs JDK 21 (`JAVA_HOME=/usr/lib/jvm/java-21-openjdk`). Start services by name (no `ollama` without NVIDIA CDI). First e2e run after a fresh `npm ci` times out (cold Vite) — rerun.

## Recently finished (newest first)

- 2026-11-13 — planner prefers own roads and OSM cycle routes, multi-waypoint alternates, cycle-route overlay (default on).

## Open

- Monitoring v2 data waits: meter-failure proposals (2023-08-27…09-16, 2025-04-23…06-01) to confirm; Strava metadata job resuming (API limit); block associations need ≥ 6 blocks; RPE states need ~30 ratings.
- Day form next: 1b more comparison points from streams, Garmin HRV/sleep (no Garmin import exists yet), post-ride rating; blocks use HR-model power, not day form.
- Prediction model validation: needs versioned expert labels + backtest methodology.
- Trainer hardware test (Elite Suito + Garmin HRM), checklist in `docs/WORKOUT_EXECUTION_PWA.md`.
- i18n: rule-based backend text still Polish only — needs an `Accept-Language`-aware backend.
