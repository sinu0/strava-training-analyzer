# Current status

Auto-loaded every Claude session — keep ≤ 25 lines. History is in `git log`.

## Now

- **Home server deploy 2026-12-20** (`chore/home-deploy` = indoor + deploy, not in master): live at https://strava.mariuszpacek.pl (VM103 `192.168.0.139`, homes@docker only), stack `strava` in the homelab-compose repo, images `git.mariuszpacek.pl/mariusz.pacek/strava-{backend,frontend,db}:v1.0.0` pushed by hand, DB restored from the 2026-12-20 backup into `/srv/appdata/strava/pgdata`, `.env` beside the compose file. Arcane GitOps sync `strava` (auto-sync on) applies new pins; frontend now v1.2.0 (calibration, media overlay, floating PiP window — branch `feat/trainer-calibration`, untested on the trainer). To do (user): create Gitea repo `strava-training-analyzer` + secrets `REGISTRY_TOKEN`/`DEPLOY_KEY` so `.gitea/workflows/release.yml` runs on a `v*.*.*` tag; Strava app callback domain → strava.mariuszpacek.pl; keep only one instance syncing Strava.
- **Indoor training** (from 2026-12-20, `feat/indoor-training`): plan and checklist `docs/plans/indoor-training.md` — F0 first-ride readiness + F1 media mode next; Android over LAN, Edge 530 records.
- **Close-out merged into master 2026-12-20 (local, not pushed).** Both integration branches + `chore/close-out` + after-merge work: profile-only FTP (`estimated_ftp` as a suggestion), records rebuild in "Przelicz wszystko", one PMC chart (`@/ui/PmcChart`), 3 duration styles, weather as the first feature package. Live DB: backup `backups/strava-20261220T160737Z-*`, recalculation done (1143 activities, CTL/ATL/TSB 2017→today, records 174 → 71), `VACUUM FULL activities` 4.8 GB → 48 MB.
- `db/Dockerfile` fixed (PostGIS 3.7 needs PostgreSQL 16.16); the live DB container still runs the previous image (PostGIS 3.6.4, tagged `stravaanalizator-db:latest`). The next `--build` of `db` switches to 16.16 + 3.7 (tested on a copy).
- Open: push (user), merged agent worktrees to remove (`git worktree list`) (user), next feature packages, Plan bars with partial TSS (`docs/plans/architecture-cleanup.md`). First e2e run after a fresh `npm ci` times out (cold Vite) — rerun.
- DB is at Flyway v73. Valhalla: compose profile `maps`; `MAP_MATCHING_ENABLED=true` in `.env`. Gradle needs JDK 21 (`JAVA_HOME=/usr/lib/jvm/java-21-openjdk`). Start services by name (no `ollama` without NVIDIA CDI).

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
