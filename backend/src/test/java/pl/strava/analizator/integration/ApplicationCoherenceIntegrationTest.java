package pl.strava.analizator.integration;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

import java.nio.file.Files;
import java.nio.file.Path;
import java.time.Clock;
import java.time.Instant;
import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.time.ZoneId;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import com.fasterxml.jackson.databind.ObjectMapper;
import lombok.RequiredArgsConstructor;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Import;
import org.springframework.context.annotation.Primary;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.context.TestConstructor;
import org.springframework.test.web.servlet.MockMvc;
import org.testcontainers.containers.PostgreSQLContainer;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;
import org.testcontainers.utility.DockerImageName;
import pl.strava.analizator.ai.domain.AiAnswer;
import pl.strava.analizator.ai.domain.AiText;
import pl.strava.analizator.ai.domain.AiTextKind;
import pl.strava.analizator.ai.domain.port.AiTextRepository;
import pl.strava.analizator.domain.model.Activity;
import pl.strava.analizator.form.domain.ActivityFormScore;
import pl.strava.analizator.form.domain.DailyFormScore;
import pl.strava.analizator.form.domain.EffortForm;
import pl.strava.analizator.form.domain.FormClass;
import pl.strava.analizator.form.domain.FormModelRun;
import pl.strava.analizator.domain.form.HourlyWeather;
import pl.strava.analizator.domain.form.WeatherHour;
import pl.strava.analizator.segments.domain.Segment;
import pl.strava.analizator.segments.domain.SegmentEffort;
import pl.strava.analizator.domain.port.ActivityWeatherRepository;
import pl.strava.analizator.form.domain.port.FormScoreRepository;
import pl.strava.analizator.segments.domain.port.SegmentRepository;
import pl.strava.analizator.domain.model.CoachingFeedback;
import pl.strava.analizator.domain.port.ActivityRepository;
import pl.strava.analizator.domain.port.CoachingFeedbackRepository;
import pl.strava.analizator.preferences.domain.port.UiPreferencesRepository;
import pl.strava.analizator.domain.port.RideRecordingRepository;
import pl.strava.analizator.domain.model.RideSample;
import pl.strava.analizator.domain.model.DashboardWidget;
import pl.strava.analizator.preferences.domain.UiPreferences;

@Tag("integration")
@Testcontainers
@SpringBootTest(properties = {"app.scheduling.enabled=false", "logging.level.pl.strava.analizator=INFO"})
@AutoConfigureMockMvc
@Import(ApplicationCoherenceIntegrationTest.TimeConfig.class)
@TestConstructor(autowireMode = TestConstructor.AutowireMode.ALL)
@RequiredArgsConstructor
class ApplicationCoherenceIntegrationTest {
    @Container static final PostgreSQLContainer<?> database = new PostgreSQLContainer<>(DockerImageName.parse(
            System.getenv().getOrDefault("TEST_DATABASE_IMAGE", "stravaanalizator-db:latest")).asCompatibleSubstituteFor("postgres"));

    @DynamicPropertySource static void databaseProperties(DynamicPropertyRegistry properties) {
        properties.add("spring.datasource.url", database::getJdbcUrl);
        properties.add("spring.datasource.username", database::getUsername);
        properties.add("spring.datasource.password", database::getPassword);
    }

    @TestConfiguration static class TimeConfig {
        @Bean @Primary Clock testClock() { return Clock.fixed(Instant.parse("2026-09-04T22:30:00Z"), ZoneId.of("Europe/Warsaw")); }
    }

    private final MockMvc mvc;
    private final ObjectMapper json;
    private final JdbcTemplate jdbc;
    private final ActivityRepository activities;
    private final CoachingFeedbackRepository feedback;
    private final AiTextRepository aiTexts;
    private final UiPreferencesRepository uiPreferences;
    private final RideRecordingRepository rideRecordings;
    private final pl.strava.analizator.domain.port.WorkoutExecutionRepository workoutExecutions;
    private final org.springframework.transaction.support.TransactionTemplate transaction;
    private final SegmentRepository segments;
    private final FormScoreRepository formScores;
    private final ActivityWeatherRepository activityWeather;
    private final pl.strava.analizator.domain.port.HrModelRepository hrModels;

