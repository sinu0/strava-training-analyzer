# Current status

Auto-loaded every Claude session — keep ≤ 25 lines. History is in `git log`.

## Now

- **Released 2026-12-27**: frontend v1.8.59, power pedals next to the trainer (tested on the simulator only; waits for a ride with the Suito and Favero Assioma).
- **Released 2026-12-22** (backend v1.3.69, frontend v1.8.58, no new migration): route mode on the trainer (simulator only so far; rides by pulse or route are not scored against power targets), route suggestions around the last outdoor ride stretched to the asked length, every deletion asks first (`components/common/ConfirmDelete`), weather compares places by one scoring, one notice above any screen when the server does not answer (`LoadFailureNotice`), decimals in the app's language (`formatNumber`), backend texts in Polish or English (`Accept-Language`, `?lang=` in download links). The home server has no Valhalla: no elevation for saved routes and no nightly suggestions there; route mode works with past rides only.
- Master = released. The improvement rounds of 2026-12-22 are closed; what is left waits for the user or needs asking first: `docs/plans/leftovers.md`.
- **Home server** (since 2026-12-20): https://strava.mariuszpacek.pl (VM103 `192.168.0.139`, homes@docker only), stack `strava` in the homelab-compose repo; images `git.mariuszpacek.pl/mariusz.pacek/strava-{backend,frontend,db}` pinned by digest; Arcane GitOps auto-sync applies a new pin within 5 min. Gitea repo `strava-training-analyzer` exists since 2026-12-27 and its Release workflow pushes images (`REGISTRY_TOKEN` works there); without `DEPLOY_KEY` its deploy step fails and the pin is committed by hand. The v1.8.59 tag holds a one-off frontend-only workflow; the one on master builds all three images. To do (user): secret `DEPLOY_KEY`; Strava callback domain → strava.mariuszpacek.pl; only one instance syncing Strava.
- Indoor training plan + checklist: `docs/plans/indoor-training.md` (all done; route mode waits for a Suito test).
- `db/Dockerfile` fixed (PostGIS 3.7 needs PostgreSQL 16.16); the local live DB container still runs the previous image (`stravaanalizator-db:latest`); the next `--build` of `db` switches (tested on a copy).
- DB is at Flyway v79 (local and home server). Valhalla: compose profile `maps`; `MAP_MATCHING_ENABLED=true` in `.env`. Gradle needs JDK 21 (`JAVA_HOME=/usr/lib/jvm/java-21-openjdk`). Start services by name (no `ollama` without NVIDIA CDI). First e2e run after a fresh `npm ci` times out (cold Vite) — rerun.

## Recently finished (newest first)

- 2026-11-13 — planner prefers own roads and OSM cycle routes, multi-waypoint alternates, cycle-route overlay (default on).

## Open

- Monitoring v2 data waits: meter failures are decided locally (2023-08-27…09-16 rejected, 2025-04-23…06-01 confirmed), on the home server they still have to be proposed and decided; Strava metadata job resuming (API limit); block associations need ≥ 6 blocks; RPE states need ~30 ratings.
- Day form next: 1b more comparison points from streams, Garmin HRV/sleep (no Garmin import exists yet), post-ride rating; blocks use HR-model power, not day form.
- Prediction model validation: needs versioned expert labels + backtest methodology.
- Trainer hardware test (Elite Suito + Garmin HRM), checklist in `docs/WORKOUT_EXECUTION_PWA.md`.
