---
name: external-integration
description: Use when the backend must call a new external HTTP service or API (weather, routing, ML sidecar, LLM provider, Strava endpoint) — port/adapter, env configuration and WireMock tests.
---

# External integration

Base package: `backend/src/main/java/pl/strava/analizator/`.

1. **Port**: interface in `domain/port/` describing what the application needs (domain types, no HTTP details).
2. **Adapter**: implementation in `infrastructure/<area>/` (`strava/`, `routing/`, `ml/`, `ai/`, `export/`, `delivery/`; a feature moved to a feature package keeps its adapters in `<feature>/adapters/<area>/`, e.g. `weather/adapters/openmeteo/`). Reuse the shared `RestTemplate` from `infrastructure/config/RestTemplateConfig` (connect/read timeouts) — no client without timeouts.
3. **Configuration** via environment only: `backend/src/main/resources/application.yml` as `${ENV_NAME:default}`, documented in `.env.example`. No hard-coded URLs, keys or secrets. Optional modules sit behind a flag (`AI_ENABLED`, `ML_ENABLED`); the app must work without them.
4. Failures degrade softly (`null`/`UNKNOWN`, logged) — never fake data.
5. **Tests**: WireMock for the adapter's HTTP contract; services unit-tested against the port.

## Verify

```bash
cd backend && ./gradlew test --tests '*AdapterTest' && ./gradlew test
```

A variable the user must set → also `docs/INSTALLATION.md`.