    @Test void migratesAndExportsRealOpenApi() throws Exception {
        assertThat(jdbc.queryForObject("SELECT version FROM flyway_schema_history WHERE success ORDER BY installed_rank DESC LIMIT 1", String.class)).isEqualTo("80");
        String schema = mvc.perform(get("/api-docs")).andExpect(status().isOk()).andReturn().getResponse().getContentAsString();
        assertThat(json.readTree(schema).at("/paths/~1api~1v2~1training~1context").isMissingNode()).isFalse();
        Files.createDirectories(Path.of("build"));
        Files.writeString(Path.of("build/openapi.json"), schema);
    }

    @Test void aiTextIsReplacedPerSubject() {
        var first = new AiText(AiTextKind.DAY, "2026-09-04", "a".repeat(64), new AiAnswer("Równowaga", List.of("jeden", "dwa, z przecinkiem")), Instant.parse("2026-09-04T05:00:00Z"));
        aiTexts.save(first);
        assertThat(aiTexts.find(AiTextKind.DAY, "2026-09-04")).contains(first);
        assertThat(aiTexts.find(AiTextKind.RIDE, "2026-09-04")).isEmpty();

        var second = new AiText(AiTextKind.DAY, "2026-09-04", "b".repeat(64), new AiAnswer("Zmęczenie", List.of()), Instant.parse("2026-09-04T06:00:00Z"));
        aiTexts.save(second);
        assertThat(aiTexts.find(AiTextKind.DAY, "2026-09-04")).contains(second);
    }

    @Test void contextPersistsAcrossRequestsAndRejectsStaleRevision() throws Exception {
        String initial = mvc.perform(get("/api/v2/training/context"))
                .andExpect(status().isOk()).andExpect(jsonPath("$.timezone").value("Europe/Warsaw"))
                .andExpect(jsonPath("$.asOf").value("2026-09-05")).andReturn().getResponse().getContentAsString();
        var request = (com.fasterxml.jackson.databind.node.ObjectNode) json.readTree(initial);
        request.put("goalType", "CONSISTENCY");
        request.withObject("availableMinutes").put("SATURDAY", 60);
        String body = json.writeValueAsString(request);
        mvc.perform(put("/api/v2/training/context").contentType(MediaType.APPLICATION_JSON).content(body))
                .andExpect(status().isOk()).andExpect(jsonPath("$.revision").value(1));
        mvc.perform(get("/api/v2/training/context")).andExpect(jsonPath("$.availableMinutes.SATURDAY").value(60));
        mvc.perform(put("/api/v2/training/context").contentType(MediaType.APPLICATION_JSON).content(body))
                .andExpect(status().isConflict());
    }

    @Test void emptyDatabaseDoesNotProduceFabricatedTrainingLoad() throws Exception {
        mvc.perform(get("/api/v2/analytics/load").param("from", "2026-09-01").param("to", "2026-09-05"))
                .andExpect(status().isOk()).andExpect(jsonPath("$.availability").value("UNKNOWN"));
        mvc.perform(get("/api/v2/today")).andExpect(status().isOk()).andExpect(jsonPath("$.asOf").value("2026-09-05"));
    }

    @Test void activityProvenanceAndHalfOpenCalendarBoundarySurviveRoundTrip() {
        OffsetDateTime start = OffsetDateTime.parse("2025-01-05T23:00:00Z");
        Activity activity = activities.save(Activity.builder().source("integration").sportType("Ride")
                .externalId(UUID.randomUUID().toString()).name("Measured power")
                .startedAt(start).deviceWatts(false).build());
        assertThat(activities.findById(activity.getId()).orElseThrow().getDeviceWatts()).isFalse();
        assertThat(activities.findByStartedAtBetween(start.minusDays(1), start)).isEmpty();
        assertThat(activities.findByStartedAtBetween(start, start.plusDays(1))).extracting(Activity::getId).contains(activity.getId());
    }

