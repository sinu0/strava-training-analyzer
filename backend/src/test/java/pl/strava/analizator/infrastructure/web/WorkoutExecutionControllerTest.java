package pl.strava.analizator.infrastructure.web;

import static org.hamcrest.Matchers.hasSize;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.time.Clock;
import java.time.Instant;
import java.util.List;
import java.util.UUID;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.WebMvcTest;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;

import pl.strava.analizator.application.NotFoundException;
import pl.strava.analizator.application.WorkoutActivityMatchingService;
import pl.strava.analizator.application.WorkoutExecutionService;
import pl.strava.analizator.application.RideRecordingNotFoundException;
import pl.strava.analizator.application.RideRecordingService;
import pl.strava.analizator.application.WorkoutExportService;
import pl.strava.analizator.domain.model.WorkoutDeliveryCapability;
import pl.strava.analizator.domain.model.WorkoutExecution;
import pl.strava.analizator.domain.model.WorkoutExecutionStatus;
import pl.strava.analizator.domain.model.WorkoutStep;
import pl.strava.analizator.infrastructure.config.SecurityConfig;

@WebMvcTest(WorkoutExecutionController.class)
@Import(SecurityConfig.class)
class WorkoutExecutionControllerTest {
    @Autowired MockMvc mockMvc;
    @MockitoBean WorkoutExecutionService executionService;
    @MockitoBean WorkoutActivityMatchingService matchingService;
    @MockitoBean WorkoutExportService exportService;
    @MockitoBean RideRecordingService recordingService;
    @MockitoBean pl.strava.analizator.application.WorkoutTemplateService templateService;
    @MockitoBean Clock clock;

