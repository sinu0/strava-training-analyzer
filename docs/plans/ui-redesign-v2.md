# UI redesign v2 — plan

Status: approved 2026-11-12; Phase 0 done, G1 built and awaiting the user's OK (2026-11-13). Supersedes `docs/plans/ui-redesign.md` (rounds 1–2).
Start a session with the kickoff prompt at the end of this file.

## Context

Rounds 1–2 of the redesign (branch `feat/ui-redesign`, merged locally, not on `master`) left the app as a mix of
old and new. Three causes:
- Parallel agents restyled screens one by one against a rule checklist ("no card mosaic", "tokens only"), not
  against the mockup image.
- The look lives in the screens rather than in `@/ui`: 836 visual `sx` props in 111 files outside `src/ui`. Changing
  `@/ui` barely reached the screens.
- The app starts in light mode while every mockup is dark, and the scenic hero, glow and information density of the
  mockups were dropped.

Decided with the user (2026-11-11/12):
1. First a **Storybook reference**: every colour, type level, spacing, and every component in every state,
   reproducing both component sheets 1:1. The user approves it before any screen is touched.
2. Then page templates reproducing the mockups.
3. Then the real screens.

Constraints:
- **Theme:** dark only; light is derived later, without mockups.
- **Hero illustrations:** generated in ChatGPT, through the browser.
- **Fidelity:** same layout, proportions and feel; numbers may differ.
- **Today:**
  - fixed layout made of independent sections with stable ids, for later customisation;
  - overlay target is the `today-mix-1-2` layout, plus the sections from `today-full`: CTL/ATL, hourly weather, next-workout profile;
  - both states as stories: full data and gaps / after a break.
- **Backend** may be extended.
- **Process:** the lead works solo up to and including the real Today screen. Only then agents (effort `xhigh`),
  one screen each.

**Reference material, all in the repo:**
- Component source of truth (both 1585×992):
  - sheet 1: `docs/design/redesign/components-sheet.webp`
  - sheet 2: `docs/design/redesign/v2/components-sheet-2.webp`
- Screen mockups in `docs/design/redesign/`: `today-mix-1-2`, `today-full`, `today-mobile`, `plan-calendar`,
  `plan-library`, `plan-scenario`, `workout-player`, `activity-detail`, `analysis-compare`, plus `v2/history.webp`.
- Docs:
  - `docs/design/redesign/v2/PROMPTS.md`: the ChatGPT prompts; the chat to continue is "Koncepcja ekranu treningowego".

## Principle

**The look lives only in `@/ui`. A screen is layout + data, nothing else.**
- Screens and feature components use `@/ui` parts and layout primitives (`Box`/`Stack`/`Grid` with gap, columns,
  order). Visual props (`fontSize`, `fontWeight`, `color`, `background*`, `border*`, `boxShadow`, …) in `sx` outside
  `src/ui` are forbidden by the ESLint visual guard (Phase 0.5).
- A screen that needs a look no part provides gets a new `@/ui` part with a crop story first, never local styling.
- Done = the story, in overlay on its mockup/sheet crop, reads as the same design (layout, proportions, anatomy,
  weight, density); content and numbers may differ. The user approves each gate on screenshots.

## Phase 0 — setup (new session, no gate)

- [x] 1. **Cleanup.**
   - Remove the 3 locked worktrees: `git worktree remove -f -f .claude/worktrees/agent-*`.
   - Then the merged branches `redesign2/{analysis,rides,settings}`, using `git branch -d`; ask the user if `-d` refuses.
   - Create `feat/ui-redesign-v2` from `feat/ui-redesign`.
- [x] 2. **Dark by default.**
   - `src/context/ThemeModeContext.tsx`: the fallbacks at L17/23/26/28 become `'dark'`.
   - `src/theme/theme.ts`: the `createAppTheme(mode = …)` default (L287), the default export (L853), and `tokens` at L846. The last one is used at runtime by `utils/colors.ts`, `WeatherStudioMap`, `RouteDrawingMap` and `SummaryStoryContent`; check them.
   - Tests: `ThemeModeContext.test.tsx` L33-37, `ThemeModeSettings.test.tsx` L25, `theme.test.ts` L7-10.
