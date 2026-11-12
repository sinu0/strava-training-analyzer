# Heatmap map matching — parallel execution plan

Branch `feat/heatmap-map-matching` (from `master`), worktree `../stravaAnalizator-heatmap`.
Goal: every ride snapped to OSM roads (Valhalla/Meili HMM), true pass counts, no holes, a new ride added in seconds.
Full design (diagnosis, rejected methods, risks): `~/.claude/plans/chce-abys-porpacowal-i-federated-parnas.md` — summary below.

Pipeline: `activities.streams` → clean (GPS jumps, (0,0), thin to ≥10 m) → `MapMatcher` (Valhalla `bicycle`/`pedestrian`)
→ `HeatmapTrackAssembler` (matched parts + raw GPS where no match) → `heatmap_tracks` (per-activity cache, single source of truth)
→ in-memory aggregate (segment = undirected OSM vertex pair → count) → PNG tiles (colour = log(count)/log(global max)), `?v=` in tile URL.

## Dependency graph

```
W0 contracts (lead) ──┬─> A  Valhalla probe + compose ──(user go/no-go)──┬─> F  Valhalla adapter
                      ├─> B  persistence                                  └─> G  track assembler
                      ├─> C  domain core                                           │
                      └─> D  frontend                                              │
                 B + C ──> E  HeatmapService + rewiring + deletions                │
                                         E + F + G ──> W3 wiring, docs, live check (lead)
```

Stage 1 (B, C, D, E) does not depend on the probe: even with a no-go it delivers full-GPS tiles without holes and without Zwift.

## W0 — contracts (lead, sequential, one commit)

So parallel agents never edit the same file, the lead commits the shared types first:
- [ ] `domain/heatmap/HeatmapTrack` + `TrackPart` (list of lat/lng, `matched` flag, optional OSM end-vertex keys) — the `parts` JSONB shape.
- [ ] `domain/port/HeatmapTrackRepository` (find pending ids by version, load lat/lng by id, save, invalidate, load all).
- [ ] `domain/port/MapMatcher` (`isEnabled()`, `match(points, profile)` → `MatchResult` | no-match | transient failure).
- [ ] Heatmap summary DTO fields: `version`, `uniqueKm`, `pendingCount` (documented, implemented in E).
- [ ] Start the Valhalla build for track A in the background (download + tile build takes the longest).

## W1 — parallel (4 agents, each in its own worktree off this branch)

| Track | Scope (plan step) | Files owned | Done when |
|---|---|---|---|
| **A** probe + compose | stage 0 + step 12 | `docker-compose.yml`, `.env.example` (maps vars), scratch scripts outside repo | report: `shape` trimming on first/last edge, discontinuity layout, `bicycle` against one-way, time for 100 km, chosen `search_radius`/`gps_accuracy`/25 m threshold, two-region merge, disk/RAM; overlay screenshots of 4–5 real traces (road, road + bike path, forest, home start). **Gate: user go/no-go + extract choice.** No real traces committed. |
| **B** persistence | step 2 | `V73__heatmap_tracks.sql`, `infrastructure/persistence/HeatmapTrackRepositoryAdapter` (JdbcTemplate, reads only `streams->'lat'/'lng'`), integration test | `integrationTest` green; `heatmap_segments` dropped |
| **C** domain core | steps 1, 3 | `application/PolylineCodec` (precision 1e6 variant), `domain/heatmap/TrackCleaner`, `domain/heatmap/HeatmapAggregator` (segments, max, bbox, unique km, segment-bbox intersection) + unit tests | `./gradlew test` green; aggregate counts a segment at most once per activity |
| **D** frontend | step 7 + FE part of 8, 11 | `components/RouteHeatmap.tsx`, `hooks/useActivities.ts`, `types/activity.ts`, messages; delete `chainSegments`, `colorForCount`, `toRelativeLayerPoint` + tests | `?v=${version}` in tile URL, unique km from backend, pending count instead of blocking spinner; `npm run quality` green (types regenerated at W3 merge) |

## W2 — parallel (3 agents)

| Track | Needs | Scope (plan step) | Files owned |
|---|---|---|---|
| **E** service + rewiring | B, C merged | steps 4, 5, 6, BE part of 8 | `application/heatmap/HeatmapService` (snapshot + version, `refreshAsync`, `invalidate`, `summary`, `segmentsIn(bbox)`; virtual rides via `Activity.isVirtualRide()`, "has GPS" = non-empty stream) replacing `HeatmapBuildService`; `SyncService` (sync + `resyncStreams`), `HeatmapInitializer`, `AdminController` (async answer), `ActivityService`/`ActivityController`, `HeatmapTileController` (global max, no blur, no per-tile normalisation, no 10k cap); delete `HeatmapSkeletonBuilder`, `SlideAlgorithm`, `HeatmapSegmentSurface`, `HeatmapPoint`, `HeatmapSegment*`, 3 dead `ActivityRepository` methods + tests. Matcher off → raw GPS. |
| **F** Valhalla adapter | A go | step 9 | `infrastructure/routing/ValhallaMapMatchingAdapter`, `MapMatchingProperties` (`MAP_MATCHING_ENABLED`, `MAP_MATCHING_BASE_URL`, timeout), `application.yml`; WireMock test: success · 4xx = final no-match · 5xx / connection refused = transient. Pattern: `infrastructure/ml/MlSidecarFormModelAdapter`. |
| **G** track assembler | A go, C merged | step 10 | `domain/heatmap/HeatmapTrackAssembler` (constant `VERSION`; accept an edge only if all its vertices ≤ ~25 m from raw trace; rejected ranges, `unmatched` points, discontinuities → raw GPS; partial end edges keyed by OSM vertex + direction). Tests: clean match, discontinuity, far-edge rejection, partial ends, coverage invariant (every point in exactly one part). Synthetic fixtures only. |

## W3 — integration (lead, sequential)

- [ ] Merge A–G; resolve `application.yml` / `.env.example` / compose.
- [ ] Step 11: wire matcher + assembler into `HeatmapService`; "Rebuild heatmap" clears cache and rematches; transient error aborts the pass (`matcher_version` stays NULL).
- [ ] `./gradlew test integrationTest` (JDK 21), `npm run api:generate`, `npm run quality`.
- [ ] `docker compose --profile maps up -d --build` (start services by name — `ollama` fails without NVIDIA CDI).
- [ ] Checks: `maxCount ≤ number of routes` (was 8291 > 429); `select matcher_version, count(*) from heatmap_tracks group by 1`; Chrome before/after at home z15–17, road + bike path, forest; one line per road, no holes, no colour jump at tile edges, map opens on Poland; sync a new ride → visible in seconds; stop `valhalla` → map still works, new ride raw, rematched after restart.
- [ ] Step 13: `FEATURE_MAP.md`, `ARCHITECTURE.md`, `DECISIONS.md`, `STATUS.md`, `docs/INSTALLATION.md`, `AGENTS.md` commands; `graphify update .`; delete this plan.

## Conflict rules for agents

- Own only the files in your row; anything else → note it in the report, the lead changes it.
- `docs/agents/*`, `STATUS.md`, `api/generated/schema.ts` — lead only.
- Resources: the main worktree runs four G6 agents; Valhalla build + Gradle per worktree fits in ~13 GB free RAM, but disk is at 94% (34 GB free) — one extract only (`malopolskie`) until A reports.