    @Test
    void startContractIsIdempotencyKeyBasedAndReturnsSnapshot() throws Exception {
        UUID planId = UUID.randomUUID();
        Instant at = Instant.parse("2026-09-03T18:00:00Z");
        WorkoutExecution execution = execution(planId, at);
        when(executionService.start(eq(planId), eq("start-1"), eq(at), eq("ON_DEVICE")))
                .thenReturn(execution);

        mockMvc.perform(post("/api/v2/workouts/scheduled/{id}/executions/start", planId)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"idempotencyKey":"start-1","occurredAt":"2026-09-03T18:00:00Z","deliveryMethod":"ON_DEVICE"}
                                """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("RUNNING"))
                .andExpect(jsonPath("$.stepsSnapshot", hasSize(1)))
                .andExpect(jsonPath("$.ftpWatts").value(280));
    }

    @Test
    void rideCandidatesAndManualLinkContract() throws Exception {
        UUID planId = UUID.randomUUID();
        UUID rideId = UUID.randomUUID();
        when(matchingService.rideCandidates(planId)).thenReturn(List.of(pl.strava.analizator.domain.model.Activity.builder()
                .id(rideId).name("Ride").sportType("Ride").elapsedTimeSec(3600)
                .startedAt(java.time.OffsetDateTime.parse("2026-09-03T18:00:00Z")).build()));

        mockMvc.perform(get("/api/v2/workouts/scheduled/{id}/ride-candidates", planId))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].id").value(rideId.toString()))
                .andExpect(jsonPath("$[0].elapsedTimeSec").value(3600));
        mockMvc.perform(post("/api/v2/workouts/scheduled/{id}/link", planId)
                        .contentType(MediaType.APPLICATION_JSON).content("{\"activityId\":\"" + rideId + "\"}"))
                .andExpect(status().isNoContent());
        org.mockito.Mockito.verify(matchingService).linkManually(planId, rideId);
    }

    @Test
    void manualLinkErrorsMapToHttpStatuses() throws Exception {
        UUID planId = UUID.randomUUID();
        UUID rideId = UUID.randomUUID();
        String body = "{\"activityId\":\"" + rideId + "\"}";
        org.mockito.Mockito.doThrow(new NotFoundException("x")).when(matchingService).linkManually(planId, rideId);
        mockMvc.perform(post("/api/v2/workouts/scheduled/{id}/link", planId).contentType(MediaType.APPLICATION_JSON).content(body))
                .andExpect(status().isNotFound());
        org.mockito.Mockito.doThrow(new IllegalStateException("x")).when(matchingService).linkManually(planId, rideId);
        mockMvc.perform(post("/api/v2/workouts/scheduled/{id}/link", planId).contentType(MediaType.APPLICATION_JSON).content(body))
                .andExpect(status().isConflict());
        org.mockito.Mockito.doThrow(new IllegalArgumentException("x")).when(matchingService).linkManually(planId, rideId);
        mockMvc.perform(post("/api/v2/workouts/scheduled/{id}/link", planId).contentType(MediaType.APPLICATION_JSON).content(body))
                .andExpect(status().isBadRequest());
        mockMvc.perform(post("/api/v2/workouts/scheduled/{id}/link", planId).contentType(MediaType.APPLICATION_JSON).content("{}"))
                .andExpect(status().isBadRequest());
    }

    @Test
    void noActiveExecutionUsesNoContentInsteadOfFakeState() throws Exception {
        when(executionService.active()).thenReturn(null);
        mockMvc.perform(get("/api/v2/workouts/executions/active"))
                .andExpect(status().isNoContent());
    }

    @Test
    void claimAnswersWithTheDeviceThatHoldsTheWorkout() throws Exception {
        Instant at = Instant.parse("2026-09-03T18:00:00Z");
        WorkoutExecution held = execution(UUID.randomUUID(), at).toBuilder().deviceId("d-2").deviceName("Windows · Chrome").deviceSeenAt(at).build();
        when(executionService.claim(held.getId(), "d-1", "Android · Chrome", false)).thenReturn(held);
        mockMvc.perform(post("/api/v2/workouts/executions/{id}/claim", held.getId()).contentType(MediaType.APPLICATION_JSON)
                        .content("{\"deviceId\":\"d-1\",\"deviceName\":\"Android · Chrome\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.deviceId").value("d-2"))
                .andExpect(jsonPath("$.deviceName").value("Windows · Chrome"))
                .andExpect(jsonPath("$.deviceSeenAt").value("2026-09-03T18:00:00Z"));
    }

    @Test
    void scheduledFitExportHasDownloadContract() throws Exception {
        UUID planId = UUID.randomUUID();
        when(exportService.exportScheduledAsFit(planId)).thenReturn(new byte[]{1, 2, 3});
        mockMvc.perform(get("/api/v2/workouts/scheduled/{id}/export/fit", planId))
                .andExpect(status().isOk())
                .andExpect(header().string("Content-Disposition", "attachment; filename=\"scheduled-workout.fit\""))
                .andExpect(header().string("Content-Type", MediaType.APPLICATION_OCTET_STREAM_VALUE));
    }

    @Test
    void recordedSamplesAreAcceptedAsIdempotentChunks() throws Exception {
        UUID executionId = UUID.randomUUID();
        mockMvc.perform(post("/api/v2/workouts/executions/{id}/samples", executionId)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"chunkIndex":2,"samples":[{"atMs":1700000000000,"elapsedMs":120000,"stepIndex":1,"powerWatts":250,"heartRateBpm":150,"cadenceRpm":90,"speedKph":35.5}]}
                                """))
                .andExpect(status().isNoContent());
        org.mockito.Mockito.verify(recordingService).saveChunk(eq(executionId), eq(2),
                org.mockito.ArgumentMatchers.argThat(samples -> samples.size() == 1 && samples.get(0).getPowerWatts() == 250));
    }

    @Test
    void recordedRideDownloadsAsFitOrIsNotFound() throws Exception {
        UUID executionId = UUID.randomUUID();
        when(recordingService.exportActivityFit(executionId)).thenReturn(new byte[] {1, 2, 3});
        mockMvc.perform(get("/api/v2/workouts/executions/{id}/export/activity.fit", executionId))
                .andExpect(status().isOk())
                .andExpect(header().string("Content-Disposition", "attachment; filename=\"trainer-ride-" + executionId + ".fit\""))
                .andExpect(header().string("Content-Type", MediaType.APPLICATION_OCTET_STREAM_VALUE));

        UUID missing = UUID.randomUUID();
        when(recordingService.exportActivityFit(missing)).thenThrow(new RideRecordingNotFoundException("Ten trening nie ma nagrania z aplikacji"));
        mockMvc.perform(get("/api/v2/workouts/executions/{id}/export/activity.fit", missing))
                .andExpect(status().isNotFound());
    }

    @Test
    void missingExecutionIsNotFound() throws Exception {
        UUID missing = UUID.randomUUID();
        when(executionService.get(missing)).thenThrow(new NotFoundException("Workout execution not found: " + missing));
        mockMvc.perform(get("/api/v2/workouts/executions/{id}", missing))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.status").value(404));
    }

    @Test
    void capabilitiesExplicitlyExposeUnavailableGarmin() throws Exception {
        when(exportService.deliveryCapabilities()).thenReturn(List.of(
                new WorkoutDeliveryCapability("DOWNLOAD_FIT", "AVAILABLE", null),
                new WorkoutDeliveryCapability("GARMIN", "UNAVAILABLE", "Wymaga programu")));
        mockMvc.perform(get("/api/v2/workouts/delivery-capabilities"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[1].method").value("GARMIN"))
                .andExpect(jsonPath("$[1].status").value("UNAVAILABLE"));
    }

    private WorkoutExecution execution(UUID planId, Instant at) {
        return WorkoutExecution.builder().id(UUID.randomUUID()).scheduledWorkoutId(planId)
                .workoutNameSnapshot("Test").stepsSnapshot(List.of(
                        WorkoutStep.builder().type("steady").durationSec(60).build()))
                .ftpWatts(280).startedAt(at).status(WorkoutExecutionStatus.RUNNING)
                .runningSince(at).skippedStepIndexes(List.of()).repeatedStepIndexes(List.of())
                .activityMatchStatus("PENDING").complianceStatus("UNKNOWN")
                .complianceAlgorithmVersion("workout-compliance-v1")
                .deliveryMethod("ON_DEVICE").createdAt(at).updatedAt(at).build();
    }

    @Test
    void importZwoReturnsCreatedTemplateAndBadFileIs400() throws Exception {
        var file = new org.springframework.mock.web.MockMultipartFile("file", "w.zwo", "application/xml", "<x/>".getBytes());
        when(templateService.importZwo(org.mockito.ArgumentMatchers.any())).thenReturn(
                pl.strava.analizator.application.dto.WorkoutTemplateDto.builder().name("Imported").build())
                .thenThrow(new IllegalArgumentException("The file has no workout steps."));

        mockMvc.perform(org.springframework.test.web.servlet.request.MockMvcRequestBuilders.multipart("/api/v2/workouts/templates/import").file(file))
                .andExpect(status().isCreated()).andExpect(jsonPath("$.name").value("Imported"));
        mockMvc.perform(org.springframework.test.web.servlet.request.MockMvcRequestBuilders.multipart("/api/v2/workouts/templates/import").file(file))
                .andExpect(status().isBadRequest()).andExpect(jsonPath("$.message").value("The file has no workout steps."));
    }
}
