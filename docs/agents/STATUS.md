# Current status

Auto-loaded every Claude session — keep ≤ 25 lines. History is in `git log`.

## Now

- **Released 2026-12-22** (backend v1.3.59, frontend v1.8.34, no new migration): route mode on the trainer (own route or past ride; simulator only so far), rides by pulse or route no longer scored against power targets, generated routes closer to the asked length and saved with their climb, ramp test without an FTP, backend texts in Polish or English (`Accept-Language`, `?lang=` in download links). The home server has no Valhalla: saved routes have no elevation there, so route mode works with past rides only.
- **On master, not released yet**: route suggestions start around the last outdoor ride, are stretched to the asked length and named with their date; saved-route list and map start tidied; every deletion asks first (`components/common/ConfirmDelete`); weather compares places by one scoring and opens at the active location; decimals follow the app's language (`formatNumber`). Next: usability and bug rounds, `docs/plans/leftovers.md`.
- **Home server** (since 2026-12-20): https://strava.mariuszpacek.pl (VM103 `192.168.0.139`, homes@docker only), stack `strava` in the homelab-compose repo; images `git.mariuszpacek.pl/mariusz.pacek/strava-{backend,frontend,db}` built and pushed by hand, pinned by digest; Arcane GitOps auto-sync applies a new pin within 5 min. To do (user): Gitea repo `strava-training-analyzer` + secrets `REGISTRY_TOKEN`/`DEPLOY_KEY` for `.gitea/workflows/release.yml`; Strava callback domain → strava.mariuszpacek.pl; only one instance syncing Strava.
- Indoor training plan + checklist: `docs/plans/indoor-training.md` (all done; route mode waits for a Suito test).
- `db/Dockerfile` fixed (PostGIS 3.7 needs PostgreSQL 16.16); the local live DB container still runs the previous image (`stravaanalizator-db:latest`); the next `--build` of `db` switches (tested on a copy).
- DB is at Flyway v79 (local and home server). Valhalla: compose profile `maps`; `MAP_MATCHING_ENABLED=true` in `.env`. Gradle needs JDK 21 (`JAVA_HOME=/usr/lib/jvm/java-21-openjdk`). Start services by name (no `ollama` without NVIDIA CDI). First e2e run after a fresh `npm ci` times out (cold Vite) — rerun.

## Recently finished (newest first)

- 2026-11-13 — planner prefers own roads and OSM cycle routes, multi-waypoint alternates, cycle-route overlay (default on).

## Open

- Monitoring v2 data waits: meter-failure proposals (2023-08-27…09-16, 2025-04-23…06-01) to confirm; Strava metadata job resuming (API limit); block associations need ≥ 6 blocks; RPE states need ~30 ratings.
- Day form next: 1b more comparison points from streams, Garmin HRV/sleep (no Garmin import exists yet), post-ride rating; blocks use HR-model power, not day form.
- Prediction model validation: needs versioned expert labels + backtest methodology.
- Trainer hardware test (Elite Suito + Garmin HRM), checklist in `docs/WORKOUT_EXECUTION_PWA.md`.
