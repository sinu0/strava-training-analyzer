package pl.strava.analizator.infrastructure.ai;

import java.time.Duration;
import java.util.List;
import java.util.Map;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.web.client.RestTemplateBuilder;
import org.springframework.http.HttpEntity;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestClientException;
import org.springframework.web.client.RestClientResponseException;
import org.springframework.web.client.RestTemplate;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;

import pl.strava.analizator.domain.ai.AiConnectionCheck;
import pl.strava.analizator.domain.ai.AiConnectionCheck.Status;
import pl.strava.analizator.domain.ai.AiConnectionPort;
import pl.strava.analizator.domain.ai.AiProviderConfig;

/** Asks the model for one word: the only request that proves address, key and model at every provider. */
@Component
public class OpenAiCompatibleConnection implements AiConnectionPort {

    private static final Logger log = LoggerFactory.getLogger(OpenAiCompatibleConnection.class);
    private static final int MAX_MESSAGE_LENGTH = 300;

    private final RestTemplate restTemplate;
    private final ObjectMapper mapper;

    public OpenAiCompatibleConnection(RestTemplateBuilder builder, ObjectMapper mapper) {
        // someone waits for the answer on the Settings screen
        this.restTemplate = builder.connectTimeout(Duration.ofSeconds(10)).readTimeout(Duration.ofSeconds(45)).build();
        this.mapper = mapper;
    }

    @Override
    public AiConnectionCheck check(AiProviderConfig config) {
        HttpHeaders headers = new HttpHeaders();
        headers.setContentType(MediaType.APPLICATION_JSON);
        if (config.hasApiKey()) {
            headers.setBearerAuth(config.getApiKey());
        }
        // a ready string has a length; a streamed body breaks on servers without HTTP/2
        String body = mapper.valueToTree(Map.of("model", config.getModel(),
                "messages", List.of(Map.of("role", "user", "content", "Reply with one word: ok")))).toString();
        try {
            JsonNode answer = restTemplate.postForObject(config.getBaseUrl() + "/chat/completions",
                    new HttpEntity<>(body, headers), JsonNode.class);
            boolean chat = answer != null && answer.path("choices").has(0);
            return new AiConnectionCheck(chat ? Status.OK : Status.NOT_FOUND, null);
        } catch (RestClientResponseException e) {
            return new AiConnectionCheck(statusOf(e.getStatusCode().value()), errorMessage(e.getResponseBodyAsString()));
        } catch (RestClientException e) {
            log.warn("AI provider not reachable: {}", e.getMessage());
            return new AiConnectionCheck(Status.UNREACHABLE, null);
        }
    }

    private static Status statusOf(int http) {
        return switch (http) {
            case 401, 403 -> Status.BAD_KEY;
            case 404 -> Status.NOT_FOUND;
            default -> http >= 500 ? Status.UNREACHABLE : Status.REJECTED;
        };
    }

    /** Only the documented error field: the raw body of an arbitrary address must not reach the browser. */
    private String errorMessage(String body) {
        try {
            String message = mapper.readTree(body).path("error").path("message").asText("");
            return message.isBlank() ? null : message.substring(0, Math.min(message.length(), MAX_MESSAGE_LENGTH));
        } catch (JsonProcessingException e) {
            return null;
        }
    }
}
