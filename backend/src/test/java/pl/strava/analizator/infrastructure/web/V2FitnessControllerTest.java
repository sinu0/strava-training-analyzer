package pl.strava.analizator.infrastructure.web;

import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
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

import pl.strava.analizator.application.dto.ForecastDto;
import pl.strava.analizator.application.dto.HrModelHistoryDto;
import pl.strava.analizator.application.dto.TrainingBlocksDto;
import pl.strava.analizator.application.dto.TrainingStateDto;
import pl.strava.analizator.application.fitness.FitnessService;
import pl.strava.analizator.application.fitness.TrainingBlocksService;
import pl.strava.analizator.application.fitness.TrainingStateService;

@WebMvcTest(V2FitnessController.class)
@Import({GlobalExceptionHandler.class, V2FitnessControllerTest.TestSecurityConfig.class})
class V2FitnessControllerTest {

    @Autowired
    private MockMvc mockMvc;

    @MockitoBean private FitnessService fitnessService;
    @MockitoBean private TrainingStateService trainingStateService;
    @MockitoBean private TrainingBlocksService trainingBlocksService;

    @TestConfiguration
    static class TestSecurityConfig {
        @Bean
        SecurityFilterChain testSecurityFilterChain(HttpSecurity http) throws Exception {
            http.csrf(csrf -> csrf.disable()).authorizeHttpRequests(auth -> auth.anyRequest().permitAll());
            return http.build();
        }
    }

    @Test
    void hrModelHistory() throws Exception {
        when(fitnessService.history(LocalDate.of(2026, 1, 1), LocalDate.of(2026, 2, 1)))
                .thenReturn(HrModelHistoryDto.builder().modelVersion("hr-model-5").hrMax(186.0).build());

        mockMvc.perform(get("/api/v2/fitness/hr-model").param("from", "2026-01-01").param("to", "2026-02-01"))
                .andExpect(status().isOk()).andExpect(jsonPath("$.hrMax").value(186.0));
        mockMvc.perform(get("/api/v2/fitness/hr-model").param("from", "2026-02-01").param("to", "2026-01-01"))
                .andExpect(status().isBadRequest());
    }

    @Test
    void latestStateAndForecastMayBeEmpty() throws Exception {
        when(trainingStateService.latest()).thenReturn(Optional.empty());
        when(fitnessService.forecast()).thenReturn(Optional.empty());

        mockMvc.perform(get("/api/v2/fitness/state/latest")).andExpect(status().isNoContent());
        mockMvc.perform(get("/api/v2/fitness/forecast")).andExpect(status().isNoContent());
    }

    @Test
    void stateForecastAndBlocks() throws Exception {
        when(trainingStateService.latest()).thenReturn(Optional.of(TrainingStateDto.builder().date(LocalDate.of(2026, 9, 6))
                .state("POSITIVE_ADAPTATION").rawState("POSITIVE_ADAPTATION").build()));
        when(trainingStateService.range(null, null)).thenReturn(List.of());
        when(fitnessService.forecast()).thenReturn(Optional.of(ForecastDto.builder().trusted(false).champion("mean").build()));
        when(trainingBlocksService.blocks()).thenReturn(TrainingBlocksDto.builder().blockDays(42).minBlocks(6).build());
        when(fitnessService.ride(UUID.fromString("33333333-3333-3333-3333-333333333333"))).thenReturn(Optional.empty());

        mockMvc.perform(get("/api/v2/fitness/state/latest")).andExpect(jsonPath("$.state").value("POSITIVE_ADAPTATION"));
        mockMvc.perform(get("/api/v2/fitness/state")).andExpect(status().isOk());
        mockMvc.perform(get("/api/v2/fitness/forecast")).andExpect(jsonPath("$.trusted").value(false));
        mockMvc.perform(get("/api/v2/fitness/blocks")).andExpect(jsonPath("$.blockDays").value(42));
        mockMvc.perform(get("/api/v2/fitness/activities/33333333-3333-3333-3333-333333333333")).andExpect(status().isNoContent());
    }
}
