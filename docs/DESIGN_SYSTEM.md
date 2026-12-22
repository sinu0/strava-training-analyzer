# `@/ui` component system

The single place that defines how the app looks. The reference is the "Granger" dashboard: rounded cards, icons in round bubbles, large light numbers with a small unit, status pills, thin progress bars and dot charts.

## Where to change what

| What you change | Where |
|---|---|
| Colors, radii, spacing, typography, shadows, motion, glass, map and zone colors | `frontend/src/theme/theme.ts` → `getThemeTokens(mode)` |
| Look and structure of UI parts | `frontend/src/ui/*` (always import from `@/ui`) |
| Overrides of raw MUI components (Button, Chip, Tabs, Slider…) | `createAppTheme()` in `theme.ts` |
| Self-hosted fonts (app + Storybook) | `frontend/src/theme/fonts.ts` |

## Component catalogue (Storybook)

Every part of the app — tokens, `@/ui`, domain components, whole screens — is in Storybook, rendered in the app's real providers with toolbar switches for light/dark and PL/EN. Use it to change the look or behaviour without clicking through the app.

```bash
cd frontend
npm run storybook          # http://localhost:6006 — live catalogue with controls and docs
npm run storybook:build    # static site in storybook-static/ (shareable HTML)
npm run test:stories       # every story renders in headless Chromium and passes axe
```

