package pl.strava.analizator.ai.adapters.web;

import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.WebMvcTest;
import org.springframework.context.annotation.Import;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;

import pl.strava.analizator.ai.application.AiTextService;
import pl.strava.analizator.ai.application.dto.AiTextDto;
import pl.strava.analizator.ai.domain.AiTextUnavailableException;
import pl.strava.analizator.infrastructure.web.GlobalExceptionHandler;

@WebMvcTest(AiTextController.class)
@Import({GlobalExceptionHandler.class, AiProviderControllerTest.TestSecurityConfig.class})
class AiTextControllerTest {

    @Autowired
    private MockMvc mockMvc;

    @MockitoBean
    private AiTextService service;

    @Test
    void readingDoesNotWrite() throws Exception {
        when(service.today()).thenReturn(new AiTextDto(true, null, null, null));

        mockMvc.perform(get("/api/v2/ai/texts/today")).andExpect(status().isOk())
                .andExpect(jsonPath("$.available").value(true)).andExpect(jsonPath("$.summary").doesNotExist());
        verify(service, never()).writeToday();
    }

    @Test
    void writesARideComment() throws Exception {
        UUID id = UUID.randomUUID();
        when(service.writeRide(id)).thenReturn(new AiTextDto(true, "Długa jazda", List.of("Równa moc"), Instant.parse("2026-09-04T05:00:00Z")));

        mockMvc.perform(post("/api/v2/ai/texts/rides/" + id)).andExpect(status().isOk())
                .andExpect(jsonPath("$.summary").value("Długa jazda")).andExpect(jsonPath("$.points[0]").value("Równa moc"));
    }

    @Test
    void providerProblemIsNotAServerError() throws Exception {
        when(service.writeToday()).thenThrow(new AiTextUnavailableException("AI provider not reachable"));

        mockMvc.perform(post("/api/v2/ai/texts/today")).andExpect(status().isServiceUnavailable())
                .andExpect(jsonPath("$.message").value("AI provider not reachable"));
    }
}
