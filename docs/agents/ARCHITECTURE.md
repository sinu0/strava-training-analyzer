# Architecture — map for agents

Read only the section your task needs. Feature details → `FEATURE_MAP.md`.

## Stack and runtime

| Layer | Technology | Where |
|---|---|---|
| Backend | Java 21, Spring Boot 3.4, Gradle KTS, springdoc | `backend/` |
| Database | PostgreSQL 16 + PostGIS + pgvector, Flyway (forward-only; latest: `ls backend/src/main/resources/db/migration | sort -V | tail -1`) | `backend/src/main/resources/db/migration/`, image `db/Dockerfile` |
| Frontend | React 19, TS, Vite, MUI 9, TanStack Query, Recharts, Leaflet | `frontend/` |
| ML sidecar (optional) | Python 3.12, FastAPI, LightGBM, PyTorch CPU — stateless walk-forward training of the day-form model | `ml/` (compose profile `ml`, :8000) |
| AI (optional) | Ollama/OpenAI/Anthropic/Gemini/Azure, prompts as files | `backend/src/main/resources/ai/prompts/` |
| Graphics (GPU) | Python + Z-Image-Turbo; Node asset studio (SVG from LLM, Z-Image sets) | `image-gen/` (scripts tracked in git; caches ignored), `tools/llm-svg-studio/` (local, not in git) |

Compose: `db` :5432, `backend` :8080, `frontend` (nginx) :80, `ollama` (profile `ai`) :11435, `ml` (profile `ml`) :8000 — all bound to `127.0.0.1`; `valhalla` (profile `maps`: route planner, elevation, heatmap map matching) internal only, routing + SRTM elevation tiles in volume `valhalla_data`.
Dev: frontend `npm run dev` → :5173 with proxy `/api` → :8080. Swagger: `:8080/swagger-ui.html`.
Variants: `docker-compose.https.yml` (LAN + password, `docs/LAN_ACCESS.md`), `docker-compose.test.yml` (E2E), `docker-compose.gpu.yml`.

## Backend — package `pl.strava.analizator`

```
domain/        pure POJOs, no Spring/JPA (enforced by ArchUnit: src/test/.../architecture/ArchitectureTest.java)
  model/ vo/     domain entities and value objects
  port/          outbound interfaces (repositories, data sources, export, weather…)
  metrics/calculator/  ActivityMetricCalculator<?> — every calculator is a bean
  workout/ form/ hrmodel/ state/ quality/ feedback/ ai/ gamification/ equipment/  subdomain logic
application/   services (orchestration, @Service), DTOs in application/dto (classes, not records),
               ai/ (predictions, notes, RAG, MCP tools), form/ fitness/ quality/ feedback/ (monitoring)
infrastructure/
  web/           REST controllers, GlobalExceptionHandler
  persistence/   entity/ jpa/ mapper/ adapter/ (port implementations), ai/
  strava/        OAuth, StravaApiClient, StravaSyncAdapter, mapper
  ai/            LLM provider adapters (+ v2)
  ml/            ML sidecar adapters
  routing/ export/ (FIT, ZWO) delivery/ config/
weather/ equipment/ weight/ heatmap/ health/ routes/ gamification/ records/ feedback/ segments/ elevation/ quality/ form/ preferences/   feature packages (see below)
reader         feature package: web page → plain-text article for the cockpit's reader mode
```

