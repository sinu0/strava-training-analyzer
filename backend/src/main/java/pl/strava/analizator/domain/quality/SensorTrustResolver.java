package pl.strava.analizator.domain.quality;

import java.time.LocalDate;
import java.util.List;

/**
 * Effective trust in a ride's sensor data. Order: an explicit user override wins; otherwise the most
 * restrictive of (stream anomaly verdict, confirmed periods, proposed periods treated as SUSPECT,
 * climb calibration out of band = SUSPECT). Without any period, trust follows the data checks.
 */
public class SensorTrustResolver {

    private final List<SensorPeriod> periods;

    public SensorTrustResolver(List<SensorPeriod> periods) {
        this.periods = periods == null ? List.of() : List.copyOf(periods);
    }

    public SensorTrust resolve(SensorType sensor, LocalDate date, SensorTrust override, StreamVerdict streamVerdict,
                               CalibrationVerdict calibration) {
        if (override != null) {
            return override;
        }
        if (streamVerdict == StreamVerdict.UNTRUSTED || streamVerdict == StreamVerdict.MISSING) {
            return SensorTrust.UNTRUSTED;
        }
        SensorTrust trust = SensorTrust.TRUSTED;
        for (SensorPeriod period : periods) {
            if (!period.covers(sensor, date) || period.status() == PeriodStatus.REJECTED) {
                continue;
            }
            SensorTrust periodTrust = period.status() == PeriodStatus.PROPOSED ? SensorTrust.SUSPECT : period.trust();
            trust = trust.worst(periodTrust);
        }
        if (sensor == SensorType.POWER && calibration == CalibrationVerdict.OUT_OF_BAND) {
            trust = trust.worst(SensorTrust.SUSPECT);
        }
        return trust;
    }

    /** Strict anomaly detection applies inside strict periods and proposed failure periods. */
    public boolean isStrict(SensorType sensor, LocalDate date) {
        return periods.stream().anyMatch(period -> period.covers(sensor, date)
                && ((period.strict() && period.status() == PeriodStatus.ACTIVE) || period.status() == PeriodStatus.PROPOSED));
    }
}
