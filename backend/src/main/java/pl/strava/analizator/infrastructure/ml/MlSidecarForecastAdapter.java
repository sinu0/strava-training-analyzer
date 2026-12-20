package pl.strava.analizator.infrastructure.ml;

import java.time.Duration;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.TreeSet;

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

import pl.strava.analizator.domain.port.ForecastPort;

@Component
public class MlSidecarForecastAdapter implements ForecastPort {

    private static final String PATH = "/v1/forecast/walk-forward";
    private static final TypeReference<Map<String, Object>> JSON_OBJECT = new TypeReference<>() {
    };

    private final MlProperties properties;
    private final RestTemplate restTemplate;
    private final ObjectMapper objectMapper;

    public MlSidecarForecastAdapter(MlProperties properties, RestTemplateBuilder builder, ObjectMapper objectMapper) {
        this.properties = properties;
        this.restTemplate = builder.connectTimeout(Duration.ofSeconds(10)).readTimeout(properties.getTimeout()).build();
        this.objectMapper = objectMapper;
    }

    @Override
    public Map<String, Object> forecast(Map<LocalDate, Double> dailyTss, Map<LocalDate, Double> dailySrpe,
                                        Map<LocalDate, Double> targets) {
        List<Map<String, Object>> loads = new ArrayList<>();
        TreeSet<LocalDate> days = new TreeSet<>(dailyTss.keySet());
        days.addAll(dailySrpe.keySet());
        for (LocalDate day : days) {
            Map<String, Object> load = new LinkedHashMap<>();
            load.put("date", day.toString());
            load.put("tss", dailyTss.containsKey(day) ? (Object) dailyTss.get(day) : (Object) 0.0); // null = unknown TSS, absent = rest
            load.put("srpe", dailySrpe.getOrDefault(day, 0.0));
            loads.add(load);
        }
        List<Map<String, Object>> sessions = new ArrayList<>();
        new TreeSet<>(targets.keySet()).forEach(day -> sessions.add(Map.of("date", day.toString(), "value", targets.get(day))));
        Map<String, Object> request = new LinkedHashMap<>();
        request.put("loads", loads);
        request.put("targets", sessions);
        request.put("minTrain", 40);
        HttpHeaders headers = new HttpHeaders();
        headers.setContentType(MediaType.APPLICATION_JSON);
        try {
            String response = restTemplate.postForObject(properties.getBaseUrl() + PATH,
                    new HttpEntity<>(objectMapper.writeValueAsString(request), headers), String.class);
            return objectMapper.readValue(response, JSON_OBJECT);
        } catch (JsonProcessingException | IllegalArgumentException exception) {
            throw new IllegalStateException("ML sidecar forecast returned invalid JSON", exception);
        } catch (RestClientException exception) {
            throw new IllegalStateException("ML sidecar forecast request failed: " + exception.getMessage(), exception);
        }
    }
}
