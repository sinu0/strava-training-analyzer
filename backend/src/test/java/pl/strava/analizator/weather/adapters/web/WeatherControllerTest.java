package pl.strava.analizator.weather.adapters.web;

import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.util.List;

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

import pl.strava.analizator.weather.application.dto.WeatherDto;
import pl.strava.analizator.weather.application.WeatherCacheService;
import pl.strava.analizator.weather.application.WeatherService;

@WebMvcTest(WeatherController.class)
@Import(WeatherControllerTest.TestSecurityConfig.class)
class WeatherControllerTest {

    @Autowired private MockMvc mockMvc;
    @MockitoBean private WeatherService weatherService;
    @MockitoBean private WeatherCacheService cacheService;

    @TestConfiguration
    static class TestSecurityConfig {
        @Bean
        SecurityFilterChain testSecurityFilterChain(HttpSecurity http) throws Exception {
            http.csrf(csrf -> csrf.disable()).authorizeHttpRequests(auth -> auth.anyRequest().permitAll());
            return http.build();
        }
    }

    @Test
    void currentWeatherKeepsTheJsonFieldNames() throws Exception {
        when(weatherService.getCurrentWeather(50.06, 19.94)).thenReturn(WeatherDto.builder()
                .temperature(18.2).windSpeed(16.0).precipitation(0.0).weatherCode(1)
                .weatherDescription("Przeważnie bezchmurnie").outdoorScore(92).warnings(List.of("x")).build());

        mockMvc.perform(get("/api/weather/current"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.temperature").value(18.2))
                .andExpect(jsonPath("$.windSpeed").value(16.0))
                .andExpect(jsonPath("$.outdoorScore").value(92))
                .andExpect(jsonPath("$.weatherDescription").value("Przeważnie bezchmurnie"));
    }

    @Test
    void unavailableWeatherSerialisesNumbersAsNull() throws Exception {
        when(weatherService.getCurrentWeather(50.06, 19.94)).thenReturn(WeatherDto.unavailable());

        mockMvc.perform(get("/api/weather/current"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.temperature").doesNotExist())
                .andExpect(jsonPath("$.outdoorScore").doesNotExist())
                .andExpect(jsonPath("$.warnings[0]").value("Nie udało się pobrać danych pogodowych"));
    }

    @Test
    void refreshAllDelegatesToTheCacheService() throws Exception {
        mockMvc.perform(post("/api/weather/gradient/refresh-all")).andExpect(status().isOk());

        verify(cacheService).refreshAll();
    }
}
