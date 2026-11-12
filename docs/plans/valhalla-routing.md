# Route planner on local Valhalla (`feat/valhalla-routing`)

## Context

The route planner computes routes on public servers, and they leak and fail. Diagnosis on 2026-11-12 (code + live tests around Kraków):

| Problem | Evidence |
|---|---|
| Route points (home) go out | `ExternalRouteRoutingAdapter` → `brouter.de` / `router.project-osrm.org`, URLs hardcoded in `RoutingProperties` with no env vars; the elevation profile is fetched **from the browser** at `api.open-elevation.com` (`frontend/src/api/externalApis.ts:54`) |
| BRouter fails under load | replayed failed request: `400 operation killed by thread-priority-watchdog`. The loop generator makes up to 12×3 sequential calls (34 s for a 60 km loop) |
| Fallback is a car route | OSRM demo `bike` Kraków→Ojców: 27.9 km in 42 min (~40 km/h). 2 of 3 loop variants fell back to it (gain 0, no surface data) |
| Wrong BRouter profile | `resolveBrouterProfile` (L369): `HILLIER` → `gravel` even with `ASPHALT` → 685 m unpaved on a "road + hills" route |
| Loops are out-and-back | 60 km loop: 47–83% of each loop's length is ridden twice; 50.6 km instead of 60. `RouteTemplate.loop()` = start≈end only, so an out-and-back ride counts as a loop |
| Noisy, hard-coded notices | "Trasa zawiera odcinki nieasfaltowe" shown for 24 m of unpaved; all notices are Polish literals in the backend (i18n rule) |

Local Valhalla (`http://valhalla:8002`, profile `maps`, tiles for Poland) on the same routes: ~0.1 s per route. GRAVEL needs `bicycle_type: Mountain`: on the same 13 km gravel test route, `Cross` gave 0 km unpaved and `Mountain` gave ~6 km of tracks. It has no elevation data yet (`/height` returns `null`).

Decisions (user, 2026-11-12):
- Download elevation data and replace open-elevation.
- Generator: overlap penalty + more attempts, no isochrone and no geometric loops for now.
- `feat/heatmap-map-matching` is already in `master` (143be1f, DB v73). Branch from `master`.

## Design

### Engine selection: `ROUTING_ENGINES` (ordered list, default `valhalla`)
- `ROUTING_ENGINES=valhalla` is the default: nothing leaves the machine. `valhalla,brouter` = opt-in external fallback; `brouter` = old behaviour without the profile `maps`.
- **OSRM removed**: the public demo only does car routing (measured), and it has no surface or elevation data.
- Last resort as today: a straight line (`MANUAL`) + notice.
- Env: `ROUTING_ENGINES`, `ROUTING_VALHALLA_URL` (default `http://valhalla:8002`), `ROUTING_VALHALLA_TIMEOUT` (10s), `ROUTING_BROUTER_URL` (default `https://brouter.de/brouter`, used only when listed).

Structure (infrastructure only; the port `RouteRoutingPort` is unchanged):
- `infrastructure/routing/RouteEngine` (package-private interface: `name()`, `route(waypoints, prefs)`).
- `ValhallaRouteEngine` (new) and `BrouterRouteEngine` (BRouter code moved out of `ExternalRouteRoutingAdapter`).
- `ExternalRouteRoutingAdapter` → `RoutingChainAdapter implements RouteRoutingPort`: iterates the engines from `ROUTING_ENGINES`, adds `ENGINE_FALLBACK` / `STRAIGHT_LINE`, and keeps the shared `selectCandidate`/`scoreCandidate`.
- HTTP client and error mapping copied from `ValhallaMapMatchingAdapter`: own `RestTemplate` from `RestTemplateBuilder`, JSON POST, `CancellationException` treated as transient. Here any failure means "try the next engine".

### Valhalla `POST /route` (costing `bicycle`)
Request: `directions_type: none`, `shape_format: polyline6` (decode with existing `application/PolylineCodec`), `elevation_interval: 30`, `use_ferry: 0`.

| Preference | → `costing_options.bicycle` |
|---|---|
| surface ASPHALT / BALANCED / GRAVEL | `bicycle_type` Road / Hybrid / **Mountain**; `avoid_bad_surfaces` 0.9 / 0.5 / 0.0 |
| traffic QUIETER / BALANCED / DIRECT | `use_roads` 0.1 / 0.4 / 0.8 |
| climb FLATTER / BALANCED / HILLIER | `use_hills` 0.1 / 0.5 / 0.9 (needs elevation data) |
| distance SHORTEST / BALANCED / LONGER | `shortest: true` / – / `alternates: 2` |

- `alternates: 2` is also sent for climb ≠ BALANCED, replacing BRouter's three calls; existing `scoreCandidate` picks the winner.
- `profile` label: `road` / `hybrid` / `mountain` (+ `-shortest`).