- [x] 3. **Compare mode**, in Storybook only, never in `@/ui`:
   - `.storybook/preview.tsx`:
     - add a toolbar global `compare: off | side | overlay`;
     - add a viewport preset `mockup` at 1586×992 (one mockup px = one CSS px).
   - New decorator `src/storybook/reference/withMockup.tsx` reads `parameters.mockup = { src, rect: [x, y, w, h] }`. It
     crops at render time: a w×h box with `overflow:hidden` holds `<img src="redesign/…" alt="" aria-hidden>` offset by
     (−x, −y), so no image files are cut.
     - `side` shows the crop next to the live UI.
     - `overlay` lays the crop over the live UI at opacity 0.5 with `pointer-events:none`. Only the image fades, so
       axe contrast keeps passing.
   - Crop rectangles go in `src/storybook/reference/crops.ts`, in natural px. They start from estimates and are
     corrected in side mode during G1.
     - Sheet 1:
       - rail 20,84,403,285 · gauge 441,84,433,285 · band 890,84,676,126 · listRow 890,225,676,144
       - buttons 20,382,517,148 · tabs 554,382,498,148 · chips 1069,382,497,148
       - checkIn 20,543,408,115 · search 447,543,394,115 · select 859,543,312,115 · profileThumb 1189,543,377,115
       - typography 20,673,811,303 · palette 849,673,717,303
     - Sheet 2:
       - topBar 100,72,1050,138 · railStates 1150,72,422,138
       - panels 102,224,372,382 · keyNumbers 488,224,1084,128 · stream 488,364,758,242 · zones 1262,364,310,242
       - compareTable 102,619,482,194 · segments 596,619,368,194 · calendar 976,619,334,194 · workoutTile 1322,619,250,194
       - player 102,824,1470,156
- [x] 4. **Screenshot tool in the repo:** `frontend/scripts/shot.mjs`.
   - Playwright against the running `npm run storybook` (:6006); no custom static server.
   - Usage: `node scripts/shot.mjs <storyId> [side|overlay]`, writing to `frontend/.shots/` (gitignored).
   - Every review, by the lead or an agent, is based on these PNGs.
- [x] 5. **ESLint visual guard**, in `frontend/eslint.config.mjs`:
   - Split the rules into `const colorRules` and a `visualSxRule` with the selector
     `JSXAttribute[name.name=/^(sx|style)$/] Property[key.name=/^(fontSize|fontWeight|fontStyle|letterSpacing|color|bgcolor|background.*|border.*|boxShadow)$/]`.
   - The main block gets `[guard, ...colorRules, visualSxRule]`. A second block, for the files in
     `frontend/eslint.legacy-sx.json`, gets `[guard, ...colorRules]`; overrides replace rule arrays, they don't merge.
   - Generate the list once from an ESLint run (~111 files). The config throws on a listed path that no longer exists.
   - Each screen task removes its own entries. Goal: an empty list. Lint keeps `--max-warnings=0`.

## Phase 1 — `Reference/Design system` (gates G1–G3)

- [x] **G1 — tokens, typography, Panel, buttons, chips, list row** (approved 2026-11-13: keep Manrope for now; the user asked to continue gate by gate without waiting, a review page per gate) — built, stories
  `reference-design-system--{palette,typography,panels,buttons,chips,list-row}`; open: text-face width (Manrope ~15–20 %
  wider than the sheet face), sheet weights mapped one step up, secondary text hex kept despite lighter sheet rendering
- [x] **G2 — rest of sheet 1** (2026-11-13: tabs, check-in, `SearchField`, `FilterSelect`, gauge, band, power thumb, rail; zone colours from sheet 2)
- [x] **G3 — sheet 2 + whole-sheet overlays** (2026-11-13: `AppTopBar`, `KeyNumbersBand`, `Metric kpi`, `DataTable`/`Delta`, `StreamChart`, `ZoneBars`, `CalendarDay`, `WorkoutTile`, `PlayerReadout`, `StepProgress`; `Sheet 1`/`Sheet 2` compositions; `Reference` in the visual baselines)

**Tokens (G1)**
- Canvas, surfaces, border and text come from the sheet hex exactly:
  - Tło `#0B1118` · Powierzchnia `#111A23` · Powierzchnia+ `#1A2530` · Obramowanie `#2A3542`
  - Tekst `#F6F8FA` · pomocniczy `#A7B1BE` · Akcent `#FF7A3D` · Akcent jasny `#FFB48A`
- Add sampled tokens for the panel gradient, glow and dividers.
- Status colours get two tiers:
  - **`fill`** = the sheet hex (Sukces `#22C55E`, Informacja `#3B82F6`, Ostrzeżenie `#F59E0B`, Krytyczny `#EF4444`), for bars, dots, chip borders, icons and chart fills (≥3:1);
  - **`ink`** = text. A lighter variant only where AA fails (info and critical on Powierzchnia+).
