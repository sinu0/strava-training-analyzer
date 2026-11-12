# Planner: prefer my roads + cycle routes, cycle routes highlighted on the map (`feat/route-preferences-familiar`)

## Context

After the switch to local Valhalla (merged into `master` 2026-11-12) the user described how they plan: set km → easy/hard → "usually along popular cycling roads" → adjust climbing / road type. They chose (2b) **prefer my own roads** (personal heatmap, 431 map-matched rides) and (2c) **prefer official cycle routes** (OSM EuroVelo / regional), and want **cycle routes drawn bold on the planner map** so they are visible right away.

Measured on 40 of the user's rides: 44 % of their distance is on OSM cycle routes (Valhalla's current pick: 46 %); median overlap of a Valhalla route with the real ride is 83 %. No public "popularity" API exists (Strava Global Heatmap / Metro, Komoot, RWGPS, Garmin are closed), so "popular" = own heatmap + OSM cycle routes.

How preferences act today: Valhalla returns up to 3 candidates (`alternates: 2`, always), `RoutingChainAdapter.scoreCandidate` picks one by weighted "metres of detour" terms (distance, climb, busy roads, unpaved). The new preferences add two more terms there. Limitation: Valhalla's costing cannot reward specific roads, so the effect is limited to choosing among its candidates (and the loop generator's 8 attempts × 3 styles).

Out of scope (not chosen): target elevation in metres; `easier` generator style overshooting distance (in STATUS Open).

## Design

### Contract (shared by both tracks)
- `RoutePlanningPreferences` gets `familiarRoadsPreference` and `cycleRoutePreference`, enums `OFF | PREFER | STRONG` (JSON lowercase, same `fromJson`/`toJson` pattern as the other four), defaults `PREFER` for both.
- `RoutePreview` / `RoutePreviewDto` get `familiarDistanceM` and `cycleRouteDistanceM` (BigDecimal metres, null = unknown).

### Backend
- `domain/heatmap/Geo`: add `pointToSegmentMeters(lat, lng, lat1, lng1, lat2, lng2)` (local equirectangular projection, like the rest of `Geo`).
- `domain/heatmap/HeatmapAggregator`: add `double familiarMeters(List<double[]> polyline, double radiusM)` — for each polyline step take its midpoint, query the existing grid index (`segmentsIn` box ± radius), count the step length if any segment is ≤ 25 m away. Empty aggregate → 0.
- New port `domain/port/RideFamiliarity { double familiarMeters(List<double[]> polyline); }`, implemented by `application/heatmap/HeatmapService` (delegates to the published snapshot; empty while the heatmap is still loading → 0, no penalty).
- `ValhallaRouteEngine.surfaceStats`: new accumulator `cycleRoute` = edges with `bicycle_network > 0` → `cycleRouteDistanceM` (the existing `cyclewayDistanceM` stays as is). BRouter: `cycleRouteDistanceM` from tags `route_bicycle_*`/`lcn|rcn|ncn=yes` if present in its way tags, else null.
- `RoutingChainAdapter`: inject `RideFamiliarity`; for each candidate set `familiarDistanceM` (computed once, also returned to the UI) and score:
  - familiar roads: PREFER −0.05/m, STRONG −0.15/m (1 km of own road ≈ 1 km / 3 km of detour)
  - cycle routes: PREFER −0.05/m, STRONG −0.15/m
  - null-safe switches (an explicit JSON `null` enum falls back to the default instead of an NPE — also for the existing four).
- `RoutePreviewDto` maps the two new fields; `RoutePlannerService` passes them through (it already copies the preview).
- Loop generator needs no change: it routes through `previewRoute`, so its candidates get the same terms.

### Frontend
- `types/route.ts`: two new union types + fields in `RoutePlanningPreferences`; `routePlannerReducer` defaults `prefer`; `RouteControls` two more `select(...)` calls ("Moje drogi", "Szlaki rowerowe": wyłączone / preferuj / mocno) → the grid becomes 6 cells; messages pl/en in `components/route-planner/messages.ts`.
- Cycle-route overlay: `showCycleRoutes` in the reducer (default **on**), Switch next to "show weather" in `RouteControls`, and in `components/route/RouteDrawingMap.tsx` a second `<TileLayer url="https://tile.waymarkedtrails.org/cycling/{z}/{x}/{y}.png">` above the base layer (transparent, no key, attribution "© waymarkedtrails.org"; constant in `constants/mapTiles.ts`). Works with both base layers (standard / CyclOSM).
- `RouteStats` details line: "Szlaki X %", "Twoje drogi Y %" (from the two new preview fields).
- Regenerate API types (`integrationTest` → `npm run api:generate`).

### Privacy note
Overlay tiles, like the base map, reveal only the visible map area to waymarkedtrails.org — no route points. Record in DECISIONS next to the Valhalla routing item.

## Work tracks (parallel, worktrees from `feat/route-preferences-familiar` HEAD — verify the base commit first)

| Track | Owns |
|---|---|
| **A Backend** | `domain/heatmap/{Geo,HeatmapAggregator}` (+tests), `domain/port/RideFamiliarity`, `application/heatmap/HeatmapService`, `domain/model/{RoutePlanningPreferences,RoutePreview}`, `application/dto/RoutePreviewDto`, `infrastructure/routing/{ValhallaRouteEngine,BrouterRouteEngine,RoutingChainAdapter}` (+tests), `api/generated/schema.ts` regeneration |
| **B Frontend** | `types/route.ts`, `pages/route-planner/{routePlannerReducer,useRoutePlannerState}`, `components/route-planner/{RouteControls,RouteStats,messages}`, `components/route/RouteDrawingMap.tsx`, `constants/mapTiles.ts`, stories/fixtures/tests touching them |
| **Me (after merge)** | live check, docs (FEATURE_MAP Routes row, ARCHITECTURE route planning, DECISIONS), STATUS, `docker compose up -d --build backend frontend` |

## Checklist
- [ ] 0. `git switch -c feat/route-preferences-familiar` from `master`; copy this plan to `docs/plans/route-preferences-familiar.md`
- [ ] A. Backend familiarity + cycle-route terms (TDD: `Geo` distance, `familiarMeters`, chain picks the familiar / cycle-route candidate, null-safe enums, Valhalla stats)
- [ ] B. Frontend selects, overlay toggle (default on), stats chips, i18n pl/en, tests
- [ ] C. Merge A+B, regenerate API types, `./gradlew test`, `npm run quality`
- [ ] D. Live check (below), screenshot of the planner with the overlay
- [ ] E. Docs + STATUS, `graphify update .`, rebuild stack, delete the plan

## Verification
- Unit: `JAVA_HOME=/usr/lib/jvm/java-21-openjdk ./gradlew test`; `npm run quality`.
- Live, on the same 40 rides (scratchpad `myrides.py`): with `familiar=strong` the median overlap with the real ride must rise above 83 % and the cycle-route share above 46 % with `cycle=strong`; with both `off` results equal today's; main-road km must not rise above 7 km (quieter).
- Planner in Chrome (`/routes`): cycle routes visible as a coloured overlay on both base layers, the switch hides them, the stats line shows "Szlaki %" and "Twoje drogi %"; no request carries route points to an external host (DevTools network).
