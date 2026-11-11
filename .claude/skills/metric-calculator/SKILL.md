---
name: metric-calculator
description: Use when adding a new per-activity training metric or changing how an existing one is computed (NP, TSS, IF, zones, decoupling…) in the backend metric pipeline.
---

# Metric calculator

A metric is never computed in a controller, DTO or the frontend — it is a calculator in the pipeline.

1. **Test first**: unit test in `backend/src/test/java/pl/strava/analizator/domain/metrics/calculator/`.
2. **Calculator**: class in `backend/src/main/java/pl/strava/analizator/domain/metrics/calculator/` implementing `ActivityMetricCalculator<T>` (`metricName()`, `supports(activity)`, `calculate(activity, profile)`, `calculatorVersion()`). Pure Java, no Spring.
3. **Register** it as a `@Bean` in `infrastructure/config/MetricsConfig` — `MetricRegistry` runs every `ActivityMetricCalculator` bean; it is not picked up otherwise.
4. **Changed algorithm** → bump `calculatorVersion()` so stored results count as stale; recalculation runs as a job (`RecalculationJobService`).
5. Rules (`docs/agents/DECISIONS.md`): missing input → `null`/`UNKNOWN`, never a default (no 200 W FTP); stream windows run on elapsed seconds (`PowerTimeline`), not sample counts; zones relative to FTP/LTHR/HRmax, never the ride's own max; Strava-estimated power is not a measurement.

## Verify

```bash
export JAVA_HOME=/usr/lib/jvm/java-21-openjdk
cd backend && ./gradlew test --tests '*<Name>CalculatorTest' && ./gradlew test
```
