# Architecture clean-up (from the 2026-12-20 audits)

Read-only audits of backend (`chore/close-out` = master) and frontend (`feat/redesign-phase2`). Old code written by weaker models gets straightened: one small branch per item, tests first, green after. AI code (`application/ai/**`) is out of scope — phase 4 removes it. Linked from `close-out.md`.

## Backend

Integration branch: `integration/backend-cleanup` (master + all backend fix/refactor branches + `perf/streak-start-dates`; unit + integration green). New backend branches start from it.


- [x] `fix/sport-type` (`c85eadc`: `SportTypes` classifier; power/duration/TSS from any cycling, distance/speed/elevation outdoor only) — sport type is a free string: `StravaActivityMapper:230` stores `cycling`/`virtual_ride`/`running`, but `PersonalRecordService:50` filters `"VirtualRide"` (Zwift rides, runs and hikes count toward ride records); 5 more copies with different rules (`RouteGeneratorService:516`, `WorkoutActivityMatchingService:139`, `TrainingBlocksService:122`, `SensorQualityService:253`, `HeatmapTrackAssembler:44`). Target: domain `SportType` + `isCycling()`/`isOutdoorCycling()`; tests with production values
- [x] `chore/backend-dead-code` (`9ca51fb` + schema `14e55a5`, from `fix/not-found-404`; −197 lines of generated types) — `ActivityService.findById/getTimeline/toDetail/mapLaps`, `ActivityDetailDto`, `ActivityRepository.getTimeline`; endpoints with no frontend caller (equipment/{id} GET+PUT, training/templates POST/PUT/{id}, routes/{id}, v2/fitness/state — check scripts/PWA first); `DateRange.lastDays/dayCount`; `AnalyticsService.getSummary(String)`; unused `TrainingPlanService` constants `:81–85`
- [x] `fix/not-found-404` (`7cd1d32`) — not-found throws `IllegalArgumentException` (→ 400) in `WorkoutExecutionService:48,173`, `WorkoutTemplateService:40,78`, `WorkoutExportService:36`, `SensorSettingsService:61`, `WeatherService:198,421`; one `NotFoundException` → 404. `ResourceAccessException` always says "AI service unavailable" (`GlobalExceptionHandler:89`)
- [x] `refactor/web-layer` (heatmap renderer `35caae6`, ArchUnit rule `a86ba6f`, `PersonalRecordType` labels, `TrainingLoadService` bean, workout controller via services, `TrainingEffectRecalculationService`; left: weather controllers wait for weather-hexagonal) — logic/repositories in controllers: `AdminController:88–118`, `WorkoutExecutionController:44`, `V2AnalyticsController:43,55` (`new TrainingLoadService` though it is a bean, also `AnalyticsService:83`), `PersonalRecordController:22` (Polish labels), `HeatmapTileController:110–237` (→ `HeatmapTileRenderer`), `ActivityController:42`; add the ArchUnit rule web ↛ `domain.port`
- [x] `refactor/readiness-domain` (`5019e34`: `domain/state/ReadinessScore` + `DayTypeClassifier`; copies were identical; "hard session" sets mean different things and stay separate) — readiness formula copied 3× (`AnalyticsService:382`, `TrainingPlanService:551`, `DailyMetricsService:494`), day-type rules 2×; Today reads two engines (`/v2/today` and `/analytics/readiness`) that can disagree; `CoachService`/`AdaptiveCoachService` are pass-through layers. Target: `domain/state` `ReadinessScore` + `DayTypeClassifier`, golden-value tests from current code
- [x] `refactor/weather-hexagonal` (`47ee1de`..`6a4ef02`, merged into integration/backend-cleanup): one `domain/weather/OutdoorScore` (3 copies; golden grid from the old code), application `WeatherService`/`WeatherCacheService` behind `WeatherForecastPort` + repository ports, typed Open-Meteo adapter, no transaction around HTTP, failed fetch → numbers absent (not 0 °C / 50), ArchUnit web ↛ infrastructure.weather. **Needs the frontend change before merging** (nullable weather fields: `types/analytics.ts`, weatherModel, weatherScoring, RouteDrawingMap, todayModel) — `fix/weather-nullable` on phase 2.
- [x] (`b34830c`, phase 2) Frontend: treat absent weather numbers as no data (pairs with weather-hexagonal)
- [x] `refactor/training-effect` (checked: TE uses the same NP calculator and TSS/IF formula as the stored metrics — only extra is the avg-power fallback without a stream, so no reuse needed; one recalculation path came with sync-split + settings jobs. Was partly: `fix/training-effect-defaults` `7f6096e`, `eda12bb` — no TSS 30/IF 0.70, unknown TSB/HRV baseline neutral; stored effects change only after Settings → recalculate training effects (**user**); zones + lap NP done in `b21a7c5` (time-based, one implementation; lap NP on 3 s smart recording 243 → 279 W); anaerobic TE + peak-effort power windows time-based in `0045c3a` (3 s recording: anaerobic TE 2.3 → 2.8; `peak_efforts` v2); left: stored TSS/NP reuse, one recalculation path) — `WorkoutEvaluationService` falls back to TSS 30 / IF 0.70 (forbidden by DECISIONS), counts zone time per sample, copies zone bounds, `resolveTsb` always null; `LapMetricsService:84` NP per sample. Target: `domain/metrics/TrainingEffectCalculator` on stored TSS/NP + `PowerTimeline`; one recalculation path (the job)
- [x] `refactor/shared-domain` part 1 (`711a9c9`, `0f673ee`): haversine 6× → `domain/geo/Geo`; PMC day step → `CtlAtlTsbCalculator.nextCtl/nextAtl`
- [x] `refactor/shared-domain` part 2 (`f18fbc8` `refactor/power-curve-reads`: batched `findPowerCurves`, `BestEfforts.fromJson`, `MetricNames`) — power-curve JSON parsing 5× with a query per activity (`BestEfforts` exists, unused); haversine 6× (→ `domain/geo/Geo`); PMC step 3× outside `CtlAtlTsbCalculator`; metric-name literals → constants; batched `findJsonValues`
- [x] `perf/streak-start-dates` — summary read model `findCoresBetween`/`findAllCores`: season-wrapped, streak calendar, analytics, daily metrics, weight, gamification no longer load streams
- [x] (`51ab79f`) personal records on summary rows (+ `trainer`/`deviceName`/`stravaSportType` in the view; 40 km speed loads streams only for rides ≥ 40 km). Still full loads, all needing streams or write fields: `ActivityDataQualityService:73`, `TrainingEffectRecalculationService`, `SyncService` (recalculate, resyncs). Was: Remaining full-activity loads: `PersonalRecordService:45` (inside `@Transactional`), `SyncService:292,482,523`, `ActivityDataQualityService:73`, `AdminController:91`
- [x] `fix/streams-dirty-check` — `StreamsJson` without equals: every read in a write transaction rewrote the row + TOAST (4.7 GB bloat)
- [x] After AI phase 4: split `AnalyticsService` (power analytics / readiness / period comparison; ~400 lines AI-only) and `TrainingPlanService` (CRUD / calendar / coach memory; program feature never saved — check `training_plan_program` rows; "hard session" defined 3 ways; `plannedType` string though `WorkoutCategory` exists) — done 2026-12-21: `AnalyticsService`, `ReadinessService`, `DurabilityService`, `ProgressionLevelService`; `TrainingPlanService`, `TrainingCalendarService`, `PlanProjectionService`, `CoachMemoryService`
- [x] `refactor/sync-split` (`e4d17dc`..`b428d1e`, merged into integration/backend-cleanup; OpenAPI identical): `StravaSyncService` (871 → 364 lines), `StravaRepairService`, `ActivityImportPipeline` (8 ordered steps, one try/log/continue wrapper, used by import, resyncs and recalculation), `SyncStatusTracker` (shared run lock), `ActivityRecalculationService`, `dto/SyncStatus`. Behaviour: a failed daily-metrics rebuild ends the job FAILED (was COMPLETED with stale PMC); a data-quality step failure no longer skips the AI note / workout match.
- [x] (phase 2 `dd81070` + backend `3cc4a23`, schema −178 lines) Settings buttons start the persistent jobs instead of synchronous calls (`useSync`: recalculate-metrics, recalculate-activity-metrics, recalculate-all-training-effects, strava/full, strava/recent → `/api/v2/recalculation-jobs` / import jobs), then delete those five endpoints
- [x] `refactor/typed-status` (integration/backend-cleanup: `DataAvailability`, `GoalType` (label replaces the Polish map), `ActivitySource.STRAVA`, three `Map` bodies → `StravaConfigUpdateRequest` / `AutoSyncConfigRequest` / `HealthMetricsRequest`; wire + stored values unchanged, live `goalType` CONSISTENCY checked; left: persisted multi-value statuses (segments, backfill capability, data quality) need converters) — `AVAILABLE/PARTIAL/UNKNOWN` in 21 files, `goalType` strings, `source "strava"` ×9, untyped `Map` request bodies; keep wire strings, regenerate OpenAPI types
- [x] Rebuild personal records: stored history has 21 `LONGEST_DURATION` from strength sessions and 1 `MOST_ELEVATION_SINGLE` from a walk; `detectNewRecords` only writes when beating the stored best, so wrong bests block real ones. Needs an idempotent rebuild job (delete + recompute) — **user decision** (touches data)
- [x] Stop `DailyMetricsService.backfillFtpHistory` writing power-curve estimates into the FTP series (user 2026-12-20: profile FTP only; estimate shown as a suggestion)

