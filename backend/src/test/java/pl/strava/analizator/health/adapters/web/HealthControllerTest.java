package pl.strava.analizator.health.adapters.web;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.time.Clock;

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

import pl.strava.analizator.health.application.HealthService;
import pl.strava.analizator.infrastructure.web.GlobalExceptionHandler;

@WebMvcTest(HealthController.class)
@Import({GlobalExceptionHandler.class, HealthControllerTest.TestConfig.class})
class HealthControllerTest {

    @Autowired
    private MockMvc mockMvc;

    @MockitoBean
    private HealthService healthService;

    @TestConfiguration
    static class TestConfig {
        @Bean
        SecurityFilterChain testSecurityFilterChain(HttpSecurity http) throws Exception {
            http.csrf(csrf -> csrf.disable()).authorizeHttpRequests(auth -> auth.anyRequest().permitAll());
            return http.build();
        }

        @Bean
        Clock clock() {
            return Clock.systemDefaultZone();
        }
    }

    @Test
    void aZeroRestingHrIsRejected() throws Exception {
        mockMvc.perform(put("/api/health/metrics").contentType(MediaType.APPLICATION_JSON).content("{\"restingHrBpm\":0}"))
                .andExpect(status().isBadRequest());
    }

    @Test
    void aPlausibleMorningEntryIsSaved() throws Exception {
        mockMvc.perform(put("/api/health/metrics").contentType(MediaType.APPLICATION_JSON)
                        .content("{\"restingHrBpm\":48,\"sleepScore\":82}"))
                .andExpect(status().is2xxSuccessful());
    }
}
