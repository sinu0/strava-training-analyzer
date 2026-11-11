---
name: ui-component
description: Use when building or changing frontend UI — choosing `@/ui` components, styling with theme tokens, or adding a missing reusable component to the design system.
---

# UI component (`@/ui` design system)

Rules: `docs/DESIGN_SYSTEM.md` (read before any UI change). Paths under `frontend/src/`.

1. **Use what exists**: components from `@/ui` (listed in `ui/index.ts`) plus MUI layout/text primitives (Box, Stack, Grid, Typography, Button). Style via `sx` and tokens (`useTokens()` / `getAppThemeTokens(theme)` from `theme/theme.ts`). ESLint blocks color literals and `Card`/`Paper` outside `ui/`.
2. **Missing component** → add it to `ui/` (generic: no feature logic, no API calls), export it from `ui/index.ts`, add a `<Name>.stories.tsx` next to it (Playground + variants + states, usage rules in the meta JSDoc), test it in `ui/__tests__/`.
3. Startup-path files import the concrete module (`@/ui/feedback/LoadingState`), not the barrel — bundle budget (`npm run budget`).
4. Dark theme first, mobile-first; text through the feature's `messages.ts`.

## Verify

```bash
cd frontend && npx tsc --noEmit && npm run test -- src/ui && npm run lint
npm run test:stories                                   # every story renders and passes axe
```
