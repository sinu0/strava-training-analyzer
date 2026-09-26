package pl.strava.analizator.infrastructure.ml;

import java.time.Duration;
import java.time.LocalDate;
import java.util.ArrayList;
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

import pl.strava.analizator.domain.hrmodel.DurabilityBin;
import pl.strava.analizator.domain.hrmodel.HrModelDay;
import pl.strava.analizator.domain.hrmodel.HrModelResult;
import pl.strava.analizator.domain.hrmodel.HrSeries;
import pl.strava.analizator.domain.hrmodel.RideCardiacCost;
import pl.strava.analizator.domain.port.HrModelPort;

/** Calls the ML sidecar's rolling heart-rate model ({@code /v1/hr-model/rolling}). */
@Component
public class MlSidecarHrModelAdapter implements HrModelPort {

    private static final String PATH = "/v1/hr-model/rolling";
    private static final TypeReference<Map<String, Object>> JSON_OBJECT = new TypeReference<>() {
    };

    private final MlProperties properties;
    private final RestTemplate restTemplate;
    private final ObjectMapper objectMapper;

    public MlSidecarHrModelAdapter(MlProperties properties, RestTemplateBuilder builder, ObjectMapper objectMapper) {
        this.properties = properties;
        this.restTemplate = builder.connectTimeout(Duration.ofSeconds(10)).readTimeout(properties.getTimeout()).build();
        this.objectMapper = objectMapper;
    }

    @Override
    public HrModelResult rolling(List<HrSeries> rides, Integer hrMax) {
        Map<String, Object> config = new LinkedHashMap<>();
        config.put("windowDays", properties.getHrWindowDays());
        config.put("minRides", properties.getHrMinRides());
        config.put("minMinutes", properties.getHrMinMinutes());
        config.put("hrMax", hrMax);
        Map<String, Object> request = new LinkedHashMap<>();
        request.put("rides", rides.stream().map(MlSidecarHrModelAdapter::ride).toList());
        request.put("config", config);
        HttpHeaders headers = new HttpHeaders();
        headers.setContentType(MediaType.APPLICATION_JSON);
        try {
            String body = objectMapper.writeValueAsString(request);
            String response = restTemplate.postForObject(properties.getBaseUrl() + PATH, new HttpEntity<>(body, headers),
                    String.class);
            return parse(objectMapper.readValue(response, JSON_OBJECT));
        } catch (JsonProcessingException | IllegalArgumentException exception) {
            throw new IllegalStateException("ML sidecar HR model returned invalid JSON", exception);
        } catch (RestClientException exception) {
            throw new IllegalStateException("ML sidecar HR model request failed: " + exception.getMessage(), exception);
        }
    }

    private static Map<String, Object> ride(HrSeries series) {
        Map<String, Object> ride = new LinkedHashMap<>();
        ride.put("id", series.activityId().toString());
        ride.put("date", series.date().toString());
        ride.put("stepSec", series.stepSec());
        ride.put("power", series.power());
        ride.put("hr", series.heartRate());
        ride.put("usable", series.usable());
        ride.put("kj", series.kilojoules());
        ride.put("tempC", series.temperatureC());
        ride.put("weight", series.weight());
        ride.put("breaks", series.breaks());
        ride.put("indoor", series.indoor());
        return ride;
    }

    private static HrModelResult parse(Map<String, Object> json) {
        List<HrModelDay> days = new ArrayList<>();
        if (json.get("days") instanceof List<?> list) {
            for (Object item : list) {
                if (item instanceof Map<?, ?> day && day.get("date") instanceof String date) {
                    days.add(new HrModelDay(LocalDate.parse(date), number(day.get("tau")), number(day.get("r2")),
                            (int) number(day.get("rides")), number(day.get("trustWeight")), nullable(day.get("hrAt150")),
                            nullable(day.get("hrAt200")), nullable(day.get("hrAt250")), nullable(day.get("pLt1")),
                            nullable(day.get("pLt2")), nullable(day.get("pAt80HrMax")), nullable(day.get("pAt90HrMax"))));
                }
            }
        }
        List<RideCardiacCost> rides = new ArrayList<>();
        if (json.get("rides") instanceof List<?> list) {
            for (Object item : list) {
                if (item instanceof Map<?, ?> ride && ride.get("id") instanceof String id) {
                    List<DurabilityBin> bins = new ArrayList<>();
                    if (ride.get("durability") instanceof List<?> durability) {
                        for (Object entry : durability) {
                            if (entry instanceof Map<?, ?> bin) {
                                Double to = nullable(bin.get("toKj"));
                                bins.add(new DurabilityBin((int) number(bin.get("fromKj")), to != null ? to.intValue() : null,
                                        number(bin.get("residualBpm")), number(bin.get("minutes"))));
                            }
                        }
                    }
                    rides.add(new RideCardiacCost(UUID.fromString(id), nullable(ride.get("residualBpm")), bins));
                }
            }
        }
        return new HrModelResult(String.valueOf(json.getOrDefault("modelVersion", "unknown")), nullable(json.get("hrMax")),
                days, rides);
    }

    private static double number(Object value) {
        return value instanceof Number number ? number.doubleValue() : 0.0;
    }

    private static Double nullable(Object value) {
        return value instanceof Number number ? number.doubleValue() : null;
    }
}
