package pl.strava.analizator.elevation.adapters.routing;

import java.time.Duration;
import java.util.ArrayList;
import java.util.Collections;
import java.util.List;
import java.util.Map;
import java.util.concurrent.CancellationException;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.web.client.RestTemplateBuilder;
import org.springframework.http.HttpEntity;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestClientException;
import org.springframework.web.client.RestTemplate;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;

import lombok.extern.slf4j.Slf4j;
import pl.strava.analizator.elevation.domain.port.ElevationLookupPort;

/** Valhalla {@code /height}; any failure means "no data" (nulls) so the planner just hides the profile. */
@Slf4j
@Component
public class ValhallaElevationAdapter implements ElevationLookupPort {

    private static final String PATH = "/height";

    private final String baseUrl;
    private final RestTemplate restTemplate;
    private final ObjectMapper objectMapper;

    @Autowired
    public ValhallaElevationAdapter(@Value("${routing.valhalla.base-url:http://valhalla:8002}") String baseUrl,
                                    RestTemplateBuilder restTemplateBuilder, ObjectMapper objectMapper) {
        this(baseUrl, restTemplateBuilder, objectMapper, Duration.ofSeconds(10));
    }

    ValhallaElevationAdapter(String baseUrl, RestTemplateBuilder restTemplateBuilder, ObjectMapper objectMapper,
                             Duration readTimeout) {
        this.baseUrl = baseUrl;
        this.restTemplate = restTemplateBuilder
                .connectTimeout(Duration.ofSeconds(5))
                .readTimeout(readTimeout)
                .build();
        this.objectMapper = objectMapper;
    }

    @Override
    public List<Double> lookup(List<double[]> latLngPoints) {
        try {
            String response = restTemplate.postForObject(baseUrl + PATH, request(latLngPoints), String.class);
            JsonNode heights = objectMapper.readTree(response).path("height");
            if (!heights.isArray() || heights.size() != latLngPoints.size()) {
                log.warn("Valhalla /height returned {} heights for {} points", heights.size(), latLngPoints.size());
                return noData(latLngPoints.size());
            }
            List<Double> result = new ArrayList<>(heights.size());
            heights.forEach(h -> result.add(h.isNumber() ? h.asDouble() : null));
            return result;
        } catch (RestClientException | CancellationException | JsonProcessingException | IllegalArgumentException e) {
            // the JDK client may surface a read timeout as an unwrapped CancellationException
            log.warn("Valhalla /height failed for {} points: {}", latLngPoints.size(), e.getClass().getSimpleName());
            return noData(latLngPoints.size());
        }
    }

    private HttpEntity<String> request(List<double[]> latLngPoints) throws JsonProcessingException {
        List<Map<String, Double>> shape = latLngPoints.stream()
                .map(p -> Map.of("lat", p[0], "lon", p[1]))
                .toList();
        HttpHeaders headers = new HttpHeaders();
        headers.setContentType(MediaType.APPLICATION_JSON);
        return new HttpEntity<>(objectMapper.writeValueAsString(Map.of("shape", shape)), headers);
    }

    private static List<Double> noData(int size) {
        return new ArrayList<>(Collections.nCopies(size, null));
    }
}
