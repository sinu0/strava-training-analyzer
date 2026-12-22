package pl.strava.analizator.ai.adapters.web;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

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

import pl.strava.analizator.ai.application.AiProviderConfigService;
import pl.strava.analizator.ai.application.dto.AiConnectionCheckDto;
import pl.strava.analizator.ai.application.dto.AiProviderDto;
import pl.strava.analizator.ai.domain.AiConnectionCheck;
import pl.strava.analizator.infrastructure.web.GlobalExceptionHandler;

@WebMvcTest(AiProviderController.class)
@Import({GlobalExceptionHandler.class, AiProviderControllerTest.TestSecurityConfig.class})
class AiProviderControllerTest {

    @Autowired
    private MockMvc mockMvc;

    @MockitoBean
    private AiProviderConfigService service;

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
    void savesAndNeverReturnsTheKey() throws Exception {
        when(service.save(any())).thenReturn(new AiProviderDto("https://api.example.com/v1", "model-1", true, false));

        mockMvc.perform(put("/api/v2/ai/provider")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"baseUrl\":\"https://api.example.com/v1\",\"model\":\"model-1\",\"apiKey\":\"key-1\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.apiKeySaved").value(true))
                .andExpect(jsonPath("$.apiKey").doesNotExist());
    }

    @Test
    void rejectsWrongAddress() throws Exception {
        when(service.save(any())).thenThrow(new IllegalArgumentException("Invalid AI provider address"));

        mockMvc.perform(put("/api/v2/ai/provider").contentType(MediaType.APPLICATION_JSON).content("{}"))
                .andExpect(status().isBadRequest());
    }

    @Test
    void readsAndChecks() throws Exception {
        when(service.get()).thenReturn(new AiProviderDto());
        when(service.check()).thenReturn(new AiConnectionCheckDto(AiConnectionCheck.Status.OK, null));

        mockMvc.perform(get("/api/v2/ai/provider")).andExpect(jsonPath("$.apiKeySaved").value(false));
        mockMvc.perform(post("/api/v2/ai/provider/check")).andExpect(jsonPath("$.status").value("OK"));
    }

    @Test
    void switchesTheTexts() throws Exception {
        when(service.enableTexts(true)).thenReturn(new AiProviderDto("https://api.example.com/v1", "model-1", true, true));

        mockMvc.perform(put("/api/v2/ai/provider/texts").param("enabled", "true")).andExpect(status().isOk())
                .andExpect(jsonPath("$.textsEnabled").value(true));
    }
}
