package pl.strava.analizator.infrastructure.persistence.jpa;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.OffsetDateTime;
import java.util.UUID;

public interface ActivityCoreProjection {

    UUID getId();
    String getExternalId();
    String getSource();
    String getSportType();
    String getStravaSportType();
    Boolean getTrainer();
    String getDeviceName();
    String getName();
    String getDescription();
    OffsetDateTime getStartedAt();
    Integer getElapsedTimeSec();
    Integer getMovingTimeSec();
    BigDecimal getDistanceM();
    BigDecimal getElevationGainM();
    BigDecimal getElevationLossM();
    BigDecimal getAvgSpeedMs();
    BigDecimal getMaxSpeedMs();
    Short getAvgHeartrate();
    Short getMaxHeartrate();
    Boolean getDeviceWatts();
    Short getAvgPowerW();
    Short getMaxPowerW();
    Short getAvgCadence();
    Short getMaxCadence();
    Integer getCalories();
    Integer getRelativeEffort();
    BigDecimal getAvgTempC();
    String getSummaryPolyline();
    Instant getCreatedAt();
    Instant getUpdatedAt();
}