    @Test void feedbackUpsertIsDurableAndIdempotent() {
        Instant at = Instant.parse("2026-09-03T10:00:00Z");
        String key = "execution:" + UUID.randomUUID();
        feedback.save(CoachingFeedback.builder().id(UUID.randomUUID()).sourceKey(key).occurredAt(at).sessionType("ENDURANCE").rpe(5).completed(true).build());
        feedback.save(CoachingFeedback.builder().id(UUID.randomUUID()).sourceKey(key).occurredAt(at).sessionType("ENDURANCE").rpe(8).completed(true).build());
        assertThat(feedback.findBetween(at, at.plusSeconds(1))).hasSize(1).allSatisfy(f -> assertThat(f.getRpe()).isEqualTo(8));
    }

    @Test void databasePreventsParallelUnfinishedJobsOfTheSameType() {
        String jobType = "INTEGRATION_LOCK";
        jdbc.update("INSERT INTO processing_jobs (job_type, mode, stage, status) VALUES (?, 'ALL', 'FETCH_SUMMARY', 'RETRYABLE')", jobType);

        org.assertj.core.api.Assertions.assertThatThrownBy(() -> jdbc.update(
                        "INSERT INTO processing_jobs (job_type, mode, stage, status) VALUES (?, 'ALL', 'FETCH_DETAIL', 'QUEUED')",
                        jobType))
                .isInstanceOf(org.springframework.dao.DataIntegrityViolationException.class);

        jdbc.update("DELETE FROM processing_jobs WHERE job_type = ?", jobType);
    }

    @Test void persistsDashboardPreferencesAsJsonb() {
        UiPreferences saved = uiPreferences.save(UiPreferences.defaults().toBuilder()
                .revision(3)
                .widgets(List.of(DashboardWidget.builder().id("load-main").type("load").order(0).span(6)
                        .settings(java.util.Map.of("range", 42)).build()))
                .build());

        assertThat(saved.getRevision()).isEqualTo(3);
        UiPreferences reloaded = uiPreferences.find().orElseThrow();
        assertThat(reloaded.getWidgets()).singleElement().satisfies(widget -> {
            assertThat(widget.getId()).isEqualTo("load-main");
            assertThat(widget.getSettings()).containsEntry("range", 42);
        });
        assertThat(jdbc.queryForObject("SELECT jsonb_typeof(dashboard_json) FROM ui_preferences", String.class)).isEqualTo("array");
    }

    @Test void storesRideRecordingChunksIdempotentlyAndCascadesWithExecution() {
        UUID plan = jdbc.queryForObject("INSERT INTO training_plans (date) VALUES (DATE '2026-09-24') RETURNING id", UUID.class);
        UUID execution = jdbc.queryForObject("""
                INSERT INTO workout_executions (training_plan_id, workout_name_snapshot, workout_steps_snapshot, started_at, status, start_idempotency_key)
                VALUES (?, 'Próg', '[]'::jsonb, NOW(), 'RUNNING', ?) RETURNING id
                """, UUID.class, plan, "ride-" + UUID.randomUUID());
        Instant start = Instant.parse("2026-09-24T17:00:00Z");
        RideSample first = RideSample.builder().at(start).elapsedMs(0).stepIndex(0).powerWatts(200).heartRateBpm(130).cadenceRpm(90).speedKph(33.3).build();
        RideSample second = RideSample.builder().at(start.plusSeconds(1)).elapsedMs(1000).stepIndex(0).powerWatts(205).build();

        rideRecordings.saveChunk(execution, 1, List.of(second));
        rideRecordings.saveChunk(execution, 0, List.of(first));
        rideRecordings.saveChunk(execution, 0, List.of(first));

        assertThat(rideRecordings.findByExecution(execution)).containsExactly(first, second);
        assertThat(jdbc.queryForObject("SELECT count(*) FROM workout_execution_sample_chunks WHERE execution_id = ?", Integer.class, execution)).isEqualTo(2);
        jdbc.update("DELETE FROM workout_executions WHERE id = ?", execution);
        assertThat(rideRecordings.findByExecution(execution)).isEmpty();
        jdbc.update("DELETE FROM training_plans WHERE id = ?", plan);
    }

