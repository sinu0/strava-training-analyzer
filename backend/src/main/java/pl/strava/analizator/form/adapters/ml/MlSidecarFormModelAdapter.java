package pl.strava.analizator.form.adapters.ml;

import pl.strava.analizator.infrastructure.ml.MlProperties;

import java.time.Duration;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;

import org.springframework.boot.web.client.RestTemplateBuilder;
import org.springframework.http.HttpEntity;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestClientException;
import org.springframework.web.client.RestTemplate;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;

import pl.strava.analizator.form.domain.ExpectedEffort;
import pl.strava.analizator.form.domain.FormEffortSample;
import pl.strava.analizator.form.domain.FormModelResult;
import pl.strava.analizator.form.domain.port.FormModelPort;

/** Calls the Python ML sidecar ({@code ml/}), which trains and scores the day-form model walk-forward. */
@Component
public class MlSidecarFormModelAdapter implements FormModelPort {

    private static final String WALK_FORWARD_PATH = "/v1/form/walk-forward";
    private static final TypeReference<Map<String, Object>> JSON_OBJECT = new TypeReference<>() {
    };

    private final MlProperties properties;
    private final RestTemplate restTemplate;
    private final ObjectMapper objectMapper;

    public MlSidecarFormModelAdapter(MlProperties properties, RestTemplateBuilder restTemplateBuilder,
                                     ObjectMapper objectMapper) {
        this.properties = properties;
        this.restTemplate = restTemplateBuilder
                .connectTimeout(Duration.ofSeconds(10))
                .readTimeout(properties.getTimeout())
                .build();
        this.objectMapper = objectMapper;
    }

    @Override
    public boolean isEnabled() {
        return properties.isEnabled();
    }

    @Override
    public FormModelResult walkForward(List<FormEffortSample> samples) {
        HttpHeaders headers = new HttpHeaders();
        headers.setContentType(MediaType.APPLICATION_JSON);
        String body;
        try {
            body = objectMapper.writeValueAsString(request(samples));
        } catch (JsonProcessingException exception) {
            throw new IllegalStateException("Cannot serialize ML sidecar request", exception);
        }
        String response;
        try {
            response = restTemplate.postForObject(properties.getBaseUrl() + WALK_FORWARD_PATH,
                    new HttpEntity<>(body, headers), String.class);
        } catch (RestClientException exception) {
            throw new IllegalStateException("ML sidecar request failed: " + exception.getMessage(), exception);
        }
        return parse(response);
    }

    private Map<String, Object> request(List<FormEffortSample> samples) {
        List<Map<String, Object>> rows = samples.stream().map(MlSidecarFormModelAdapter::row).toList();
        Map<String, Object> config = new LinkedHashMap<>();
        config.put("minTrainRows", properties.getMinTrainRows());
        Map<String, Object> request = new LinkedHashMap<>();
        request.put("rows", rows);
        request.put("config", config);
        return request;
    }

    private static Map<String, Object> row(FormEffortSample sample) {
        Map<String, Object> features = new LinkedHashMap<>();
        features.put("priorLogSpeed", sample.priorLogSpeed());
        features.put("priorLogPower", sample.priorLogPower());
        features.put("priorCount", sample.priorCount());
        features.put("priorPowerCount", sample.priorPowerCount());
        features.put("distanceM", sample.distanceM());
        features.put("averageGrade", sample.averageGrade());
        features.put("elevationGainM", sample.elevationGainM());
        features.put("averageHeartrate", sample.averageHeartrate());
        features.put("averageCadence", sample.averageCadence());
        features.put("secondsIntoRide", sample.secondsIntoRide());
        features.put("kilojoulesBefore", sample.kilojoulesBefore());
        features.put("headwindMs", sample.headwindMs());
        features.put("crosswindMs", sample.crosswindMs());
        features.put("temperatureC", sample.temperatureC());
        features.put("hourOfDay", sample.hourOfDay());
        Map<String, Object> row = new LinkedHashMap<>();
        row.put("id", sample.effortId().toString());
        row.put("date", sample.date().toString());
        row.put("segmentId", sample.segmentId());
        row.put("logSpeed", sample.logSpeed());
        row.put("logPower", sample.logPower());
        row.put("gear", sample.gearKey());
        row.put("features", features);
        return row;
    }

    private FormModelResult parse(String response) {
        Map<String, Object> json;
        try {
            json = objectMapper.readValue(response, JSON_OBJECT);
        } catch (JsonProcessingException | IllegalArgumentException exception) {
            throw new IllegalStateException("ML sidecar returned invalid JSON", exception);
        }
        // without the list the run completed and replaced every stored score with UNKNOWN; failing keeps them
        if (!(json.get("predictions") instanceof List<?> list)) {
            throw new IllegalStateException("ML sidecar returned no predictions");
        }
        Map<UUID, ExpectedEffort> predictions = new HashMap<>();
        for (Object item : list) {
            if (item instanceof Map<?, ?> prediction && prediction.get("id") instanceof String id) {
                predictions.put(UUID.fromString(id),
                        new ExpectedEffort(number(prediction.get("logSpeed")), number(prediction.get("logPower"))));
            }
        }
        @SuppressWarnings("unchecked")
        Map<String, Object> metrics = json.get("metrics") instanceof Map<?, ?> map ? (Map<String, Object>) map : Map.of();
        return new FormModelResult(String.valueOf(json.getOrDefault("modelVersion", "unknown")), metrics, predictions);
    }

    private static Double number(Object value) {
        return value instanceof Number number ? number.doubleValue() : null;
    }
}