Feature packages (decision "Backend packages by feature"): a feature owns `pl.strava.analizator.<feature>.{domain,application,adapters}`, moved one at a time, the rest stays layered until moved. `weather/` is the first, then `equipment/`, `weight/`, `heatmap/`, `routes/` (planner, generator, route matching/groups, saved routes; adapters `adapters/{web,routing,persistence}`; `MapMatcher`, `ValhallaMapMatchingAdapter` stay shared) and `health/` (`HealthService`, its controller and request DTO only; same shape), `gamification/` (achievements, streak, season wrapped; adapters: `adapters/{web,persistence}`), `records/` (personal records; same shape), `feedback/` (post-ride RPE feedback; same shape, `adapters/{web,persistence}`), `segments/` (Strava segments: analysis, efforts, records; same shape; `ActivitySegmentStatsProjection` stays in `infrastructure/persistence/jpa` because `ActivityJpaRepository` returns it), `elevation/` (route elevation profile: `ElevationService`, `ElevationLookupPort` ← `adapters/routing/ValhallaElevationAdapter`, `adapters/web/ElevationController`; `ElevationGain` stays a shared domain value), `form/` (day-form model: `FormScoreService`, `FormModelTrainingService`, `FormDatasetService`, job service/runner, `FormModelPort` ← `adapters/ml/MlSidecarFormModelAdapter`, `FormScoreRepository` ← JDBC `adapters/persistence/FormScoreRepositoryAdapter`, `adapters/web/V2FormController`; `MlProperties` stays shared), `quality/` (sensor trust, calibration drift, stream anomalies, sensor periods: `SensorQualityService`, `SensorSettingsService`, `SensorQualityRepository` ← JDBC `adapters/persistence/SensorQualityRepositoryAdapter`, `adapters/web/V2SensorController`), heatmap also `adapters/{tiles,config}` = tile renderer, startup refresh): `domain/` (+ `domain/port/` for its ports), `application/` (+ `application/dto/`), `adapters/{web,openmeteo,persistence,scheduling,environment}`. Same hexagonal rules (ArchUnit matches both layouts); other features may use `weather.domain`/`weather.application` only, never `weather.adapters` (rules `weather_/equipment_/weight_/heatmap_/routes_/health_/gamification_/records_/feedback_/segments_/elevation_/quality_/form_adapters_should_only_be_used_inside_<feature>`). `reader` was born as one: `ArticleSourcePort` ← `HttpArticleSource` in its `http` adapters (jsoup; `PublicAddressGuard` refuses hosts resolving to private/local addresses on every redirect hop, 3 MB cap), `GET /api/v2/reader?url=` → 422 `{code}` when unreadable. Still shared: `HistoricalWeatherPort`/`ActivityWeatherRepository` (day-form history) and `HourlyWeather`/`WeatherHour` (left in `domain/form`, which now holds only those two).

Dependency rules: `web → application → domain(port)`; `infrastructure.*` implements ports. A controller never calls JPA or the Strava adapter directly.

## Key flows