## Frontend

- [x] `fix/query-invalidation` (`ff52406`, from phase 2: one `invalidateAfterDataChange`, data jobs refresh on completion) — sync refreshes 12 dead cache keys and none of the `['v2',…]` ones (`hooks/queryInvalidation.ts:7-30`, `TopBarSyncButton:56`, `useAnalytics.ts:215-338`); `useDataJobs` refreshes nothing on job completion → `queryClient.invalidateQueries()` after sync/import/recalculation
- [x] `chore/frontend-dead-code` (`1332a90`, from `fix/query-invalidation`) — `InteractiveStreamsChart` + `useChartInteraction` + types (stories only; move `BrushRange` to `LapsTab`), `utils/scoreColor`, `utils/statusColors`, `types/metrics`, `useActivities()`, `invalidateAnalyticsQueries`, unused `utils/colors` exports, `chartStyles` `CHART_ACTIVE_DOT`/`CHART_BAR_RADIUS`, `map.ts` extractors, `segmentsToDataPoints`, `weatherWidgetUtils` leftovers, `EquipmentList`, `AiNoteAsk*`, `createDashboardWidget`
- [x] `refactor/split-use-analytics` (`10964a9`, merged into phase 2: weather / checkin / profile / settings-sync / strava-config; `hooks/useSummaries` stays shared) — `hooks/useAnalytics.ts` (34 hooks) → weather / check-in / settings-sync / profile; single-feature hooks into their features
- [x] `refactor/components-into-features` (9 `git mv` commits, in phase 2): weight, weather, profile, analytics, PMChart/PowerCurve, admin, settings, route, activity, segments, training dialogs moved into their features. Still shared in `components/`: LightweightRoutePreview (history+today), SettingsSection (settings+sensors), SegmentRouteMap (segments+history), WorkoutPowerChart/workoutChartUtils (plan+today+workout), PwaCapabilityBanner (today+workout), route-planner/segments messages — candidates for `@/ui` or a shared owner.
- [x] `refactor/shared-components` (phase 2): `SettingsSection`/`ActionRow` → `@/ui`; `PwaCapabilityBanner` → `src/pwa/`; `SegmentRouteMap` → features/segments; WorkoutPowerChart + utils → `features/workout/chart/`; messages to their owners — `src/components` holds only `common/` and `layout/`
- [x] `refactor/one-chart-one-map` (phase 2: `ui/LeafletMap` base for 5 maps (lazy chunk), `ui/RouteTrace` panel replaces LightweightRoutePreview, `ui/ElevationProfile`, SeasonWrapped on `StorySlide` (look changes — review); PMChart left: Analysis and Plan draw PMC differently → design decision) — `PMChart` → `ui/PmcChart`; `LightweightRoutePreview` → `RouteTrace` (`toRouteGeometry` → `utils/map.ts`); `ElevationProfile` into `@/ui`; one `ui/LeafletMap` for 5 map copies; `SeasonWrappedModal` on `StorySlide`
- [x] `refactor/format-utils` (`0e316a5`, merged into phase 2: one `formatDuration` with 11 styles reproducing every copy, `parseLocalDate` at 9 sites) — ~10 duration formatters with untranslated units → one `formatDuration`; `new Date(\`${d}T12:00:00\`)` in 21 files → `utils/localDate.ts`
- [x] (user 2026-12-20: yes, 3 styles) the same duration shows as `1h 5m`, `1h 5min`, `1:05`, `65 min` on different screens — 11 styles now live in one `formatDuration`; pick ~3 (clock / `1 h 05 min` / compact) and migrate (changes Polish text on screens)
- [x] `refactor/generated-types` (phase 2: `types/schema.ts` `ApiShape`, 92 types derived from the schema, one PeriodSummary/SyncStatus, runtime code → `utils/workoutCategory`; mismatches fixed: `HourScore.humidity`, `SyncStatus.timestamp`, `WorkoutTemplate.revisionId` never sent; left: Today view types vs `TodayDto` not compared) — ~80 hand-written interfaces duplicate `api/generated/schema.ts` DTOs; `PeriodSummary` twice; runtime code in `types/training.ts:61-73`
- [x] `refactor/theme-access` (`0968686`, phase 2: `utils/colors` deleted, `chartStyles` → `ui/chartVisuals`, ActivityMap / RouteHeatmap / WorkoutPowerChart on live tokens, ESLint forbids static `tokens` outside `src/ui`/`src/theme`) — `useTokens()` everywhere; static `tokens` in `RouteDrawingMap:19`, `WeatherStudioMap` ignore light mode; delete `utils/colors.ts`, `utils/chartStyles.ts`
- [x] (`0ec8d81` phase 2, endpoint removed on `integration/backend-cleanup`) Settings → Sync showed a "clear sync data" button that always fails: `DELETE /api/sync/data` returns 410 by design. Remove button (`SyncStatusSection`), `useClearSyncData` and the endpoint (after `chore/frontend-dead-code`)
- [x] (`b15375c` + backend `8a5f41b`: profile on `/api/v2/activities`, legacy list + full-entity `findFiltered` deleted) Small data fixes — ~~`HealthPage` direct put → mutation~~ (`3bc9092`); ~~geocode effect~~ (left: abort-correct); `WeatherLocationMenu:98` geocode effect → `useQuery`; `useRecentActivities`/`useActivities` still on `/activities`; hard-coded cache timings
- [x] `refactor/thin-pages` (phase 2: PlanPage date maths → planMath, HistoryPage grouping → historyModel, AnalysisPage power peaks → analysisModel, `todayModel.ts` returns icon keys + `progress`, LapCard test; 604 tests, e2e 18/18, prod 5/5) — `PlanPage` (date maths), `HistoryPage:108-145`, `AnalysisPage:139-150` → models; `todayModel.tsx` → `.ts` (icon keys); `LapCard` has no test
- [x] (`aac13cc`) Story tests: the first run after an import-graph change fails at collection while Vite re-optimises deps (rerun is green) — pre-bundle via `optimizeDeps.include` in the Storybook Vite config
- [x] `refactor/route-planner-queries` (phase 2, `fbee147`: route preview / elevation as keyed queries with abort, generation as a mutation, reducer UI-only; 5 races proven by tests; `useRoutePlannerState` 697 → 461 lines; routing failure now shows the straight line its notice describes) — `useRoutePlannerState` fetches inside a reducer, last-response-wins races

