package pl.strava.analizator.application.ai;

import java.util.Optional;

import org.springframework.stereotype.Service;

import lombok.RequiredArgsConstructor;
import pl.strava.analizator.application.dto.CustomPromptDto;
import pl.strava.analizator.domain.ai.CustomPrompt;
import pl.strava.analizator.domain.port.CustomPromptPort;

@Service
@RequiredArgsConstructor
public class CustomPromptService {

    private final CustomPromptPort customPromptPort;

    public Optional<CustomPromptDto> getActiveForType(String predictionType) {
        return customPromptPort.findActiveByType(predictionType)
                .map(this::toDto);
    }

    private CustomPromptDto toDto(CustomPrompt prompt) {
        return CustomPromptDto.builder()
                .id(prompt.getId())
                .predictionType(prompt.getPredictionType())
                .name(prompt.getName())
                .systemPrompt(prompt.getSystemPrompt())
                .userPromptTemplate(prompt.getUserPromptTemplate())
                .responseFormat(prompt.getResponseFormat())
                .active(prompt.isActive())
                .createdAt(prompt.getCreatedAt())
                .updatedAt(prompt.getUpdatedAt())
                .build();
    }
}