    @Test void oneDeviceHoldsTheWorkoutUntilAnotherTakesItOver() {
        UUID plan = jdbc.queryForObject("INSERT INTO training_plans (date) VALUES (DATE '2026-09-24') RETURNING id", UUID.class);
        UUID id = jdbc.queryForObject("""
                INSERT INTO workout_executions (training_plan_id, workout_name_snapshot, workout_steps_snapshot, started_at, status, start_idempotency_key)
                VALUES (?, 'Próg', '[]'::jsonb, NOW(), 'PAUSED', ?) RETURNING id
                """, UUID.class, plan, "claim-" + UUID.randomUUID());
        Instant at = Instant.parse("2026-09-24T17:00:00Z");

        claim(id, "laptop", at, false);
        var beforeTakeover = workoutExecutions.findById(id).orElseThrow();
        claim(id, "phone", at.plusSeconds(5), false);
        assertThat(workoutExecutions.findById(id).orElseThrow().getDeviceId()).isEqualTo("laptop");
        claim(id, "phone", at.plusSeconds(10), true);
        workoutExecutions.save(beforeTakeover.toBuilder().stateVersion(9).build()); // an event read before the takeover, saved after it
        claim(id, "laptop", at.plusSeconds(15), false);

        var held = workoutExecutions.findById(id).orElseThrow();
        assertThat(held.getDeviceId()).isEqualTo("phone");
        assertThat(held.getDeviceName()).isEqualTo("phone name");
        assertThat(held.getDeviceSeenAt()).isEqualTo(at.plusSeconds(10));
        assertThat(held.getStateVersion()).isEqualTo(9);
        jdbc.update("DELETE FROM training_plans WHERE id = ?", plan);
    }

    private void claim(UUID id, String device, Instant at, boolean takeover) {
        transaction.executeWithoutResult(status -> workoutExecutions.claim(id, device, device + " name", at, takeover));
    }

    @Test void formScoresAndWeatherHistoryRoundTrip() throws Exception {
        OffsetDateTime start = OffsetDateTime.parse("2026-05-10T07:00:00Z");
        Activity ride = activities.save(Activity.builder().source("integration").sportType("cycling")
                .externalId(UUID.randomUUID().toString()).name("Form ride").startedAt(start).build());
        long segmentId = 900_000_000L + (long) (Math.random() * 1_000_000);
        segments.saveSegment(Segment.builder().id(segmentId).name("Test climb").distanceM(new java.math.BigDecimal("1000"))
                .createdAt(Instant.now()).updatedAt(Instant.now()).build());
        SegmentEffort effort = segments.saveEffort(SegmentEffort.builder().externalId(segmentId).segmentId(segmentId)
                .activityId(ride.getId()).startedAt(start).sequence(0).elapsedTimeSec(200)
                .distanceM(new java.math.BigDecimal("1000")).createdAt(Instant.now()).updatedAt(Instant.now()).build());

        activityWeather.save(ride.getId(), 52.1, 21.0, new HourlyWeather(List.of(
                new WeatherHour(start.toInstant(), 14.5, 3.0, 270.0))), "test");
        assertThat(activityWeather.findActivityIdsWithWeather()).contains(ride.getId());
        assertThat(activityWeather.findByActivityIds(Set.of(ride.getId())).get(ride.getId()).hours())
                .containsExactly(new WeatherHour(start.toInstant(), 14.5, 3.0, 270.0));

        FormModelRun run = formScores.saveRun(FormModelRun.builder().modelKind(FormModelRun.KIND_DAY_FORM)
                .status("RUNNING").startedAt(Instant.parse("2026-09-04T10:00:00Z")).build());
        LocalDate day = LocalDate.of(2026, 5, 10);
        formScores.replaceScores(run.getId(),
                List.of(new EffortForm(effort.getId(), ride.getId(), segmentId, 4.8, 0.04, null, null)),
                List.of(new ActivityFormScore(ride.getId(), day, 0.03, 0.0, 0.03, 1.4, FormClass.GOOD, 0.5, 4.0, 1)),
                List.of(new DailyFormScore(day, 0.03, 0.0, 0.03, 1.4, FormClass.GOOD, 0.5, 1, 1)));
        formScores.saveRun(run.toBuilder().status("COMPLETED").modelVersion("day-form-1")
                .metrics(Map.of("targets", Map.of("speed", Map.of("trusted", true)))).completedAt(Instant.parse("2026-09-04T10:05:00Z")).build());

        assertThat(formScores.findActivityScore(ride.getId())).get().extracting(ActivityFormScore::formClass).isEqualTo(FormClass.GOOD);
        assertThat(formScores.findEffortForms(ride.getId())).singleElement().extracting(EffortForm::powerResidual).isNull();
        assertThat(formScores.findDailyScores(day, day.plusDays(1))).hasSize(1);
        assertThat(formScores.findLatestCompletedRun(FormModelRun.KIND_DAY_FORM)).get()
                .satisfies(saved -> assertThat(saved.getMetrics()).containsKey("targets"));
        mvc.perform(get("/api/v2/form/activities/{id}", ride.getId())).andExpect(status().isOk())
                .andExpect(jsonPath("$.summary.formClass").value("GOOD"))
                .andExpect(jsonPath("$.efforts[0].segmentName").value("Test climb"));
        mvc.perform(get("/api/v2/form/model")).andExpect(status().isOk()).andExpect(jsonPath("$.enabled").value(false));
        mvc.perform(post("/api/v2/form/jobs")).andExpect(status().isServiceUnavailable());
    }