- **Strava import**: `SyncController`/`V2JobController` → `ImportJobService` + `ImportJobRunner` (persistent jobs, `ImportMode` picks the work: recent/full sync or a repair with its own `REFRESH_*` stage; stages `FETCH_SUMMARY → FETCH_DETAIL → REFRESH_PROVENANCE/METADATA/PHOTOS/STREAMS → STORE_ACTIVITY → CALCULATE_METRICS → UPDATE_DAILY → DERIVE_INSIGHTS → COMPLETE`) → `StravaSyncService` (full/recent sync, check, auto-sync) or `StravaRepairService` (photos, streams, power provenance, metadata) → `StravaSyncAdapter`. Both share `SyncStatusTracker` (status + run lock). Every stored activity goes through `ActivityImportPipeline`: one ordered step list (heatmap → segments → route match → metrics → training effect → data quality → AI note → workout match), one try/log/continue wrapper; callers pick a subset (import, re-derive, repairs, recalculation). A failed daily-metrics rebuild fails the run (`DailyMetricsRebuildException`). Jobs: retry (`ProcessingJobRetryScheduler`), recovery after restart, no parallel jobs of the same type, no recalculation during an import; failed segment and route steps resume after the next import (`AnalysisBackfillService.resumeMissing`).
- **Metrics**: `MetricRegistry` runs every `ActivityMetricCalculator` bean → `MetricResult` (calculator version, fingerprint, `computedAt`, `asOf`) → `MetricPersistenceService`. Daily: `DailyMetricsService`, load: `TrainingLoadService` (CTL/ATL/TSB). Reads (`AnalyticsService`: PMC, power curve, totals, FTP; `ReadinessService`; `DurabilityService`; `ProgressionLevelService`) use stored values, no recalculation. Recalculation: `RecalculationJobService` → `ActivityRecalculationService` (metrics + training effect through `ActivityImportPipeline`).
- **Planning and coaching**: `TrainingPlanService` (plans), `TrainingCalendarService` (planned next to ridden), `PlanProjectionService` (CTL/ATL ahead + suggestions), `CoachMemoryService` (answers to suggestions), `WorkoutTemplateService`, `CoachService` → `AdaptiveCoachService` (deterministic policy over the `AthleteSnapshotService` snapshot), `LoadScenarioService`, `WeeklyReviewService`.
- **Workout execution**: `WorkoutExecutionService` (event log, offline sync), `WorkoutEvaluationService` + `domain/workout/WorkoutComplianceEvaluator` (`workout-compliance-v3`, timeline reconstruction), `RideRecordingService` + `infrastructure/export/FitActivityEncoder` (trainer recording → FIT).
- **Day form (ML)**: job `FORM_MODEL` (manual via `/api/v2/form/jobs`, automatic after an import with new rides) → `FormDatasetService` builds one row per cycling segment effort (oldest ride first, streams loaded one ride at a time, Open-Meteo archive weather cached in `activity_weather_history`) → sidecar `POST /v1/form/walk-forward` returns out-of-sample expectations → residuals `log(actual/expected)` → `FormAggregator` (ride = shrunk weighted mean, day, 90-day prior trend, z-score vs prior spread) → tables `segment_effort_form`, `activity_form_scores`, `daily_form_scores`, run log `ml_model_runs`.
- **Monitoring pipeline** (job `FORM_MODEL`, stages): `ASSESS_QUALITY` (`SensorQualityService`: stream anomalies + climb calibration per ride, again when the detector version or the strictness of its day changes; drift proposals) → `BUILD_FEATURES`/`TRAIN_SCORE`/`PERSIST` (day form, trust-weighted) → `HR_MODEL` (`HrModelService` → sidecar `/v1/hr-model/rolling`) → `TRAINING_STATE` (`TrainingStateService`) → `FORECAST` (`ForecastService` → sidecar `/v1/forecast/walk-forward`). Each later stage fails soft (recorded in `ml_model_runs.metrics`), never discarding earlier results. Validation report of the day form is stored with every run. Science and thresholds: `docs/FORM_MONITORING_SCIENCE.md`.
- **Route heatmap**: `heatmap_tracks` (one row per activity: `parts` JSONB of polyline6 pieces, `matcher_version`) is the only stored state. `HeatmapService.refreshAsync()` (startup, after sync, after `invalidate(id)`) builds pending tracks in batches: `streams` lat/lng → `TrackCleaner` → `MapMatcher` (`ValhallaMapMatchingAdapter`, `MAP_MATCHING_ENABLED`) → `HeatmapTrackAssembler` (edges ≤ 25 m from GPS, rest raw) → `HeatmapAggregator` in memory (segment = OSM vertex pair, counted once per ride) → published snapshot + `version`. `HeatmapTileController` renders a density map: counts splatted along segments, Gaussian blur of `SIGMA_M` metres (parallel ways and short gaps merge into one band — no geometric merging), colour `log(density)/log(global max)`, padded beyond the tile edge so there are no seams; FE adds `?v=version`. Matcher down → pass aborts, tracks stay pending; matcher off → raw GPS. Bump `HeatmapTrackAssembler.VERSION` to rematch everything.
- **Route planning**: `RoutePlannerService.previewRoute` → `RouteRoutingPort` = `RoutingChainAdapter`, which tries the engines listed in `ROUTING_ENGINES` in order (default `valhalla`; `brouter` = public brouter.de, opt-in) and picks the best candidate (`alternates`); all fail → straight line. Notices are codes (`ENGINE_FALLBACK`, `STRAIGHT_LINE`, `UNPAVED_SECTIONS`) translated by the frontend. `ValhallaRouteEngine`: `/route` (costing `bicycle`, `elevation_interval` → `ElevationGain.filteredAscent`) + `/trace_attributes` edge walk for surface/cycleway/quiet stats. Candidate scoring also rewards own roads (`RideFamiliarity` port → `HeatmapService` → `HeatmapAggregator.familiarMeters`, 25 m from a ridden segment; 0 until the heatmap is loaded) and OSM cycle routes (`bicycle_network`), per `familiarRoadsPreference` / `cycleRoutePreference`. `RouteGeneratorService` builds loops from ridden templates and penalises `RouteOverlap.repeatedFraction` (out-and-back). The elevation profile comes from `/api/v2/elevation` → Valhalla `/height`.
- **AI**: only behind `AI_ENABLED` + provider flag. AI never computes metrics — it only explains. Prompts: `resources/ai/prompts/<type>/system.md|few_shot.md`, registry `application/ai/PromptRegistry`.

