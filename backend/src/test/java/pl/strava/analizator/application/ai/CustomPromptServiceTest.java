package pl.strava.analizator.application.ai;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.when;

import java.time.Instant;
import java.util.Optional;
import java.util.UUID;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import pl.strava.analizator.application.dto.CustomPromptDto;
import pl.strava.analizator.domain.ai.CustomPrompt;
import pl.strava.analizator.domain.port.CustomPromptPort;

@ExtendWith(MockitoExtension.class)
class CustomPromptServiceTest {

    @Mock
    private CustomPromptPort customPromptPort;

    @InjectMocks
    private CustomPromptService service;

    @Test
    void getActiveForType_returnsActivePrompt() {
        CustomPrompt prompt = CustomPrompt.builder()
                .id(UUID.randomUUID())
                .predictionType("FTP_PREDICTION")
                .name("Active Prompt")
                .systemPrompt("Coach")
                .userPromptTemplate("Template")
                .responseFormat("{}")
                .active(true)
                .createdAt(Instant.now())
                .updatedAt(Instant.now())
                .build();
        when(customPromptPort.findActiveByType("FTP_PREDICTION")).thenReturn(Optional.of(prompt));

        Optional<CustomPromptDto> result = service.getActiveForType("FTP_PREDICTION");

        assertThat(result).isPresent();
        assertThat(result.get().isActive()).isTrue();
    }

    @Test
    void getActiveForType_noActive_returnsEmpty() {
        when(customPromptPort.findActiveByType("FTP_PREDICTION")).thenReturn(Optional.empty());

        Optional<CustomPromptDto> result = service.getActiveForType("FTP_PREDICTION");

        assertThat(result).isEmpty();
    }

    private CustomPrompt samplePrompt() {
        return CustomPrompt.builder()
                .id(UUID.randomUUID())
                .predictionType("FTP_PREDICTION")
                .name("My FTP Prompt")
                .systemPrompt("You are a cycling coach")
                .userPromptTemplate("Analyze: {{athleteProfile}}")
                .responseFormat("{\"ftp\": 0}")
                .active(false)
                .createdAt(Instant.now())
                .updatedAt(Instant.now())
                .build();
    }
}