    @Test void sensorPeriodsOverridesAndRideMetadataRoundTrip() throws Exception {
        Activity ride = activities.save(Activity.builder().source("integration").sportType("cycling")
                .externalId(UUID.randomUUID().toString()).name("Zwift").startedAt(OffsetDateTime.parse("2023-05-10T07:00:00Z"))
                .stravaSportType("VirtualRide").trainer(true).deviceName("Zwift")
                // healthy power: a new period starts a background check, and it marks a ride without streams UNTRUSTED
                .timeStream(java.util.stream.IntStream.range(0, 120).toArray())
                .velocityStream(java.util.stream.IntStream.range(0, 120).mapToDouble(i -> 9.0).toArray())
                .powerStream(java.util.stream.IntStream.range(0, 120).map(i -> 200 + i % 7).toArray()).build());
        assertThat(activities.findById(ride.getId()).orElseThrow().isVirtualRide()).isTrue();

        mvc.perform(post("/api/v2/sensors/periods").contentType(MediaType.APPLICATION_JSON)
                        .content("{\"sensor\":\"POWER\",\"from\":\"2023-01-01\",\"to\":\"2023-12-31\",\"trust\":\"SUSPECT\",\"strict\":true}"))
                .andExpect(status().isCreated()).andExpect(jsonPath("$.status").value("ACTIVE"));
        mvc.perform(get("/api/v2/sensors/periods")).andExpect(status().isOk())
                .andExpect(jsonPath("$[?(@.from == '2023-01-01')].strict").value(true));
        mvc.perform(get("/api/v2/sensors/activities/{id}", ride.getId())).andExpect(status().isOk())
                .andExpect(jsonPath("$.power.trust").value("SUSPECT"));
        mvc.perform(put("/api/v2/sensors/activities/{id}/override", ride.getId()).contentType(MediaType.APPLICATION_JSON)
                        .content("{\"sensor\":\"POWER\",\"trust\":\"UNTRUSTED\"}"))
                .andExpect(status().isOk()).andExpect(jsonPath("$.power.trust").value("UNTRUSTED"))
                .andExpect(jsonPath("$.power.override").value("UNTRUSTED"));
        mvc.perform(post("/api/v2/sensors/periods").contentType(MediaType.APPLICATION_JSON)
                        .content("{\"sensor\":\"POWER\",\"from\":\"2023-01-01\",\"trust\":\"MAYBE\"}"))
                .andExpect(status().isBadRequest());
    }

