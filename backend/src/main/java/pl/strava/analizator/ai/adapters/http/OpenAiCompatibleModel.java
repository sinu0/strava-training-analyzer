package pl.strava.analizator.ai.adapters.http;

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
import com.fasterxml.jackson.databind.node.MissingNode;

import pl.strava.analizator.ai.domain.AiAnswer;
import pl.strava.analizator.ai.domain.AiConnectionCheck;
import pl.strava.analizator.ai.domain.AiConnectionCheck.Status;
import pl.strava.analizator.ai.domain.port.AiModelPort;
import pl.strava.analizator.ai.domain.AiProviderConfig;
import pl.strava.analizator.ai.domain.AiTextUnavailableException;

/** Any provider with an OpenAI-compatible API (Claude, OpenAI, Mistral, Ollama …): another one means another address, not other code. */
@Component
public class OpenAiCompatibleModel implements AiModelPort {

    private static final Logger log = LoggerFactory.getLogger(OpenAiCompatibleModel.class);
    private static final int MAX_MESSAGE_LENGTH = 300;
    /** Thinking counts too; an answer itself takes about 500. */
    private static final int MAX_TOKENS = 8000;
    /** Hosted APIs reject minItems/maxItems, so the instructions ask for the number of points. */
    private static final Map<String, Object> ANSWER_SCHEMA = Map.of(
            "type", "object",
            "properties", Map.of("summary", Map.of("type", "string"),
                    "points", Map.of("type", "array", "items", Map.of("type", "string"))),
            "required", List.of("summary", "points"),
            "additionalProperties", false);

    private final RestTemplate restTemplate;
    private final ObjectMapper mapper;

    public OpenAiCompatibleModel(RestTemplateBuilder builder, ObjectMapper mapper) {
        // someone waits for the answer on the screen
        this.restTemplate = builder.connectTimeout(Duration.ofSeconds(10)).readTimeout(Duration.ofSeconds(45)).build();
        this.mapper = mapper;
    }

    /** One word: the only request that proves address, key and model at every provider. */
    @Override
    public AiConnectionCheck check(AiProviderConfig config) {
        try {
            JsonNode answer = post(config, Map.of("model", config.getModel(),
                    "messages", List.of(message("user", "Reply with one word: ok"))));
            boolean chat = answer != null && answer.path("choices").has(0);
            return new AiConnectionCheck(chat ? Status.OK : Status.NOT_FOUND, null);
        } catch (RestClientResponseException e) {
            return new AiConnectionCheck(statusOf(e.getStatusCode().value()), errorMessage(e.getResponseBodyAsString()));
        } catch (RestClientException e) {
            log.warn("AI provider not reachable: {}", e.getMessage());
            return new AiConnectionCheck(Status.UNREACHABLE, null);
        }
    }

    @Override
    public AiAnswer ask(AiProviderConfig config, String instructions, String facts) {
        JsonNode response;
        try {
            response = post(config, Map.of("model", config.getModel(), "max_tokens", MAX_TOKENS,
                    "messages", List.of(message("system", instructions), message("user", facts)),
                    "response_format", Map.of("type", "json_schema",
                            "json_schema", Map.of("name", "comment", "strict", true, "schema", ANSWER_SCHEMA))));
        } catch (RestClientResponseException e) {
            throw new AiTextUnavailableException("AI provider answered HTTP " + e.getStatusCode().value());
        } catch (RestClientException e) {
            throw new AiTextUnavailableException("AI provider not reachable");
        }
        JsonNode choice = response == null ? MissingNode.getInstance() : response.path("choices").path(0);
        if (!"stop".equals(choice.path("finish_reason").asText())) {
            throw new AiTextUnavailableException("The AI answer is not complete");
        }
        return parse(choice.path("message").path("content").asText());
    }

    private AiAnswer parse(String content) {
        try {
            AiAnswer answer = mapper.readValue(content, AiAnswer.class);
            if (answer != null && answer.summary() != null && !answer.summary().isBlank() && answer.points() != null) {
                return answer;
            }
        } catch (JsonProcessingException e) {
            // reported below, like an answer without the fields
        }
        throw new AiTextUnavailableException("The AI answer has the wrong form");
    }

    private JsonNode post(AiProviderConfig config, Map<String, Object> request) {
        HttpHeaders headers = new HttpHeaders();
        headers.setContentType(MediaType.APPLICATION_JSON);
        if (config.hasApiKey()) {
            headers.setBearerAuth(config.getApiKey());
        }
        // a ready string has a length; a streamed body breaks on servers without HTTP/2
        String body = mapper.valueToTree(request).toString();
        return restTemplate.postForObject(config.getBaseUrl() + "/chat/completions", new HttpEntity<>(body, headers), JsonNode.class);
    }

    private static Map<String, String> message(String role, String content) {
        return Map.of("role", role, "content", content);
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
