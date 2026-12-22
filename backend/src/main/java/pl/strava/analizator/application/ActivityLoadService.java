package pl.strava.analizator.application;

import java.math.BigDecimal;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.function.Function;

import lombok.RequiredArgsConstructor;
import pl.strava.analizator.domain.model.Activity;
import pl.strava.analizator.domain.model.ActivityCoreView;
import pl.strava.analizator.domain.port.ActivityMetricRepository;

/** Recorded load only; an absent metric is not an inferred zero. */
@RequiredArgsConstructor
public class ActivityLoadService {
    private final ActivityMetricRepository metrics;

    public Map<UUID, BigDecimal> getLoads(List<Activity> activities) {
        return loads(activities, Activity::getId, Activity::getDeviceWatts);
    }

    public Map<UUID, BigDecimal> getCoreLoads(List<ActivityCoreView> activities) {
        return loads(activities, ActivityCoreView::getId, ActivityCoreView::getDeviceWatts);
    }

    private <T> Map<UUID, BigDecimal> loads(List<T> activities, Function<T, UUID> id, Function<T, Boolean> deviceWatts) {
        if (activities.isEmpty()) return Map.of();
        var ids = activities.stream().map(id).toList();
        var power = metrics.findNumericValues(ids, "training_stress_score");
        var heartRate = metrics.findNumericValues(ids, "hr_training_stress_score");
        Map<UUID, BigDecimal> result = new LinkedHashMap<>();
        for (T activity : activities) {
            BigDecimal load = Boolean.TRUE.equals(deviceWatts.apply(activity)) ? power.get(id.apply(activity)) : null;
            if (load == null) load = heartRate.get(id.apply(activity));
            if (load != null) result.put(id.apply(activity), load);
        }
        return result;
    }
}