## API contract (OpenAPI → TS)

`./gradlew integrationTest` writes `backend/build/openapi.json` → `cd frontend && npm run api:generate` → `src/api/generated/schema.ts` (**208 kB, generated — never read it whole, grep by DTO name**). CI checks `npm run api:check`.

## Frontend — `frontend/src`

```
App.tsx          routing (lazy); /workout/:id outside the layout
features/<area>/ NEW code: page + hook + area types (list: `ls frontend/src/features`)
pages/           older pages (Health, Profile, Weather, Weight, NotFound)
components/<area>/ domain components of older pages
hooks/           TanStack Query hooks of older screens + shared; useSummaries.ts (weekly + recent rides); profile/sync/weather/check-in hooks live in their features
ui/              design system @/ui (see docs/DESIGN_SYSTEM.md)
theme/theme.ts   tokens + createAppTheme (33 kB — grep it)
api/client.ts    axios, baseURL '/api'
types/ utils/ constants/ context/
```

Add new functional areas as `features/<name>/` (page + `use<Name>.ts` + `types.ts` + `__tests__/`).
Tests: vitest (`src/__tests__/`, `features/*/__tests__`), Playwright `e2e/tests` (mocked) and `e2e/real` (real API, test compose).

## Large files — read in ranges (grep + offset)

Files over ~700 lines (`wc -l`): `theme.ts` (915), `AiActivityNoteService` (775), `AiPredictionService` (727); `schema.ts` (generated, grep only). Close behind: `TrainingDataAdapter` (695), `useRoutePlannerState.ts` (681), `RouteGeneratorService` (641), `PromptRegistry` (557).

## Optional tooling setup

```bash
# ml sidecar
cd ml && uv venv --python 3.12 .venv && uv pip install --python .venv/bin/python -r requirements.txt -r requirements-dev.txt \
  && uv pip install --python .venv/bin/python -r requirements-torch.txt
.venv/bin/python -m pytest -q              # walk-forward + models on synthetic data

# illustrations (needs GPU — tell the user)
./image-gen/setup.sh && /tmp/z-image-studio/.venv/bin/python image-gen/generate.py <prefix> [--force]
node tools/llm-svg-studio/serve.mjs        # asset studio :4177 (SVG via LM Studio :1234, images via Z-Image)
```

## Code graph (Graphify)

- Graph: `graphify-out/graph.json` (local, git-ignored; ~10k nodes, AST only, no LLM). Build: `GRAPHIFY_BACKEND=none graphify extract . --code-only` (~20 s); refresh: `graphify update .` (git hooks via `graphify hook install` do it after commit/checkout/merge).
- Ignored: `.graphifyignore` (generated API types, `do_usuniecia/`, `.opencode/`, `image-gen/`, `tools/`, `backups/`, `frontend/public/`, e2e snapshots) + `.gitignore`. SQL migrations are not parsed (no `tree_sitter_sql`).
- Trust the graph for who-calls / imports / impact (`explain`, `affected`, `path` give `file:line`); use `rg` for string literals, config keys, endpoint paths, Spring wiring by annotation and anything changed since the last refresh.
