package pl.strava.analizator.infrastructure.routing;

import java.time.Duration;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Optional;
import java.util.concurrent.CancellationException;

import org.springframework.boot.web.client.RestTemplateBuilder;
import org.springframework.http.HttpEntity;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Component;
import org.springframework.web.client.HttpClientErrorException;
import org.springframework.web.client.RestClientException;
import org.springframework.web.client.RestTemplate;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;

import lombok.extern.slf4j.Slf4j;
import pl.strava.analizator.application.PolylineCodec;
import pl.strava.analizator.domain.heatmap.Geo;
import pl.strava.analizator.domain.heatmap.GeoPoint;
import pl.strava.analizator.domain.heatmap.MatchProfile;
import pl.strava.analizator.domain.heatmap.MatchedTrace;
import pl.strava.analizator.domain.heatmap.MatchedTrace.Edge;
import pl.strava.analizator.domain.heatmap.MatchedTrace.Point;
import pl.strava.analizator.domain.heatmap.MatchedTrace.PointType;
import pl.strava.analizator.domain.port.MapMatcher;

/** Valhalla {@code /trace_attributes} map matching; long traces go in chunks merged into one {@link MatchedTrace}. */
@Slf4j
@Component
public class ValhallaMapMatchingAdapter implements MapMatcher {

    private static final String PATH = "/trace_attributes";
    private static final double PRECISION = 1e6;
    private static final int OUTSIDE_TILES = 444;
    private static final List<String> ATTRIBUTES = List.of("edge.begin_shape_index", "edge.end_shape_index", "shape",
            "matched.type", "matched.edge_index", "matched.begin_route_discontinuity",
            "matched.end_route_discontinuity");

    private final MapMatchingProperties properties;
    private final RestTemplate restTemplate;
    private final ObjectMapper objectMapper;

    public ValhallaMapMatchingAdapter(MapMatchingProperties properties, RestTemplateBuilder restTemplateBuilder,
                                      ObjectMapper objectMapper) {
        this.properties = properties;
        this.restTemplate = restTemplateBuilder
                .connectTimeout(Duration.ofSeconds(5))
                .readTimeout(properties.getTimeout())
                .build();
        this.objectMapper = objectMapper;
    }

    @Override
    public boolean isEnabled() {
        return properties.isEnabled();
    }

    @Override
    public Optional<MatchedTrace> match(List<GeoPoint> trace, MatchProfile profile) {
        if (trace == null || trace.size() < 2) {
            return Optional.empty();
        }
        List<GeoPoint> shape = new ArrayList<>();
        List<Edge> edges = new ArrayList<>();
        List<Point> points = new ArrayList<>();
        boolean anyMatched = false;
        int start = 0;
        for (int end : chunkEnds(trace)) {
            List<GeoPoint> chunk = trace.subList(start, end + 1);
            int skip = start == 0 ? 0 : 1; // boundary point is repeated as the chunk's first point
            Optional<MatchedTrace> part;
            try {
                part = matchChunk(chunk, profile);
            } catch (Rejected rejected) {
                return Optional.empty();
            }
            if (part.isEmpty()) {
                chunk.subList(skip, chunk.size()).forEach(p -> points.add(new Point(PointType.UNMATCHED, -1, false, false)));
            } else {
                // seam vertices are not shared, so the next chunk always starts a new leg
                int shapeOffset = shape.size();
                int edgeOffset = edges.size();
                MatchedTrace matched = part.get();
                shape.addAll(matched.shape());
                matched.edges().forEach(e -> edges.add(
                        new Edge(e.beginShapeIndex() + shapeOffset, e.endShapeIndex() + shapeOffset)));
                matched.points().subList(skip, matched.points().size()).forEach(p -> points.add(new Point(p.type(),
                        p.edgeIndex() < 0 ? -1 : p.edgeIndex() + edgeOffset,
                        p.beginRouteDiscontinuity(), p.endRouteDiscontinuity())));
                anyMatched = true;
            }
            start = end;
        }
        return anyMatched ? Optional.of(new MatchedTrace(shape, edges, points)) : Optional.empty();
    }