## Audit 2 — fabricated values and swallowed failures (2026-12-20, backend integration)

- [x] `fix/no-fabricated-values` (merged into backend integration; FIT export targets were already % FTP — the 200 W only fed the watt hint, now omitted without FTP): recalculation job COMPLETED despite failures; sync counts failed pipeline as imported; durability 100 on unknown; **workout export FTP 200 W**; route TSS dead FTP 200; AI accuracy 0.5 on failure; PR power curves swallowed; VI 1.0; weather window score 0; AI `toJson` "N/A"
- [x] (`74393ef`, phase 2) Frontend: failed-import count shown, tomorrow's window without a score
- [x] ML sidecar receives `tss: 0.0` for a ride without TSS (`ForecastService:35-50`, `MlSidecarForecastAdapter:51-52`) — send null / skip; needs the sidecar contract to accept it
- [x] Repairs count per-activity failures as `skipped` (`StravaRepairService` ×3, `StravaSyncService:93,161`) — add a failed count / partial status
- [x] (`f335dce`, `fix/ai-pmc-unknown`) MCP tool failures now an explicit TOOL ERROR; unknown ATL/TSB/CTL no longer 0 in MCP, AI context and the activity-note prompt
- [x] (`6a3ab15`) `AiPredictionService.LoadSnapshot.number()` turns a missing CTL/ATL/TSB into 0.0 for the productive-fatigue rule — make the snapshot nullable (after `fix/no-fabricated-values`, same file)
- [x] (user 2026-12-20: use the profile FTP, estimate never feeds TSS) `DailyMetricsService` uses power-curve FTP estimate as "effective FTP" for today's NP-estimate TSS and writes it to the FTP series (same as the FTP backfill decision)