Response mapping:
- `distanceM` / `estimatedTimeSec` come from `trip.summary`.
- `elevationGainM` = filtered ascent of `legs[].elevation`, a new pure domain helper `domain/.../ElevationGain.filteredAscent(values, thresholdM)` with hysteresis. Start the threshold at 5 m and tune it against BRouter's `filtered ascend` on the test routes.
- Surface/cycleway/quiet stats: one `POST /trace_attributes` per leg shape (`shape_match: edge_walk`, attributes `edge.length/surface/use/road_class/cycle_lane/bicycle_network`). Classification is the same as in the spike: paved = `paved_smooth|paved|paved_rough`; cycleway = use `cycleway|path|mountain_bike` or a cycle lane or a bicycle network; quiet = residential/unclassified/service roads or cycleway/path/track/living_street.
- `UNPAVED_SECTIONS` only when unpaved ≥ max(500 m, 3%). The same threshold applies to BRouter.

### Notices become codes (i18n)
`RoutePreview.notices` stays `List<String>` (DTO/schema unchanged), but the values become codes: `ENGINE_FALLBACK`, `STRAIGHT_LINE`, `UNPAVED_SECTIONS`. The frontend maps them in the route-planner `messages.ts` (pl/en) and shows unknown values raw. `OSRM_LIMITED` disappears along with OSRM.

### Elevation (open-elevation removed)
- Valhalla: `build_elevation: "True"` in `docker-compose.yml`, plus a one-time `force_rebuild=True` from the existing `.pbf` (no volume deletion). That means ~66 SRTM tiles, ~0.3 GB download / ~1.7 GB on disk, and ~15–25 min with Valhalla and map matching down. Run only when the user starts it.
- Port `domain/port/ElevationLookupPort` (`List<Double> lookup(List<double[]>)`, null = no data) → `infrastructure/routing/ValhallaElevationAdapter` (`POST /height`, `shape`).
- `application/ElevationService` → `infrastructure/web/ElevationController` `POST /api/v2/elevation` `{points:[[lat,lng]…]}` (max 500) → `{elevations:[…]}`. Then `npm run api:generate`.
- Frontend: `lookupElevation` in `api/externalApis.ts` → `apiClient.post('/v2/elevation')`, same signature. If it returns nulls, the profile is hidden (existing empty-state path in `useRoutePlannerState.loadElevationProfile`).

### Loop generator (`RouteGeneratorService`)
It uses the port correctly (via `RoutePlannerService.previewRoute`, which adds TSS); it is not changed structurally.
- New pure domain helper `RouteOverlap.repeatedFraction(polyline)` (30 m grid, ignores the last 1 km of travel; same algorithm as the spike).
- `RouteTemplate.loop()` additionally requires `repeatedFraction < 0.4`, so out-and-back rides stop counting as loops.
- `scoreGeneratedPreview` adds a penalty: `repeatedFraction × targetDistanceM`.
- Attempts per style 4 → 8 (Valhalla ~0.1 s/call).
- Isochrone rejected: waypoints come from your own ridden roads and Valhalla snaps them itself. An isochrone describes reachability, not loop shape, so it adds calls without fixing overlap. Geometric loops are a follow-up only if the screenshots stay weak.

## Work tracks (files owned by one track each)

Track A goes first (it defines `RoutingProperties` and the notice codes); then B, C and D run in parallel; E closes.

| Track | Owns |
|---|---|
| **A Routing engines** | `infrastructure/routing/{RouteEngine,ValhallaRouteEngine,BrouterRouteEngine,RoutingChainAdapter,RoutingProperties}.java` (delete `ExternalRouteRoutingAdapter`), `domain/.../ElevationGain.java`, `application.yml` `routing:` block, `.env.example`, tests `ValhallaRouteEngineTest` (WireMock: mapping per preference, alternates, 4xx/5xx/timeout → next engine), `BrouterRouteEngineTest` (moved from `ExternalRouteRoutingAdapterTest`, + HILLIER-asphalt fix), `RoutingChainAdapterTest`, `ElevationGainTest` |
| **B Elevation** | `docker-compose.yml` (valhalla env), `domain/port/ElevationLookupPort`, `ValhallaElevationAdapter`(+WireMock test), `application/ElevationService`, `infrastructure/web/ElevationController`(+`@WebMvcTest`), `frontend/src/api/externalApis.ts`, `hooks/useRoutePlanner.ts` fetchElevation test, generated schema |
| **C Generator** | `application/RouteGeneratorService.java`, `domain/.../RouteOverlap.java`(+test), `RouteGeneratorServiceTest` (out-and-back template is not a loop; overlap penalty prefers a real loop) |
| **D Frontend notices/labels** | `components/route-planner/RouteControls.tsx` (`formatRoutingProfile` + Valhalla profiles), route-planner `messages.ts`, `RouteStats.tsx` notice rendering, related tests/stories/fixtures |
| **E Compare + docs** | screenshots, `docs/agents/{FEATURE_MAP,ARCHITECTURE,DECISIONS,STATUS}.md`, `docs/INSTALLATION.md`, `docs/plans/valhalla-routing.md` |

