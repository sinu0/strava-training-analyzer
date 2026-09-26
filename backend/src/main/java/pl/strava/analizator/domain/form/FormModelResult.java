package pl.strava.analizator.domain.form;

import java.util.Map;
import java.util.UUID;

/**
 * Walk-forward result from the form model: out-of-sample expectations per effort plus validation
 * metrics. Targets whose best model does not beat the naive baseline come back without predictions.
 */
public record FormModelResult(
        String modelVersion,
        Map<String, Object> metrics,
        Map<UUID, ExpectedEffort> predictions) {

    public FormModelResult {
        metrics = metrics == null ? Map.of() : Map.copyOf(metrics);
        predictions = predictions == null ? Map.of() : Map.copyOf(predictions);
    }
}