## Audit 3 — frontend unknown values (2026-12-20)

- [x] (`fix/ui-unknown-values`, phase 2) Laps "0 W", form card "0%", Plan week/day TSS and km ("≥N" lower bound, '—'), decision simulator readiness 50, cardiac-cost "+0 bpm", Season Wrapped "undefined km", AI accuracy "0%", sleep stages as 0 h, Today "0 → 0 TSS", weather "score 0"
- [x] (`7dbebbb`) Plan day row "N min · 0 TSS" for a ride without TSS
- [x] Plan header load: a week holding a ride without TSS reads "≥N" (value + aria), its bar gets a dashed cap (`@/ui` `LoadBars` `partial`), no week-on-week trend
- [x] Plan rhythm band: days whose 7-day window holds a ride without TSS are hatched (`ProfileBand` `partial`) and the caption says the load may be higher

## After the merge to master (saved 2026-12-20 at the user's request)

Do these only once both integration branches are in master — they move many files or need the merged schema.

- [x] (weather moved 2026-12-20) Backend package by feature: `<feature>/{domain,application,adapters}` + shared core (`metrics`, `geo`, activity model); keep the hexagonal ArchUnit rules and add "no reaching into another feature's internals"; one feature at a time, tests before/after (start with weather — nearly there)
- [x] Regenerate `schema.ts` from the merged backend; drop the `failed?: number` shortcut in `frontend/src/types/admin.ts`
- [x] Backup, then "Przelicz wszystko" once (zones, lap NP, anaerobic TE, peak efforts, PMC chain all changed) — agent, after the merge (user 2026-12-20)
- [x] Rebuild personal records with an idempotent rides-only job, after a backup (user 2026-12-20: agent runs it)
- [x] `VACUUM FULL activities` after a fresh backup (4.7 GB TOAST bloat) — agent, after the merge (user 2026-12-20)
- [x] Analysis uses `ui/PmcChart` (areas) like the Plan (user 2026-12-20)
- [x] Migrate `formatDuration` to 3 styles: clock `1:05:30`, text `1 h 05 min`, compact `1h05` (user 2026-12-20)
- [x] Split `AnalyticsService` / `TrainingPlanService` (after AI phase 4) — done 2026-12-21
- [x] Let the morning check-in reach the coach (device recovery + the readiness check-in points, neutral 50 without devices): `AthleteSnapshotService` reads recovery only from device data (`HealthService`), so a "slept badly, very sore" check-in never triggers the low-recovery REST rule while the Today readiness score does include it
- [x] Decided 2026-12-21: NP with stops: skip stops (moving mask); the user runs the recalculation
- [x] Split decoupling and power fade by time on a 1 Hz moving-only series (now by sample count, stops included: a 15 min stop in the second half gives 15 % decoupling)
- [x] Run HR and speed peaks through the 1 Hz hold in `PeakEffortCalculator` (now sample-counted; 2 s recording doubles the window)
- [x] Treat heart rate 0 as missing in HR metrics (zones, decoupling) (Strava null → 0 in `StravaActivityMapper.extractIntStream`; 6 old rides, e.g. 2020-10-29 with 25 % zeros, skew decoupling, HR peaks and time in zones)
- [x] Readiness/plan fall back to yesterday's CTL/ATL/TSB when today has no row (`AnalyticsService` ~300, `TrainingPlanService` ~350): on an unknown day today shows AVAILABLE readiness, against DECISIONS; needs a way to tell "unknown day" from "not rolled up yet" (00:00–00:05)
- [x] Plan projections start tomorrow from today's stored CTL/ATL, which already count today as 0 TSS before today's workout: start from yesterday and apply today's planned TSS when today has no ride (`TrainingPlanService` ~343)
- [x] Feed `ReadinessScore`/`DayTypeClassifier` with yesterday's CTL/ATL (start of day) like TSB: after syncing today's ride the same day's readiness drops (`DailyMetricsService` ~390, `AnalyticsService` ~337)
- [x] Monotony with stdev 0 (equal days, or a 1-day window at a chain start) stores 0 with a warning; store unknown (`TrainingMonotonyCalculator` ~52; nothing reads it yet)
- [x] Other UTC `startedAt.toLocalDate()` dates: `AnalyticsService` ~743/~1034, `MetricRegistry` ~48 (`as_of`) — use the clock zone
- [x] Update frontend deps within ranges (2026-12-21: fonts/types, axios, TanStack Query, plugin-react, Playwright, MUI 9.6, vitest 5.1.2; initial JS 207.8/210 kB)
- [x] Sync: a FULL run refetches every stored ride without streams (3 calls each) and restarts at page 1 after a 429, so with ~30+ such rides it never finishes; never refetch a stored ride, leave stream repair to `resyncStreams` (live: 1 of 1143 rides has no streams)
- [x] Sync: `resyncStreams` stores new streams but runs only HEATMAP — rerun metrics/effect + daily rebuild, and skip the save when the new fetch has no time stream (`StravaRepairService` ~127)
- [x] Sync: a ride failing in a pipeline step after it is stored now triggers the daily rebuild
- [x] Sync: rerun failed post-store steps (workout/route match, segments) on the next sync — needs a per-ride record of what is done — done 2026-12-21: the segment and route backfill resumes after every import, no per-ride record needed
- [x] Decided 2026-12-21: rides deleted on Strava: flag and hide from calculations, keep the rows
- [x] Mapper: carry the previous value over null stream samples (decimal streams: altitude, distance, speed; HR/power 0 stays a known dropout) instead of 0 (altitude would add false climbing; none in the live data today) (`StravaActivityMapper` ~261)
- [x] Take `@axe-core/playwright` 4.14: its new `label-content-name-mismatch` rule fails 119 stories + the Today a11y e2e (aria-labels that do not contain the visible text, e.g. the NP button, `ChoiceCardGroup`) — fix the labels first
- [x] Decided 2026-12-21: stay on recharts 3.10 / React 19.2, budgets unchanged
- [x] Decided 2026-12-21: remove the block-health signals that never fire
- [x] Decided 2026-12-21: a goal week with every goal session skipped shows MISSED
- [x] Decided 2026-12-21: equipment km: sum cycling ride distance since the part was added
- [x] Decided 2026-12-21: period comparison of different lengths: show per-week figures
- [x] Delete (user, live DB, after a backup): 42 run/walk and 10 virtual-ride rows in `matched_routes`/`route_fingerprints` (hidden on read since 2026-12-21) — done 2026-12-21 (V77, backup taken and restored in a throw-away container first)
- [x] AI `get_power_curve` tool (`McpToolService` ~265) slides windows over samples, not seconds, without the measured-power filter: reuse `AnalyticsService.getPowerCurve` or drop with AI phase 8.3 — already reuses `AnalyticsService.getPowerCurve`
- [ ] Remove merged worktrees and branches (user's consent), `graphify update .`
- [ ] Move the next features to `<feature>/{domain,application,adapters}` (weather, reader, equipment, weight, heatmap, health, routes, gamification, records, feedback, segments, elevation, quality, form, preferences done; workout area skipped as risky)

## Sync leftovers (review 2026-12-21)

- [x] Retry rides whose later pipeline steps failed (segments, route match): needs a per-ride marker (Flyway migration, user's call) — done 2026-12-21, same change
- [x] Decided 2026-12-21: late uploads: periodic (weekly) FULL list walk, no webhook
- [x] Load repair jobs ride by ride instead of every ride with streams at once

## Records leftovers (review 2026-12-21)

- [x] Decided 2026-12-21: records: fastest average speed from 20 km; e-bike rides excluded from speed and distance records
- [ ] Delete a ride's stored segment efforts missing from a re-import (Strava new effort IDs); none seen live
- [x] Format frontend dates in Europe/Warsaw (DECISIONS "Dates"): 64 `toLocale*String` calls use the browser zone; same result in Poland, wrong abroad — one shared formatter in `utils/formatters.ts`, then a mechanical migration — done 2026-12-21: timestamps go through `formatDateTime`/`formatDay`/`dayOf`; history groups by the local day
- [ ] History date filter sends UTC day boundaries (`dateBoundary`): a ride started 00:00–02:00 falls outside the first chosen day
- [x] Decided 2026-12-21: remove the program read path
- [x] Decided 2026-12-21: equipment km: sum ride distance since the purchase date
- [x] Decided 2026-12-21: rides without calories: estimate from kJ or mark the energy need partial
- [x] Group Open-Meteo hours by their `time` field instead of position — checked 2026-12-21: Open-Meteo returns 24 hours a day with one UTC offset per response, so `time` equals the position; hours before a DST switch in the same response are one hour off either way (twice a year, accepted)
- [x] Load matched-ride points from activity summaries instead of full rides with streams (largest group today: 8 rides) — done 2026-12-21
- [x] Stop the route generator's attempt loop on a straight-line or engine-fallback preview (24 sequential previews when Valhalla is slow)
- [x] Decided 2026-12-21: nightly route suggestions off when there is no routing engine
- [x] Decided 2026-12-21: badges: unlockedAt = the ride's date; evaluate after each sync
- [x] Decided 2026-12-21: Today REST hero keeps the start button with a short rest warning
- [ ] Split the expected-RPE model's intensity feature by source (IF with a meter, %HRmax without)
- [x] Fitness panel: take "latest" from trusted days only and show its date
- [x] Training blocks: colour a change green only above max(SWC, typical error), as the science doc says
- [x] Forecast card: hide or mark a `nextDate` already in the past
- [x] Segment backfill: skip a ride Strava answers 404 for (needs a not-found domain exception from the Strava adapter; a revoked token must still stop it)
- [x] Rebuild the daily metrics after a RECALCULATION job that broke off in UPDATE_DAILY (today the PMC stays empty until a rerun or the 00:05 rollup)
- [x] `/jobs/latest`: filter by job type — checked: intended, the data page draws FORM_MODEL stages for the follow-up job; the import's result stays in the job history


## Sensor quality and day-form leftovers (review 2026-12-21)

Fixed the same night: sensor checks without ML, rejected/confirmed proposals coming back, orphaned RUNNING training run, norm restart after a break, actual speed over moving time, reassess after stream resync, ML answer without predictions.

- [x] Store the strict-detector flag with each stream assessment and reassess when a period is created, rejected or confirmed (needs a migration; today a rejected proposal leaves strict verdicts behind) — done 2026-12-21 (V78)
- [x] Assess new rides after refreshing proposals, or reassess rides inside a new proposal (today the result depends on run order) — done 2026-12-21: `SensorQualityService.refresh` runs a second pass
- [x] Show "not checked" instead of TRUSTED for a ride with no stream verdict (ActivitySensorCard; the API already sends no verdict)
- [x] Refresh the training state without the ML sidecar (nightly 00:10; the HR model itself needs the sidecar)
- [x] Exclude days covered by a confirmed non-trusted period from the calibration reference ratio
- [x] Decided 2026-12-21: trainer rides count as activity for the day-form break
- [x] Pick the walk-forward champion per fold from earlier months only (sidecar `walk_forward.py`, day-form-2)
- [x] Query sensor details for one ride by its id (SensorSettingsService.activity reads ~9 whole tables) — reads each table once now (was twice for overrides and verdicts); a query by id would save nothing noticeable at ~1100 rides
- [x] Skip the power stream in `kilojoulesBefore` when power is untrusted

## Backup on the home server (checked 2026-12-21)

The server's database is covered only by the nightly Proxmox vzdump of VM103 (02:00, crash-consistent copy of `/srv/appdata/strava/pgdata`). `scripts/backup.sh` targets the local compose (`docker compose exec db`) and does not run against the `strava` stack.

- [x] Decided 2026-12-21: no logical dump; the nightly vzdump is enough
- [x] Let `scripts/backup.sh` take the container name from an env var (e.g. `BACKUP_DB_CONTAINER=strava-db`) so it also runs on the server — done 2026-12-21

## Athlete thresholds leftovers (review 2026-12-21)

Fixed the same night: a run and a FIT export use today's thresholds (not the plan's copy), LTHR/max/resting order and weight range at `PUT /profile`, FTP minimum 50 W, progression levels use IF from measured power only.

- [ ] Ramp test without an FTP: record absolute watts so it can suggest a first FTP (today `rampTestResult` returns null and no trace is kept)
- [x] Decided 2026-12-21: fill ftp_history and compute TSS/IF with the FTP valid on the ride's date
- [x] Decided 2026-12-21: add height and sex to the profile (migration); no calorie need without them
- [x] Mark NP/IF from estimated power in the matched-rides list (RouteMatchingService): shown as no value
- [x] Heart rate above max HR + 5 is flagged a sensor anomaly: suggest raising max HR instead when it repeats — not needed: the profile has no max HR and no ride since 2021 exceeds 187 bpm

## Settings and Data screens leftovers (review 2026-12-21)

- [x] Sync tab: follow the latest unfinished job when it has no job id of its own (switching tabs loses it and re-enables every button), invalidate `['syncStatus']` after starting, disable Recalculate while an import runs (`RecalculationJobService` checks only RECALCULATION) — done 2026-12-21
- [x] Sync tab: treat RETRYABLE as busy and show `retryAt` (use `buildJobModel(job).busy` like the Data page) — done 2026-12-21
- [x] Invalidate caches when a job leaves QUEUED/RUNNING for any end status, not only COMPLETED (`useDataJobs.ts:49`); seed the created job into the query cache so a fast job still refreshes — done 2026-12-21
- [x] Auto-sync interval field shows 30 before the config loads and Save writes it (`SyncStatusSection.tsx:66`) — done 2026-12-21
- [x] Confirm dialogs for "Rebuild heatmap" (deletes all map-matched tracks; refuse a second run while one runs) and Strava credentials "Reset" — done 2026-12-21
- [x] Athlete tab: do not reset an edited form when `profile.updatedAt` changes after a token refresh (`AthleteTab.tsx:37`) — done 2026-12-21
- [x] Run the photo and stream repairs as async jobs instead of inside the HTTP request holding the run lock (504 after 600 s) — done 2026-12-21
- [x] Add `REFRESH_METADATA` to `IMPORT_STAGES` (`dataJobsModel.ts:5`); translate job type, stage and error text on the Data page — done 2026-12-21

## Decisions of 2026-12-21 to implement

- [x] Implement: NP with stops: skip stops (moving mask); the user runs the recalculation
- [x] Implement: rides deleted on Strava: flag and hide from calculations, keep the rows
- [x] Implement: remove the block-health signals that never fire
- [x] Implement: a goal week with every goal session skipped shows MISSED
- [x] Implement: equipment km: sum cycling ride distance since the part was added
- [x] Implement: period comparison of different lengths: show per-week figures
- [x] Implement: late uploads: periodic (weekly) FULL list walk, no webhook
- [x] Implement: records: fastest average speed from 20 km; e-bike rides excluded from speed and distance records
- [x] Implement: remove the program read path
- [x] Implement: equipment km: sum ride distance since the purchase date (done as: since the part was added, `createdAt`)
- [x] Implement: rides without calories: estimate from kJ or mark the energy need partial
- [x] Implement: nightly route suggestions off when there is no routing engine
- [x] Implement: badges: unlockedAt = the ride's date; evaluate after each sync
- [x] Implement: Today REST hero keeps the start button with a short rest warning
- [x] Implement: trainer rides count as activity for the day-form break
- [x] Implement: fill ftp_history and compute TSS/IF with the FTP valid on the ride's date
- [x] Implement: add height and sex to the profile (migration); no calorie need without them

## Code review of 2026-12-20/21 leftovers

- [x] Make `DailyMetricsService.recalculateAll` replace rows atomically (bulk delete + JDBC batch insert in the adapter, rows built first), then drop the empty-PMC workarounds in `ImportJobRunner` and `ProcessingJobRecoveryService` — done 2026-12-21; the workaround in `ImportJobRunner` stays (a retried import must not leave the PMC stale)
- [x] Decide (user): drop the unused `training_plan_programs` table and `training_plans.program_id` (destructive migration) — done 2026-12-21 (V76)
