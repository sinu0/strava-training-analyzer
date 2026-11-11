---
name: frontend-feature
description: Use when adding a new screen or functional area to the React frontend (page, data hook, types, route, i18n messages, tests).
---

# Frontend feature area

Paths under `frontend/src/`. Check `docs/agents/FEATURE_MAP.md` — extend an existing area before creating a new one.

1. **Folder** `features/<name>/`: `<Name>Page.tsx`, `use<Name>.ts`, `types.ts`, `messages.ts`, `__tests__/`.
2. **Data hook**: TanStack Query over `apiClient` from `@/api/client` (baseURL `/api`, so paths start with `/v2/...`). Types from `api/generated/schema.ts` (grep by DTO name, never read it whole). Query keys follow existing ones (`['v2', ...]`); invalidation helpers in `hooks/queryInvalidation.ts`.
3. **Text**: `messages.ts` with `defineMessages({ pl, en })` (Polish is the key source) → `xMessages.useT()` in components; label maps via `localized({ pl, en })`; dates/numbers via `getLocale()`. No hard-coded UI strings.
4. **UI**: only `@/ui` components and theme tokens, `sx` prop — see the `ui-component` skill.
5. **Route**: `React.lazy` import + `<Route>` in `App.tsx`; navigation entry (`navigation/appNavigation.tsx`) only if the user wants one.
6. **Tests first** (vitest + Testing Library) in `features/<name>/__tests__/`.

## Verify

```bash
cd frontend && npx tsc --noEmit && npm run test -- src/features/<name>
npm run lint && npm run test        # before commit; full CI gate: npm run quality && npm run api:check
```

Add a row to `docs/agents/FEATURE_MAP.md` (route → hook → endpoint → service).