- **Where stories live:** `<Name>.stories.tsx` next to the component; titles `Foundations/*`, `UI/*`, `Components/*`, `Features/*`, `Screens/*`; `Reference/Screens/*` = whole screens with demo data (the README picture, a starting point for a new screen). Usage rules (when to use which variant, do/don't) are in the JSDoc above each story's `meta` and show on its docs page.
- **Data:** demo data in `src/storybook/fixtures/`; hook-driven components and screens get it through `parameters.queryData` (pre-filled TanStack Query cache, no backend). Anything not seeded stays loading (default `apiResponds('pending')` in `.storybook/preview.tsx`); an error story adds `beforeEach: apiResponds('error')` from `src/storybook/api.ts`.
- **New or changed component:** add or update its story (Playground + variants + states: loading, empty, error, `null` data).
- **Accessibility (axe fails the story run, no `todo` opt-outs):** `h5`/`h6`/`subtitle*` render as `<p>` (theme `variantMapping`) — a real section heading sets `component="h2"`…`"h4"`; icon-only buttons get `aria-label`; a chart `Box` with `aria-label` needs `role="img"`, a Leaflet map `role="region"`; spinners default to the "Loading…" name, a determinate bar needs its own `aria-label`; colours come from the theme (`sx` callbacks / palette), not static `CHART_COLORS`/`UI_COLORS`, on surfaces that change with the mode.
- **Visual reference:** the original "Granger" sports-dashboard mockup the look is based on is a third-party image, kept locally only (`~/Pobrane/original-10a76fe50d8882072547bc3438510161.webp`), not in the repo.

## Parts

| Group | Components |
|---|---|
| Surfaces | `Panel` (default / hero / inset / band — the card of v2, header with icon, title, description, action), `SelectableCard` (hover/click card in a list of comparable items, category stripe, `record`); screens lay panels out with a plain CSS grid (`Box sx={{ display: 'grid' }}`) |
| Navigation | `AppTopBar` (brand, menu, search, actions), `IconRail` (desktop app nav, tooltip labels), `SegmentedTabs` (in-screen views), `SectionNav` (sections of a long screen: divided vertical list on desktop, tab strip on phones — Settings) |
| Headers | `SettingsSection` + `SettingsStack` + `ActionRow` (a group of a settings-style screen: heading, description, quiet action; list row with an outlined action), `PageHeader` (eyebrow + display-italic h1 + description + `meta`; `headingComponent="h2"` for a tab's lead block), `Page`, `IconBubble`, `BrandMark` |
| Values | `Metric` (readout / stat / hero / kpi), `KeyNumbersBand` (ride figures in an accent band), `PlayerReadout` (live player figure), `LegendStat`, `EmptyValue` (calm dash for missing data) |
| Tables | `DataTable` (hairline rows, one accent-framed row) + `Delta` (green better / red worse) |
| Lists | `StatusList` + `StatusRow`: `divided` (hairline rows in a panel) or `cards` (each row a framed box with icon bubble, status chip, chevron); `ordered` renders an `ol`; `StatusItem` = free-form row (wrapping pills, several actions, `highlighted`) |
| Inputs | `CheckInScale` (1–5 radio pills, `framed` row), `SearchField` (pill search), `FilterSelect` (icon + dropdown), `ToggleGroup` (pills / segmented; `multiple` for several chart series); from `components/common`: `PolishDateField` (typed date), `NumberField` (number with a range, `null` while unusable; never `Number(value) \|\| default`) |
| Status and progress | `PageDots` (slide-show position), `StatusPill` (chips: soft = status with icon/dot, solid = selected filter, outline = tag, glass; `tone` or `color`), `ProgressTrack` (bar / marker / segments), `ReadinessGauge` (270° arc, value or no score), `StepProgress` (current workout step), `CalendarDay` (today / done / planned / rest / missed) |
| Charts | `StreamChart` (ride streams with series toggles, interval bands, value card), `PmcChart` (CTL / ATL / form areas with a start marker), `ElevationProfile` (elevation over distance, hover index), `TrendChart` (one accent trend with a reference line, or stacked parts per day), `ZoneBars` (time in zones), `Sparkline`, `ProfileBand` (elevation-style trend), `PowerProfileThumb` (zone-coloured workout profile), `WorkoutTile` (planned workout with its profile), `ChartFrame` + `useChartVisuals()` for Recharts, `LegendDot` (series key), `ChartTooltipCard` (custom tooltip content) |
| Maps | `LeafletMap` (the base of every Leaflet map: container, themed tiles + attribution, `fit` to bounds, teardown guard; import `@/ui/LeafletMap`, not in the index so Leaflet stays out of the initial chunk; layers go in as children), `RouteTrace` (map-less SVG route: `thumb` for lists, `panel` with road backdrop and start/finish; geometry from `utils/map` `routeGeometryFromPolyline`), `MapFrame` (box a Leaflet map or SVG route renders into: background, rounded Leaflet corners), `MapOverlay` (panel / pill over a map corner), `ColorRamp` (legend of a colour scale) |
| Actions | `RoundAction` (media / accent / bubble / outline = icon action beside buttons / accentOutline = engaged control; `shape`) |
| States | `LoadingState`, `ErrorState`, `EmptyState`, `SkeletonCard` |
| Pictures | `Backdrop` (photo behind a lead area: darkened in dark, washed out to the canvas in light, so text keeps 4.5:1), `RoundImage` (illustration with its own dark background cut to a circle, `muted` = not earned yet); never a square dark picture on a light panel |

### Sheet-to-token mapping (redesign v2)

Source of truth: the component sheets `docs/design/redesign/components-sheet.webp` (sheet 1) and `v2/components-sheet-2.webp`
(sheet 2); the 1:1 reference is Storybook `Reference/Design system`. Dark is the default and the target; light is derived later.

| Sheet role | Token |
|---|---|
| Akcent / Akcent (jasny) | `action.primary` `#FF7A3D` / `action.primarySoft` `#FFB48A`; text on the accent `onAccent` `#0B1118` |
| Sukces / Informacja / Ostrzeżenie / Krytyczny | `tone.<status>.fill` = sheet hex (bars, dots, chip borders, icons); `tone.<status>.ink` = text (= `palette.<status>.main`) |
| Tło / Powierzchnia / Powierzchnia + / Obramowanie | `canvas` / `surfaceElevated` / `surfaceMuted` / `surfaceBorder` |
| Tekst główny / pomocniczy | `palette.text.primary` / `text.secondary` |
| Panel surfaces (sampled) | `panel.bg` (vertical gradient), `border`, `shadow`, `heroGlow`, `inset`, `insetBorder`, `band`, `bandBorder`, `bandGlow`, `divider` |

| Sheet step | Variant |
|---|---|
| H1 48 · H2 32 · H3 24 · H4 18 (only h1/h2 step down on phones) | `h1` · `h2` · `h3` · `h4` |
| Body 16 · Body S 14 · Caption 12 | `body1` · `body2` · `caption` |
| Screen title (bold italic) · hero number · spaced uppercase label · unit after a number | `display` · `hero` · `eyebrow` · `unit` |

Weights are one step above the sheet's labels (Manrope renders lighter): 400 → 500, 600 → 700, 700 → 800. Screens pick a
variant; they never set a size or weight.

| Sheet part | How |
|---|---|
| Panel (karta) – warianty | `Panel` default (section) / `inset` (box nested in a panel) / `band` (accent frame + glow) / `hero` (lead panel, accent glow) |
| Wiersz listy (status) / Wiersz dzielony | `StatusList variant="cards"` / `StatusList` (divided) + `StatusRow` |
| Przyciski: Główny / Drugorzędny / Ikonowy | `Button variant="contained"` (orange, `gradients.action`, 38 px, radius 10) / `Button variant="outlined"` (neutral ink + border) / `RoundAction variant="outline" size="md"` (bordered rounded square) |
| Chipy: Wszystkie / Tempo / Wykonany / Zaplanowany / Brak danych | `StatusPill` `solid` primary / `outline` primary / `soft` success + icon / `soft` info + `dot` / `soft` neutral + `dot` |
| Sheet 1: Zakładki · Skala check-in · Pole wyszukiwania · Lista rozwijana | `SegmentedTabs` · `CheckInScale` · `SearchField` · `FilterSelect` |
| Sheet 1: Wskaźnik gotowości · Pasmo wysokości · Miniatura profilu mocy · Pasek nawigacji | `ReadinessGauge` · `ProfileBand` · `PowerProfileThumb` · `IconRail` |
| Sheet 2: Górny pasek · Pasmo kluczowych liczb · Stan treningowy (KPI) | `AppTopBar` · `KeyNumbersBand` · `Metric variant="kpi"` + `Delta` |
| Sheet 2: Wykres strumieniowy · Strefy mocy · Porównanie / Segmenty | `StreamChart` · `ZoneBars` · `DataTable` |
| Sheet 2: Kalendarz · Kafelek treningu · Odtwarzacz | `CalendarDay` · `WorkoutTile` · `PlayerReadout` + `StepProgress` + `RoundAction` |

The whole sheets are rebuilt as `Reference/Design system/Sheet 1` and `Sheet 2` (each section at its crop rectangle,
`mockup` viewport); `Reference/*` stories are part of the visual baselines (`e2e/visual/stories.spec.ts`, dark only).

### Compare mode (Storybook only)

- Toolbar **compare**: `off` / `side` (sheet crop next to the live UI) / `overlay` (crop over the UI at 50 %, image only, so axe still
  checks the UI). A story opts in with `parameters.mockup = crop1('listRow')` (`src/storybook/reference/crops.ts`, natural px).
- Viewport **mockup** = 1586×992: one mockup px = one CSS px.
- `node scripts/shot.mjs <storyId> [side|overlay]` (with `npm run storybook` running) writes `frontend/.shots/<id>[-mode].png`;
  every design review is based on these PNGs.

## Rules

- One filled orange `Button` per screen (the primary action); other actions are `outlined` (neutral) or text.
- Screens are composed of `@/ui` and plain MUI layout components (`Box`, `Stack`, `Grid`, `Typography`, `Button`). `Card` and `Paper` are reserved for `src/ui`.
- The look lives only in `@/ui`: outside `src/ui` (and the `src/storybook` docs) `sx`/`style` set layout only — no colour, font, background, border or shadow (ESLint visual guard). A screen that needs a new look gets a new `@/ui` part with a crop story first.
- No color literals (`#hex`, `rgba(`) outside `src/theme`. Take colors from the palette (`'primary.main'`, `'text.secondary'`) or from tokens.
- Always read tokens via `getAppThemeTokens(theme)` or `useTokens()`, never `theme.tokens.x` — tests may render with a bare MUI theme.
- Data category colors (zones, training effect, map series) live in `tokens.chart.*` and `tokens.map.*`. Do not define them locally in a component.
- Files loaded at startup (`App.tsx`, `components/layout/*`) import concrete modules (`@/ui/feedback/LoadingState`, `@/ui/BrandMark`), not the `@/ui` barrel. Otherwise the whole set lands in the initial bundle and breaks the `npm run budget` limit.
- Missing a part? Add it to `src/ui`, export it from `src/ui/index.ts`, show it in the catalogue and write a test in `src/ui/__tests__`. Do not build a local equivalent inside a feature.

The ESLint guard (`eslint.config.mjs`) is part of `npm run lint` and rejects color literals and imports of legacy surfaces.