## Checklist (copied to `docs/plans/valhalla-routing.md`, linked from STATUS `## Now`)

- [x] 0. `git switch master && git switch -c feat/valhalla-routing`; copy this plan to `docs/plans/valhalla-routing.md`
- [x] A. Routing engines + `ROUTING_ENGINES` + OSRM removed + BRouter HILLIER fix + notice codes (TDD)
- [x] B1. Ask the user → Valhalla rebuild with elevation (`build_elevation`, one-time `force_rebuild`), check `/height` returns numbers
- [x] B2. `/api/v2/elevation` + frontend `lookupElevation` on the backend; `api:generate`
- [x] C. `RouteOverlap` + loop classification + penalty + 8 attempts
- [x] D. Frontend notice codes and Valhalla profile labels (i18n pl/en)
- [x] E1. **Gate — comparison**: 5 routes (city Rynek→Nowa Huta, road Bronowice→Ojców, hills Rynek→Wieliczka→Mogilany, gravel →Puszcza Niepołomicka, 60 km loop from Kraków) on `brouter` vs `valhalla`. Overlay both lines on a Leaflet map and take screenshots (Chrome) with a table: km, gain, unpaved, ridden twice %, time. **Show the user and let them choose the default engine.**
- [x] E2. Knowledge: FEATURE_MAP Routes row (Valhalla routing + elevation), ARCHITECTURE (routing flow, engine chain), DECISIONS ("planner routes and elevation on local Valhalla; external BRouter only via opt-in `ROUTING_ENGINES`; OSRM removed"), `.env.example`, INSTALLATION (profile `maps` now also needed for the planner, elevation rebuild), STATUS
- [x] E3. `graphify update .`, `docker compose up -d --build` (services by name, without `ollama`), delete `docs/plans/valhalla-routing.md` when done

## Verification
- Backend: `JAVA_HOME=/usr/lib/jvm/java-21-openjdk ./gradlew test` (new WireMock tests + existing `RoutePlannerServiceTest`, `RouteGeneratorServiceTest`, `RoutePlannerControllerTest`); `./gradlew integrationTest` for the OpenAPI contract after the `/api/v2/elevation` endpoint.
- Frontend: `npm run quality`.
- Live: the test scripts (`POST /api/routes/preview` with 4 routes, `POST /api/routes/generate/alternatives` 60 km) with `ROUTING_ENGINES=valhalla`: provider `VALHALLA`, gain > 0 for Wieliczka, gravel unpaved > 3 km, loop ridden twice < 30%, generation < 5 s. `docker logs strava-analizator-backend | grep brouter` must be empty, and DevTools must show no requests to open-elevation.
- Valhalla down (`docker stop strava-analizator-valhalla`): planner shows a straight line + `STRAIGHT_LINE` notice, no 500.

## Out of scope (noted)
- Map tiles (OSM tile servers) and geocoding (open-meteo, place names only) still go out.
- A JSON parse error on `/api/routes/preview` returns 500 instead of 400.
- Time estimates use Valhalla's default speeds (Road 25 km/h) instead of the athlete's own.

## Result (2026-11-12)

Comparison via the app with `ROUTING_ENGINES=valhalla` vs `brouter` (same code): Valhalla 0.1 s/route, 60 km loop generation 7.4 s (3 variants) vs BRouter 73.9 s with one variant failing to a straight line (`thread-priority-watchdog`). Ridden-twice share of loops 5–6 % (was 47–83 % before the generator fix; BRouter 0–3 % with the fix). Gravel: Valhalla `mountain` 6 km unpaved vs BRouter 4 km. Ascent threshold calibrated to 10 m (SRTM ≈ BRouter `filtered ascend`). `edge_walk` → `walk_or_snap` (443 on multi-waypoint routes).

Follow-up (user review): `alternates` always requested; `RoutingChainAdapter` penalises `busyRoadDistanceM` (trunk/primary: QUIETER 0.15/m, BALANCED 0.05/m) and unpaved (ASPHALT 0.25/m, GRAVEL −0.05/m); ASPHALT → `avoid_bad_surfaces` 1.0, use_hills 0.0/1.0. Kraków→Olkusz quieter: 14 km of DK94 → 0. On 40 of the user's own rides (start + 5 via + end): median 83.5 % of the Valhalla route on the ridden roads; main roads 19.5 → 7.0 km, regional 173.6 → 67.1 km. HILLIER only picks the hilliest alternate (Valhalla cannot seek hills). Default engine `valhalla` accepted by the user.

Open: the `easier` style picks a flatter template and can overshoot the target distance (83 km for 60) — generator follow-up.