    @Test void rpeIsRequiredForNewActivitiesAndEditableLater() throws Exception {
        jdbc.update("DELETE FROM feedback_settings");
        mvc.perform(get("/api/v2/activity-feedback/pending")).andExpect(status().isOk())
                .andExpect(jsonPath("$.requiredFrom").value("2026-09-05"));
        Activity ride = activities.save(Activity.builder().source("integration").sportType("strength")
                .externalId(UUID.randomUUID().toString()).name("Gym").startedAt(OffsetDateTime.parse("2026-09-05T06:00:00Z"))
                .movingTimeSec(2700).build());
        mvc.perform(get("/api/v2/activity-feedback/pending")).andExpect(status().isOk())
                .andExpect(jsonPath("$.items[?(@.name == 'Gym')]").exists());
        mvc.perform(get("/api/v2/activities/{id}/feedback", ride.getId())).andExpect(status().isNoContent());
        mvc.perform(put("/api/v2/activities/{id}/feedback", ride.getId()).contentType(MediaType.APPLICATION_JSON)
                        .content("{\"rpe\":6,\"legs\":3}"))
                .andExpect(status().isOk()).andExpect(jsonPath("$.sessionLoad").value(270.0));
        mvc.perform(put("/api/v2/activities/{id}/feedback", ride.getId()).contentType(MediaType.APPLICATION_JSON)
                        .content("{\"rpe\":8}"))
                .andExpect(status().isOk()).andExpect(jsonPath("$.rpe").value(8));
        mvc.perform(get("/api/v2/activity-feedback/pending")).andExpect(status().isOk())
                .andExpect(jsonPath("$.items[?(@.name == 'Gym')]").doesNotExist());
        assertThat(jdbc.queryForObject("SELECT value_numeric FROM daily_metric_values WHERE date = '2026-09-05' "
                + "AND metric_name = 'srpe_load'", Double.class)).isEqualTo(360.0);
        mvc.perform(put("/api/v2/activities/{id}/feedback", ride.getId()).contentType(MediaType.APPLICATION_JSON)
                        .content("{\"rpe\":11}"))
                .andExpect(status().isBadRequest());
    }

    @Test void hrModelRoundTripAndFitnessApi() throws Exception {
        Activity ride = activities.save(Activity.builder().source("integration").sportType("cycling")
                .externalId(UUID.randomUUID().toString()).name("HR ride").startedAt(OffsetDateTime.parse("2026-05-02T07:00:00Z")).build());
        hrModels.replaceAll("hr-model-1", 186.0,
                List.of(new pl.strava.analizator.domain.hrmodel.HrModelDay(LocalDate.of(2026, 5, 2), 40, 0.8, 4, 1.0,
                        128.0, 140.0, null, 170.0, 260.0, 235.0, null)),
                List.of(new pl.strava.analizator.domain.hrmodel.RideCardiacCost(ride.getId(), -2.5,
                        List.of(new pl.strava.analizator.domain.hrmodel.DurabilityBin(0, 1000, -2.0, 40.0)))));
        mvc.perform(get("/api/v2/fitness/hr-model").param("from", "2026-01-01").param("to", "2026-06-01"))
                .andExpect(status().isOk()).andExpect(jsonPath("$.days[0].powerAt80HrMax").value(235.0))
                .andExpect(jsonPath("$.hrMax").value(186.0));
        mvc.perform(get("/api/v2/fitness/activities/{id}", ride.getId())).andExpect(status().isOk())
                .andExpect(jsonPath("$.residualBpm").value(-2.5)).andExpect(jsonPath("$.durability[0].toKj").value(1000));
        mvc.perform(get("/api/v2/fitness/state/latest")).andExpect(status().isNoContent());
        mvc.perform(get("/api/v2/fitness/blocks")).andExpect(status().isOk()).andExpect(jsonPath("$.blockDays").value(42));
        mvc.perform(get("/api/v2/fitness/forecast")).andExpect(status().isNoContent());
    }
}
