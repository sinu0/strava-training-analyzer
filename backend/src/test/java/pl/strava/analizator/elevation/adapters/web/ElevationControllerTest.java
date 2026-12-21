package pl.strava.analizator.elevation.adapters.web;

import static org.mockito.ArgumentMatchers.anyList;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.util.Arrays;

import org.hamcrest.Matchers;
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
import pl.strava.analizator.elevation.application.ElevationService;

@WebMvcTest(ElevationController.class)
@Import({GlobalExceptionHandler.class, ElevationControllerTest.TestSecurityConfig.class})
class ElevationControllerTest {

    @Autowired
    private MockMvc mockMvc;

    @MockitoBean
    private ElevationService service;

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
    void returnsElevationsWithNullsForMissingData() throws Exception {
        when(service.lookup(anyList())).thenReturn(Arrays.asList(214.0, null));

        mockMvc.perform(post("/api/v2/elevation")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"points\":[[50.06,19.94],[50.07,19.95]]}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.elevations.length()").value(2))
                .andExpect(jsonPath("$.elevations[0]").value(214.0))
                .andExpect(jsonPath("$.elevations[1]").value(Matchers.nullValue()));
    }

    @Test
    void invalidPointsAreBadRequest() throws Exception {
        when(service.lookup(anyList())).thenThrow(new IllegalArgumentException("Latitude out of range"));

        mockMvc.perform(post("/api/v2/elevation")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"points\":[[95,0]]}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value("Latitude out of range"));
    }
}