- Text on the accent is `#0B1118`.
- `theme.test.ts` checks every ink against canvas / surface / surface+ at ≥4.5.
- `docs/agents/DECISIONS.md`: this replaces "status colours stay AA-tuned".
- Typography is fixed to the sheet:
  - H1 48/700, H2 32/700, H3 24/700, H4 18/600, Body 16/400, Body S 14/400, Caption 12/600; only h1/h2 step down on xs.
  - Add variants `display` (bold italic), `hero` (numbers), `eyebrow` and `unit` via the module augmentation at
    `theme.ts` ~L848, so screens pick a variant and never set sizes.

**Components** (rebuild in place in `src/ui`, keep APIs where cheap; each gets a crop story in side/overlay):

| Gate | Sheet part | `@/ui` |
|---|---|---|
| G1 | Palette, Typography | `theme.ts` + rebuilt `Foundations` stories |
| G1 | Panel (card): hero / inset / band | **new `Panel`**; replaces Surface/Widget/WidgetHeader/HeroCard/GlassStat over time |
| G1 | Buttons, icon buttons | theme overrides |
| G1 | Chips | rebuild `StatusPill` |
| G1 | List row, divided row | rebuild `StatusRow` |
| G2 | Tabs, check-in, search, select | rebuild `SegmentedTabs`, `CheckInScale`; **new `SearchField`, `FilterSelect`** |
| G2 | Gauge, elevation band, power thumb | rebuild `ReadinessGauge`, `ProfileBand`, `PowerProfileThumb` |
| G2 | Icon rail | rebuild `IconRail` |
| G3 | Top bar | **new `AppTopBar`** |
| G3 | KPI trio, key-numbers band | rebuild `Metric`; **`KeyNumbersBand`** |
| G3 | Ride comparison, segments table | **new `DataTable`** (highlighted row, deltas, crown) |
| G3 | Stream chart, power zones | **new `StreamChart`** (from `ChartFrame`, reusing the downsampling of `InteractiveStreamsChart`), **`ZoneBars`** |
| G3 | Calendar day states, workout tile | **new `CalendarDay`, `WorkoutTile`** |
| G3 | Player readouts | **new `PlayerReadout`, `StepProgress`** |

- G3 also adds `Reference/Design system/Sheet 1` and `Sheet 2`: whole-sheet compositions at the `mockup` viewport in
  overlay, the 1:1 check.
- After approval, add `Reference` to the regex in `e2e/visual/stories.spec.ts` (dark only) so the baselines are locked.
- Hover and focus states: `storybook-addon-pseudo-states` if it supports Storybook 10; otherwise only the states the sheet shows.

## Phase 2–3 — screens (G4…)

- [x] **G4: AppShell + Today template.** (2026-11-13: flat `AppTopBar` + bordered `IconRail` in `AppLayout`; `TodayView` + `Reference/Screens/Today` Gaps/Full; backdrop is a placeholder until the ChatGPT illustration)
  - `AppLayout` uses `IconRail` + `AppTopBar`.
  - `features/today/TodayView.tsx` takes props only and contains:
    - scenic `PageHeader` with the ChatGPT illustration in `src/assets/illustrations/`, checked against the budget;
    - hero gauge + recommendation;
    - check-in;
    - state band;
    - last ride + list.
  - Story `Reference/Screens/Today` at the `mockup` viewport, in overlay on `today-mix-1-2`; full and gaps states.
- [x] **G5: real Today.** (approved by the user 2026-11-12, who keeps iterating on it: adapter + `buildTodayModel` test, check-in on `Panel`, old Today widgets deleted, legacy list 110)
  - `TodayPage.tsx` becomes the adapter: hooks in → View props out, with a unit test of the mapping.
  - Weather window via `useWeatherLocations` + `useWeatherGradient`.
  - Delete `EditableDashboard`, `TodayWidget`, `TodayTrainingState`, the dead `components/today/TrainingVisualizations.tsx`
    and anything else the template replaced. Remove their legacy-list entries.
- [ ] **G6+: agents in parallel** (started 2026-11-12: ride detail, analysis compare, plan, player cockpit; worktrees, `cp -al` node_modules, effort `xhigh`), one screen each, same View + adapter
  pattern, each with its mockup in overlay:

| Screen | Data notes |
|---|---|
| Ride detail (`features/history/ActivityDetailV2Page` + its 14 page-only components) | load streams on the overview eagerly (`useHistory.ts:41`); zones from `metrics.time_in_zones`; matched rides: result % in the adapter, NP needs a backend addition to the matched-ride DTO (backend-endpoint skill, JDK 21, then `npm run api:generate`); top segments from `/activities/{id}/segments` |
| History list (`v2/history.webp`) — **done solo 2026-11-13** (`HistoryView` + `historyModel` test, `Reference/Screens/History`) | — |
| Analysis compare | a second `useLoadAnalytics` call for period A |
| Plan calendar / library / scenario | missed day = past + `PLANNED` + no actual ride; rest = nothing planned; with a test |
| Player cockpit (`features/workout/cockpit` only) | BLE, runner and recording code untouched |

- [ ] Then the screens without a mockup, on the nearest pattern:
  - segments / matched rides → history list;
  - segment detail / routes → ride detail;
  - weather / profile → Today hero + list (done in `feat/redesign-batch-c`: `WeatherView`, `ProfileView` + `Reference/Screens/{Weather,Profile}`);
  - health / weight → analysis chart panel (done in `feat/redesign-batch-c`: `HealthView`, `WeightView` on the new `TrendChart` + `Reference/Screens/{Health,Weight}`);
  - settings / more / data → divided list (2026-12-20, `feat/redesign-batch-d`: `SettingsView`, `MoreView`, `DataJobsView` + `dataJobsModel`, 404, Plan context/review views; `Reference/Screens/{Settings,More,DataJobs,NotFound}`, `Reference/Screens/Plan` Context/Review).

**Agent acceptance:**
- `shot.mjs` overlay PNG reviewed by the lead, then by the user at the gate;
- `npx tsc --noEmit`, `npm run lint`, `npm run test`, `npm run test:stories`, `npm run test:e2e:critical`;
- own legacy entries removed;
- no new visual parts outside `@/ui`;
- replaced components deleted.

## Working rules for the new session

- Talk to the user in Polish; code, docs, commits and agent prompts in English.
- Every gate ends with side/overlay screenshots shown to the user and an explicit OK. No moving on without it.
- The look lives only in `@/ui`. A screen that needs a new look gets a new `@/ui` part with a crop story first.
- Sheet wins for components, screen mockup for layout. Conflicts are listed for the user at G1.
- Keep `docs/plans/ui-redesign-v2.md` ticked and `STATUS.md ## Now` current at each gate. Never push or merge without
  consent.
- Environment notes:
  - JDK 21 for Gradle;
  - `docker compose up` fails on `ollama`, so start services by name;
  - finish each gate with `docker compose up -d --build` for the non-ollama services.

## Kickoff prompt for the new session

```
Continue the UI redesign, version 2. Read docs/plans/ui-redesign-v2.md first. It is the approved plan:
why rounds 1–2 failed, the decisions, the gates and the working rules. Talk to me in Polish.
The source of truth is the two component sheets: docs/design/redesign/components-sheet.webp and
docs/design/redesign/v2/components-sheet-2.webp. Screens follow the mockups in docs/design/redesign/.
Do Phase 0 (cleanup, branch feat/ui-redesign-v2, dark by default, Storybook compare mode with crops,
scripts/shot.mjs, ESLint visual guard with the legacy list), then gate G1: tokens and typography from
sheet 1, Panel, buttons, chips and the list row in Reference/Design system.
Stop at G1. Show me side-by-side and overlay screenshots of every G1 part against its crop of the
sheet, list the differences you could not close, and wait for my OK before G2.
Work solo (no sub-agents) until the real Today screen is approved.
```

## Verification

- **Phase 0:**
  - `npm run lint`, `npx tsc --noEmit`, `npm run test`, `npm run test:stories` green (compare overlay does not break axe);
  - the app opens dark at `http://localhost` after `docker compose up -d --build frontend`;
  - `node scripts/shot.mjs <id> overlay` produces a PNG.
- **Each gate:**
  - overlay PNGs at the `mockup` viewport, reviewed side by side with the sheet/mockup crop;
  - user OK;
  - `npm run quality` green (bundle budget: initial JS is at 208/210 kB, so watch the illustration and new parts).
- **Screens:**
  - the overlay story of the View matches the mockup;
  - the real page renders the same View with live data (screenshot of `http://localhost/<route>`);
  - the legacy list shrinks;
  - `test:e2e:critical` passes.
