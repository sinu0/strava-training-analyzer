---
name: backend-endpoint
description: Use when adding or changing a REST endpoint in the Spring Boot backend (controller method, DTO, service method), including regenerating the frontend API types afterwards.
---

# Backend endpoint

Base package: `backend/src/main/java/pl/strava/analizator/`. Find the area's controller and service in `docs/agents/FEATURE_MAP.md` first.

1. **Test first**: `@WebMvcTest` controller test in `backend/src/test/java/pl/strava/analizator/infrastructure/web/` (copy a neighbour), unit test for the service in the mirrored `application` package.
2. **DTO**: separate public class in `application/dto/` (Lombok `@Builder` like its neighbours) — never a `record`, never a JPA entity on the wire. Missing value = `null`, never `0`.
3. **Service**: method in `application/` (or `application/<area>/`); depends only on ports from `domain/port/`, never on JPA or the Strava adapter.
4. **Controller**: `infrastructure/web/`, `@RequiredArgsConstructor`, calls services only. New APIs under `/api/v2/...`.
5. Security is `permitAll`; an endpoint that needs protection ⇒ change `infrastructure/config/SecurityConfig` explicitly.

## Verify

```bash
export JAVA_HOME=/usr/lib/jvm/java-21-openjdk   # the sdkman default 25 breaks the Kotlin DSL
cd backend && ./gradlew test --tests '*NameTest' && ./gradlew test
./gradlew integrationTest                       # Docker; writes build/openapi.json
cd ../frontend && npm run api:generate && npx tsc --noEmit   # DTO/endpoint change ⇒ regenerate the TS types
```

Then add or fix the row in `docs/agents/FEATURE_MAP.md` (hook → endpoint → service).