    /** Inclusive end index of each chunk; consecutive chunks share the boundary point. */
    private List<Integer> chunkEnds(List<GeoPoint> trace) {
        double maxMeters = properties.getMaxChunkKm() * 1000;
        List<Integer> ends = new ArrayList<>();
        int start = 0;
        double meters = 0;
        for (int i = 1; i < trace.size(); i++) {
            double hop = Geo.distanceMeters(trace.get(i - 1), trace.get(i));
            if (i - 1 > start && (i - start + 1 > properties.getMaxChunkPoints() || meters + hop > maxMeters)) {
                ends.add(i - 1);
                start = i - 1;
                meters = 0;
            }
            meters += hop;
        }
        ends.add(trace.size() - 1);
        return ends;
    }

    /** @return the match, or empty when this chunk is outside the tiles; {@link Rejected} for any other final 4xx */
    private Optional<MatchedTrace> matchChunk(List<GeoPoint> chunk, MatchProfile profile) {
        String response;
        try {
            response = restTemplate.postForObject(properties.getBaseUrl() + PATH, request(chunk, profile), String.class);
        } catch (HttpClientErrorException exception) {
            int errorCode = errorCode(exception.getResponseBodyAsString());
            if (errorCode == OUTSIDE_TILES) {
                return Optional.empty();
            }
            log.warn("Valhalla rejected a trace of {} points: HTTP {}, error_code {}", chunk.size(),
                    exception.getStatusCode().value(), errorCode);
            throw new Rejected();
        } catch (RestClientException | CancellationException exception) {
            // the JDK client may surface a read timeout as an unwrapped CancellationException
            throw new MapMatcherUnavailableException("Valhalla request failed: " + exception.getMessage(), exception);
        }
        return Optional.of(parse(response, chunk.size()));
    }

    private HttpEntity<String> request(List<GeoPoint> chunk, MatchProfile profile) {
        Map<String, Object> body = Map.of(
                "encoded_polyline", PolylineCodec.encodeLatLng(
                        chunk.stream().map(p -> new double[] {p.lat(), p.lng()}).toList(), PRECISION),
                "costing", profile.name().toLowerCase(Locale.ROOT),
                "shape_match", "map_snap",
                "trace_options", Map.of(
                        "search_radius", properties.getSearchRadius(),
                        "gps_accuracy", properties.getGpsAccuracy(),
                        "interpolation_distance", properties.getInterpolationDistance()),
                "filters", Map.of("attributes", ATTRIBUTES, "action", "include"));
        HttpHeaders headers = new HttpHeaders();
        headers.setContentType(MediaType.APPLICATION_JSON);
        try {
            return new HttpEntity<>(objectMapper.writeValueAsString(body), headers);
        } catch (JsonProcessingException exception) {
            throw new IllegalStateException("Cannot serialize Valhalla request", exception);
        }
    }

    private MatchedTrace parse(String response, int pointCount) {
        JsonNode json;
        try {
            json = objectMapper.readTree(response);
        } catch (JsonProcessingException | IllegalArgumentException exception) {
            throw new MapMatcherUnavailableException("Valhalla returned invalid JSON", exception);
        }
        List<GeoPoint> shape = PolylineCodec.decodeToLatLng(json.path("shape").asText(null), PRECISION).stream()
                .map(c -> new GeoPoint(c[0], c[1])).toList();
        List<Edge> edges = new ArrayList<>();
        json.path("edges").forEach(e -> edges.add(
                new Edge(e.path("begin_shape_index").asInt(), e.path("end_shape_index").asInt())));
        List<Point> points = new ArrayList<>();
        json.path("matched_points").forEach(p -> points.add(new Point(
                PointType.valueOf(p.path("type").asText("unmatched").toUpperCase(Locale.ROOT)),
                p.path("edge_index").asInt(-1),
                p.path("begin_route_discontinuity").asBoolean(false),
                p.path("end_route_discontinuity").asBoolean(false))));
        if (points.size() != pointCount) {
            throw new MapMatcherUnavailableException(
                    "Valhalla returned " + points.size() + " matched points for " + pointCount, null);
        }
        return new MatchedTrace(shape, edges, points);
    }

    private int errorCode(String body) {
        try {
            return objectMapper.readTree(body).path("error_code").asInt(-1);
        } catch (JsonProcessingException | IllegalArgumentException exception) {
            return -1;
        }
    }

    /** A final rejection of the whole trace (4xx other than "outside the tiles"). */
    private static final class Rejected extends RuntimeException {
        Rejected() {
            super(null, null, false, false);
        }
    }
}
