package pl.strava.analizator.feedback.adapters.web;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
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
import org.springframework.http.MediaType;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;

import pl.strava.analizator.infrastructure.web.GlobalExceptionHandler;
import pl.strava.analizator.feedback.application.dto.ActivityFeedbackDto;
import pl.strava.analizator.feedback.application.dto.PendingFeedbackDto;
import pl.strava.analizator.feedback.application.dto.PendingFeedbackListDto;
import pl.strava.analizator.feedback.application.ActivityFeedbackService;

@WebMvcTest(V2ActivityFeedbackController.class)
@Import({GlobalExceptionHandler.class, V2ActivityFeedbackControllerTest.TestSecurityConfig.class})
class V2ActivityFeedbackControllerTest {

    @Autowired
    private MockMvc mockMvc;

    @MockitoBean
    private ActivityFeedbackService service;

    @TestConfiguration
    static class TestSecurityConfig {
        @Bean
        SecurityFilterChain testSecurityFilterChain(HttpSecurity http) throws Exception {
            http.csrf(csrf -> csrf.disable()).authorizeHttpRequests(auth -> auth.anyRequest().permitAll());
            return http.build();
        }
    }

    @Test
    void listsPendingActivities() throws Exception {
        UUID id = UUID.randomUUID();
        when(service.pending()).thenReturn(PendingFeedbackListDto.builder().requiredFrom(LocalDate.of(2026, 9, 26))
                .items(List.of(PendingFeedbackDto.builder().activityId(id).name("Morning Ride").build())).build());

        mockMvc.perform(get("/api/v2/activity-feedback/pending"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.requiredFrom").value("2026-09-26"))
                .andExpect(jsonPath("$.items[0].name").value("Morning Ride"));
    }

    @Test
    void missingFeedbackIsNoContent() throws Exception {
        UUID id = UUID.randomUUID();
        when(service.get(id)).thenReturn(Optional.empty());

        mockMvc.perform(get("/api/v2/activities/{id}/feedback", id)).andExpect(status().isNoContent());
    }

    @Test
    void savesFeedback() throws Exception {
        UUID id = UUID.randomUUID();
        when(service.save(eq(id), any())).thenReturn(ActivityFeedbackDto.builder().activityId(id).rpe(6).build());

        mockMvc.perform(put("/api/v2/activities/{id}/feedback", id).contentType(MediaType.APPLICATION_JSON)
                        .content("{\"rpe\":6,\"legs\":4}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.rpe").value(6));
    }

    @Test
    void invalidRatingIsBadRequest() throws Exception {
        UUID id = UUID.randomUUID();
        when(service.save(eq(id), any())).thenThrow(new IllegalArgumentException("RPE must be between 1 and 10"));

        mockMvc.perform(put("/api/v2/activities/{id}/feedback", id).contentType(MediaType.APPLICATION_JSON)
                        .content("{\"rpe\":12}"))
                .andExpect(status().isBadRequest());
    }
}
