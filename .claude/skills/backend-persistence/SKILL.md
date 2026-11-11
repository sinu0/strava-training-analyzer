---
name: backend-persistence
description: Use when the backend needs a new table, column or repository — domain port, JPA entity/repository/mapper/adapter and a Flyway migration.
---

# Backend persistence + migration

Base package: `backend/src/main/java/pl/strava/analizator/`.

1. **Port**: interface in `domain/port/` (pure Java, no Spring/JPA — ArchUnit enforces it); domain model in `domain/model/`.
2. **Infrastructure** (`infrastructure/persistence/`): entity in `entity/`, Spring Data repo in `jpa/`, mapper in `mapper/`, port implementation in `adapter/`.
3. **Migration**: find the latest version and add the next one — never edit an existing file (forward-only):
   ```bash
   ls backend/src/main/resources/db/migration | sort -V | tail -1   # V72__… → create V73__<description>.sql
   ```
4. No long `@Transactional` methods that load many `Activity` rows (Hibernate flushes streams before every query); bulk work uses short per-call transactions.
5. **Tests**: adapter/repository integration test tagged `@Tag("integration")` (real PostgreSQL via Docker); services keep unit tests against the port.

## Verify

```bash
export JAVA_HOME=/usr/lib/jvm/java-21-openjdk
cd backend && ./gradlew compileJava && ./gradlew test
./gradlew integrationTest        # applies all migrations to a real database
```

A table that matters to a feature → mention it in the `docs/agents/FEATURE_MAP.md` row.
