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

- **Where stories live:** `<Name>.stories.tsx` next to the component; titles `Foundations/*`, `UI/*`, `Components/*`, `Features/*`, `Screens/*`; `Showcase/*` = whole screens composed only from `@/ui` parts (presentation shots, a starting point for a new screen). Usage rules (when to use which variant, do/don't) are in the JSDoc above each story's `meta` and show on its docs page.
- **Data:** demo data in `src/storybook/fixtures/`; hook-driven components and screens get it through `parameters.queryData` (pre-filled TanStack Query cache, no backend). Anything not seeded stays loading (default `apiResponds('pending')` in `.storybook/preview.tsx`); an error story adds `beforeEach: apiResponds('error')` from `src/storybook/api.ts`.
- **New or changed component:** add or update its story (Playground + variants + states: loading, empty, error, `null` data).
- **Accessibility (axe fails the story run, no `todo` opt-outs):** `h5`/`h6`/`subtitle*` render as `<p>` (theme `variantMapping`) — a real section heading sets `component="h2"`…`"h4"`; icon-only buttons get `aria-label`; a chart `Box` with `aria-label` needs `role="img"`, a Leaflet map `role="region"`; spinners default to the "Loading…" name, a determinate bar needs its own `aria-label`; colours come from the theme (`sx` callbacks / palette), not static `CHART_COLORS`/`UI_COLORS`, on surfaces that change with the mode.
- **Visual reference:** the original "Granger" sports-dashboard mockup the look is based on is a third-party image, kept locally only (`~/Pobrane/original-10a76fe50d8882072547bc3438510161.webp`), not in the repo.

## Parts

| Group | Components |
|---|---|
| Surfaces | `Surface` (default / accent / muted / glass / outlined), `Widget` (Surface + header + content), `HeroCard` (overlay / split), `WidgetGrid` + `WidgetCell` |
| Navigation | `IconRail` (desktop app nav, tooltip labels), `SegmentedTabs` (in-screen views) |
| Headers | `PageHeader` (eyebrow + display-italic h1 + description + `meta`), `Page`, `SectionHeader`, `WidgetHeader`, `IconBubble`, `BrandMark` |
| Values | `Metric` (readout / stat / hero), `LegendStat`, `StatRow`, `GlassStat`, `EmptyValue` (calm dash for missing data) |
| Lists | `StatusList` + `StatusRow` (divided list instead of a card mosaic) |
| Inputs | `CheckInScale` (1–5 radio pills) |
| Status and progress | `StatusPill` (chips: soft = status with icon/dot, solid = selected filter, outline = tag, glass; `tone` or `color`), `ProgressTrack` (bar / marker / segments), `ReadinessGauge` (270° arc, value or no score) |
| Charts | `DotMatrixRow`, `DotMatrixChart`, `Sparkline`, `ProfileBand` (elevation-style trend), `PowerProfileThumb` (zone-coloured workout profile), `ChartFrame` + `useChartVisuals()` for Recharts |
| Actions | `RoundAction` (media / accent / bubble / outline = icon action beside buttons) |
| States | `LoadingState`, `ErrorState`, `EmptyState`, `SkeletonCard` |

### Redesign mapping (in progress, `docs/plans/ui-redesign.md`)

The parts above `IconRail` … `EmptyValue` come from the redesign sheet (`docs/design/redesign/components-sheet.webp`).
Screen titles and hero values use `tokens.type.display` (Plus Jakarta Sans italic 800) over an `h1`–`h3` size.

| Sheet role | Token |
|---|---|
| Akcent / Akcent (jasny) | `action.primary` (`chart.primary` for fills) / `action.primarySoft` |
| Sukces / Informacja / Ostrzeżenie / Krytyczny | `action.success` / `info` / `warning` / `error` (AA-tuned, not the sheet's hex) |
| Tło / Powierzchnia / Powierzchnia + / Obramowanie | `canvas` / `surfaceElevated` / `surfaceMuted` / `surfaceBorder` |
| Tekst główny / pomocniczy | `palette.text.primary` / `text.secondary` |

| Sheet step | Variant |
|---|---|
| H1 48/700 · H2 32/700 · H3 24/700 · H4 18/600 | `h1` · `h3` · `h4` · `h5` |
| Body 16 · Body S 14 · Caption 12 | `body1` · `body2` · `caption` |

| Sheet part | How |
|---|---|
| Przyciski: Główny / Drugorzędny / Ikonowy | `Button variant="contained"` (orange, `gradients.action`) / `Button variant="outlined"` (neutral ink + border) / `RoundAction variant="outline" size="md"` |
| Chipy: Wszystkie / Tempo / Wykonany / Zaplanowany / Brak danych | `StatusPill` `solid` primary / `outline` primary / `soft` success + icon / `soft` info + `dot` / `soft` neutral + `dot` |

## Rules

- One filled orange `Button` per screen (the primary action); other actions are `outlined` (neutral) or text.
- Screens are composed of `@/ui` and plain MUI layout components (`Box`, `Stack`, `Grid`, `Typography`, `Button`). `Card` and `Paper` are reserved for `src/ui`.
- No color literals (`#hex`, `rgba(`) outside `src/theme`. Take colors from the palette (`'primary.main'`, `'text.secondary'`) or from tokens.
- Always read tokens via `getAppThemeTokens(theme)` or `useTokens()`, never `theme.tokens.x` — tests may render with a bare MUI theme.
- Data category colors (zones, training effect, map series) live in `tokens.chart.*` and `tokens.map.*`. Do not define them locally in a component.
- Files loaded at startup (`App.tsx`, `components/layout/*`) import concrete modules (`@/ui/feedback/LoadingState`, `@/ui/BrandMark`), not the `@/ui` barrel. Otherwise the whole set lands in the initial bundle and breaks the `npm run budget` limit.
- Missing a part? Add it to `src/ui`, export it from `src/ui/index.ts`, show it in the catalogue and write a test in `src/ui/__tests__`. Do not build a local equivalent inside a feature.

The ESLint guard (`eslint.config.mjs`) is part of `npm run lint` and rejects color literals and imports of legacy surfaces.
