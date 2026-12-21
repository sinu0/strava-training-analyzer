package pl.strava.analizator.quality.adapters.web;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.time.LocalDate;
import java.util.List;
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

import pl.strava.analizator.quality.application.dto.SensorPeriodDto;
import pl.strava.analizator.quality.application.SensorSettingsService;
import pl.strava.analizator.infrastructure.web.GlobalExceptionHandler;

@WebMvcTest(V2SensorController.class)
@Import({GlobalExceptionHandler.class, V2SensorControllerTest.TestSecurityConfig.class})
class V2SensorControllerTest {

    @Autowired
    private MockMvc mockMvc;

    @MockitoBean
    private SensorSettingsService service;

    @TestConfiguration
    static class TestSecurityConfig {
        @Bean
        SecurityFilterChain testSecurityFilterChain(HttpSecurity http) throws Exception {
            http.csrf(csrf -> csrf.disable()).authorizeHttpRequests(auth -> auth.anyRequest().permitAll());
            return http.build();
        }
    }

    @Test
    void listsPeriods() throws Exception {
        when(service.periods()).thenReturn(List.of(SensorPeriodDto.builder().sensor("POWER")
                .from(LocalDate.of(2025, 6, 22)).trust("TRUSTED").status("ACTIVE").build()));

        mockMvc.perform(get("/api/v2/sensors/periods"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].trust").value("TRUSTED"))
                .andExpect(jsonPath("$[0].from").value("2025-06-22"));
    }

    @Test
    void createsPeriod() throws Exception {
        when(service.create(any())).thenReturn(SensorPeriodDto.builder().id(UUID.randomUUID()).sensor("POWER")
                .trust("SUSPECT").status("ACTIVE").build());

        mockMvc.perform(post("/api/v2/sensors/periods").contentType(MediaType.APPLICATION_JSON)
                        .content("{\"sensor\":\"POWER\",\"from\":\"2023-01-01\",\"to\":\"2023-12-31\",\"trust\":\"SUSPECT\",\"strict\":true}"))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.trust").value("SUSPECT"));
    }

    @Test
    void invalidPeriodIsBadRequest() throws Exception {
        when(service.create(any())).thenThrow(new IllegalArgumentException("Unsupported trust: MAYBE"));

        mockMvc.perform(post("/api/v2/sensors/periods").contentType(MediaType.APPLICATION_JSON)
                        .content("{\"sensor\":\"POWER\",\"from\":\"2023-01-01\",\"trust\":\"MAYBE\"}"))
                .andExpect(status().isBadRequest());
    }

    @Test
    void confirmsProposal() throws Exception {
        UUID id = UUID.randomUUID();
        when(service.updateStatus(id, "ACTIVE")).thenReturn(SensorPeriodDto.builder().id(id).status("ACTIVE").build());

        mockMvc.perform(put("/api/v2/sensors/periods/{id}/status", id).contentType(MediaType.APPLICATION_JSON)
                        .content("{\"status\":\"ACTIVE\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("ACTIVE"));
    }

    @Test
    void deletesPeriod() throws Exception {
        UUID id = UUID.randomUUID();

        mockMvc.perform(delete("/api/v2/sensors/periods/{id}", id)).andExpect(status().isNoContent());

        verify(service).delete(id);
    }

    @Test
    void setsRideOverride() throws Exception {
        UUID id = UUID.randomUUID();

        mockMvc.perform(put("/api/v2/sensors/activities/{id}/override", id).contentType(MediaType.APPLICATION_JSON)
                        .content("{\"sensor\":\"POWER\",\"trust\":\"UNTRUSTED\"}"))
                .andExpect(status().isOk());

        verify(service).setOverride(eq(id), any());
    }
}
