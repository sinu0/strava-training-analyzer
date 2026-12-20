package pl.strava.analizator.domain.vo;

import java.util.Map;
import java.util.TreeMap;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;

/**
 * Best power efforts by duration.
 * Key is duration in seconds, value is watts.
 * E.g. {5 → 850, 60 → 420, 300 → 310, 1200 → 280}
 */
@Getter
@Builder
@AllArgsConstructor
public class BestEfforts {

    private Map<Integer, Double> efforts;

    public Double getEffort(int durationSeconds) {
        return efforts != null ? efforts.get(durationSeconds) : null;
    }

    /** Parses the stored JSON form ({@code {"efforts": {"300": 310.0}}}); unparseable entries are skipped. */
    public static BestEfforts fromJson(Map<String, Object> json) {
        Map<Integer, Double> parsed = new TreeMap<>();
        if (json != null && json.get("efforts") instanceof Map<?, ?> raw) {
            for (Map.Entry<?, ?> e : raw.entrySet()) {
                try {
                    Object v = e.getValue();
                    double watts = v instanceof Number n ? n.doubleValue() : Double.parseDouble(String.valueOf(v));
                    parsed.put(Integer.parseInt(String.valueOf(e.getKey())), watts);
                } catch (NumberFormatException ignored) {
                    // malformed entry: ignore
                }
            }
        }
        return new BestEfforts(parsed);
    }
}
