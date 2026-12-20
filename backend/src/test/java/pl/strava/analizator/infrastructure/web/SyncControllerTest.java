package pl.strava.analizator.infrastructure.web;

import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.time.Instant;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.WebMvcTest;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Import;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;

import pl.strava.analizator.application.dto.SyncStatus;
import pl.strava.analizator.application.ActivityRecalculationService;
import pl.strava.analizator.application.DailyMetricsService;
import pl.strava.analizator.application.StravaRepairService;
import pl.strava.analizator.application.StravaSyncService;

@WebMvcTest(SyncController.class)
@Import(SyncControllerTest.TestSecurityConfig.class)
class SyncControllerTest {

    @Autowired
    private MockMvc mockMvc;

    @MockitoBean
    private StravaSyncService syncService;

    @MockitoBean
    private StravaRepairService repairService;

    @MockitoBean
    private DailyMetricsService dailyMetricsService;

    @MockitoBean
    private ActivityRecalculationService recalculationService;

    @TestConfiguration
    static class TestSecurityConfig {
        @Bean
        public SecurityFilterChain testSecurityFilterChain(HttpSecurity http) throws Exception {
            http.csrf(csrf -> csrf.disable())
                    .authorizeHttpRequests(auth -> auth.anyRequest().permitAll());
            return http.build();
        }
    }

    @Test
    void fullSyncReturns202() throws Exception {
        SyncStatus status = new SyncStatus(
                "completed", Instant.now(), 50, 2, null);
        when(syncService.syncFull()).thenReturn(status);

        mockMvc.perform(post("/api/sync/strava/full"))
                .andExpect(status().isAccepted())
                .andExpect(jsonPath("$.status").value("completed"))
                .andExpect(jsonPath("$.imported").value(50));
    }

    @Test
    void recentSyncReturns202() throws Exception {
        SyncStatus status = new SyncStatus(
                "completed", Instant.now(), 5, 0, null);
        when(syncService.syncRecent()).thenReturn(status);

        mockMvc.perform(post("/api/sync/strava/recent"))
                .andExpect(status().isAccepted())
                .andExpect(jsonPath("$.status").value("completed"));
    }

    @Test
    void photoSyncReturns202() throws Exception {
        SyncStatus status = new SyncStatus(
                "completed", Instant.now(), 12, 4, null);
        when(repairService.syncActivityPhotos()).thenReturn(status);

        mockMvc.perform(post("/api/sync/strava/photos"))
                .andExpect(status().isAccepted())
                .andExpect(jsonPath("$.status").value("completed"))
                .andExpect(jsonPath("$.imported").value(12))
                .andExpect(jsonPath("$.skipped").value(4));
    }

    @Test
    void syncStatusReturnsCurrentStatus() throws Exception {
        SyncStatus status = new SyncStatus(
                "idle", null, 0, 0, null);
        when(syncService.getLastSyncStatus()).thenReturn(status);

        mockMvc.perform(get("/api/sync/status"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("idle"));
    }

    @Test
    void syncStatusKeepsItsJsonShape() throws Exception {
        when(syncService.getLastSyncStatus()).thenReturn(new SyncStatus("rate_limited",
                Instant.parse("2026-12-20T10:00:00Z"), 3, 1, Instant.parse("2026-12-20T10:15:00Z")));

        mockMvc.perform(get("/api/sync/status"))
                .andExpect(status().isOk())
                .andExpect(content().json("""
                        {"status":"rate_limited","lastSyncAt":"2026-12-20T10:00:00Z","imported":3,"skipped":1,
                         "rateLimitResetsAt":"2026-12-20T10:15:00Z"}""", true));
    }
}
