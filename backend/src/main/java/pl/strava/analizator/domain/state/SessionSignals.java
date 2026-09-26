package pl.strava.analizator.domain.state;

import java.time.LocalDate;
import java.util.UUID;

/**
 * Signals of one session. {@code cardiacCostBpm}: HR vs the HR model (negative = lower HR at the same
 * power); {@code rpeResidual}: RPE vs expected (positive = felt harder); {@code formDeviation}: day-form
 * deviation (log units); {@code wellness}: morning check-in, -2..+2 (negative = worse);
 * {@code restingHrBpm}: morning resting heart rate of that day (Buchheit 2014). Null = unknown.
 */
public record SessionSignals(UUID activityId, LocalDate date, Double cardiacCostBpm, Double rpeResidual,
                             Double formDeviation, Double wellness, Double restingHrBpm) {

    public SessionSignals(UUID activityId, LocalDate date, Double cardiacCostBpm, Double rpeResidual,
                          Double formDeviation, Double wellness) {
        this(activityId, date, cardiacCostBpm, rpeResidual, formDeviation, wellness, null);
    }
}
