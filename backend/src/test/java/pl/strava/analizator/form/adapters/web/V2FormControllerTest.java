package pl.strava.analizator.form.adapters.web;

import pl.strava.analizator.infrastructure.web.GlobalExceptionHandler;

import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.time.LocalDate;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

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

import pl.strava.analizator.form.application.dto.ActivityFormDto;
import pl.strava.analizator.form.application.dto.ActivityFormSummaryDto;
import pl.strava.analizator.form.application.dto.DailyFormDto;
import pl.strava.analizator.form.application.dto.FormHistoryDto;
import pl.strava.analizator.form.application.dto.FormModelStatusDto;
import pl.strava.analizator.form.application.FormModelDisabledException;
import pl.strava.analizator.form.application.FormModelJobService;
import pl.strava.analizator.form.application.FormScoreService;
import pl.strava.analizator.domain.model.ProcessingJob;

@WebMvcTest(V2FormController.class)
@Import({GlobalExceptionHandler.class, V2FormControllerTest.TestSecurityConfig.class})
class V2FormControllerTest {

    @Autowired
    private MockMvc mockMvc;

    @MockitoBean
    private FormScoreService formScoreService;

    @MockitoBean
    private FormModelJobService formModelJobService;

    @TestConfiguration
    static class TestSecurityConfig {
        @Bean
        SecurityFilterChain testSecurityFilterChain(HttpSecurity http) throws Exception {
            http.csrf(csrf -> csrf.disable())
                    .authorizeHttpRequests(auth -> auth.anyRequest().permitAll());
            return http.build();
        }
    }

    @Test
    void returnsModelCard() throws Exception {
        when(formScoreService.status()).thenReturn(FormModelStatusDto.builder().enabled(true).status("COMPLETED")
                .modelVersion("day-form-1").build());

        mockMvc.perform(get("/api/v2/form/model"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.enabled").value(true))
                .andExpect(jsonPath("$.modelVersion").value("day-form-1"));
    }

    @Test
    void returnsHistoryForRange() throws Exception {
        LocalDate from = LocalDate.of(2026, 1, 1);
        LocalDate to = LocalDate.of(2026, 2, 1);
        when(formScoreService.history(from, to)).thenReturn(FormHistoryDto.builder().from(from).to(to)
                .days(List.of(DailyFormDto.builder().date(from).formClass("GOOD").formIndexPct(3.0).zScore(1.4).build())).build());

        mockMvc.perform(get("/api/v2/form/history").param("from", "2026-01-01").param("to", "2026-02-01"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.days[0].formClass").value("GOOD"))
                .andExpect(jsonPath("$.days[0].formIndexPct").value(3.0))
                .andExpect(jsonPath("$.days[0].zScore").value(1.4))
                .andExpect(jsonPath("$.days[0].zscore").doesNotExist());
    }

    @Test
    void rejectsInvertedRange() throws Exception {
        mockMvc.perform(get("/api/v2/form/history").param("from", "2026-02-01").param("to", "2026-01-01"))
                .andExpect(status().isBadRequest());
    }

    @Test
    void activityWithoutScoreIsNoContent() throws Exception {
        UUID id = UUID.randomUUID();
        when(formScoreService.activity(id)).thenReturn(Optional.empty());

        mockMvc.perform(get("/api/v2/form/activities/{id}", id)).andExpect(status().isNoContent());
    }

    @Test
    void returnsActivityBreakdown() throws Exception {
        UUID id = UUID.randomUUID();
        when(formScoreService.activity(id)).thenReturn(Optional.of(ActivityFormDto.builder()
                .summary(ActivityFormSummaryDto.builder().activityId(id).formClass("BAD").build()).build()));

        mockMvc.perform(get("/api/v2/form/activities/{id}", id))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.summary.formClass").value("BAD"));
    }

    @Test
    void startsTrainingJob() throws Exception {
        when(formModelJobService.create()).thenReturn(ProcessingJob.builder().id(UUID.randomUUID())
                .jobType("FORM_MODEL").status("QUEUED").build());

        mockMvc.perform(post("/api/v2/form/jobs"))
                .andExpect(status().isAccepted())
                .andExpect(jsonPath("$.jobType").value("FORM_MODEL"));
    }

    @Test
    void trainingWhileDisabledIsServiceUnavailable() throws Exception {
        when(formModelJobService.create()).thenThrow(new FormModelDisabledException());

        mockMvc.perform(post("/api/v2/form/jobs")).andExpect(status().isServiceUnavailable());
    }
}
