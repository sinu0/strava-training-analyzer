package pl.strava.analizator.quality.application;

import java.time.Clock;
import java.time.LocalDate;
import java.util.List;
import java.util.Locale;
import java.util.Optional;
import java.util.UUID;

import org.springframework.stereotype.Service;

import lombok.RequiredArgsConstructor;
import pl.strava.analizator.application.ActivityNotFoundException;
import pl.strava.analizator.application.NotFoundException;
import pl.strava.analizator.domain.i18n.Lang;
import pl.strava.analizator.quality.application.dto.ActivitySensorQualityDto;
import pl.strava.analizator.quality.application.dto.PowerCalibrationPointDto;
import pl.strava.analizator.quality.application.dto.SensorOverrideRequest;
import pl.strava.analizator.quality.application.dto.SensorPeriodDto;
import pl.strava.analizator.quality.application.dto.SensorStatusDto;
import pl.strava.analizator.domain.model.ActivityCoreView;
import pl.strava.analizator.domain.port.ActivityReadRepository;
import pl.strava.analizator.quality.domain.port.SensorQualityRepository;
import pl.strava.analizator.quality.domain.ActivityCalibration;
import pl.strava.analizator.quality.domain.ActivityStreamQuality;
import pl.strava.analizator.quality.domain.PeriodStatus;
import pl.strava.analizator.quality.domain.SensorPeriod;
import pl.strava.analizator.quality.domain.SensorTrust;
import pl.strava.analizator.quality.domain.SensorType;
import pl.strava.analizator.records.application.PersonalRecordService;

/** User-facing management of sensor reliability: periods, detected proposals and per-ride overrides. */
@Service
@RequiredArgsConstructor
public class SensorSettingsService {

    private final SensorQualityRepository repository;
    private final SensorQualityService qualityService;
    private final ActivityReadRepository activityReadRepository;
    private final PersonalRecordService personalRecordService;
    private final Clock clock;

    public List<SensorPeriodDto> periods() {
        return repository.findPeriods().stream().map(SensorSettingsService::toDto).toList();
    }

    public SensorPeriodDto create(SensorPeriodDto request) {
        if (request == null || request.getFrom() == null) {
            throw new IllegalArgumentException("'from' is required");
        }
        if (request.getTo() != null && request.getTo().isBefore(request.getFrom())) {
            throw new IllegalArgumentException(Lang.of("Data końcowa nie może być przed początkową.", "The end date must not be before the start date."));
        }
        SensorPeriod saved = repository.savePeriod(new SensorPeriod(null, sensor(request.getSensor()), request.getFrom(),
                request.getTo(), trust(request.getTrust()), request.isStrict(), PeriodStatus.ACTIVE, "USER",
                request.getNote()));
        qualityService.reassessAfterPeriodChange();
        personalRecordService.rebuildRecords();
        return toDto(saved);
    }

    public SensorPeriodDto updateStatus(UUID id, String status) {
        PeriodStatus parsed = parse(PeriodStatus.class, status, "status");
        if (parsed == PeriodStatus.PROPOSED) {
            throw new IllegalArgumentException("A period can only be confirmed (ACTIVE) or rejected (REJECTED)");
        }
        repository.findPeriod(id).orElseThrow(() -> new NotFoundException("Unknown sensor period " + id));
        repository.updatePeriodStatus(id, parsed);
        qualityService.reassessAfterPeriodChange();
        personalRecordService.rebuildRecords();
        return repository.findPeriod(id).map(SensorSettingsService::toDto).orElseThrow();
    }

    public void delete(UUID id) {
        repository.deletePeriod(id);
        qualityService.reassessAfterPeriodChange();
        personalRecordService.rebuildRecords();
    }

    public List<PowerCalibrationPointDto> calibration() {
        return repository.findCalibrations().stream().map(SensorSettingsService::toDto).toList();
    }

    public ActivitySensorQualityDto activity(UUID activityId) {
        ActivityCoreView activity = activityReadRepository.findCoreById(activityId)
                .orElseThrow(() -> new ActivityNotFoundException("Activity not found: " + activityId));
        LocalDate date = activity.getStartedAt() != null
                ? activity.getStartedAt().atZoneSameInstant(clock.getZone()).toLocalDate() : LocalDate.now(clock);
        SensorTrustSnapshot snapshot = qualityService.snapshot();
        Optional<ActivityCalibration> calibration = repository.findCalibrations().stream()
                .filter(value -> value.activityId().equals(activityId)).findFirst();
        return ActivitySensorQualityDto.builder()
                .activityId(activityId)
                .power(status(activityId, date, SensorType.POWER, snapshot))
                .heartRate(status(activityId, date, SensorType.HR, snapshot))
                .calibration(calibration.map(SensorSettingsService::toDto).orElse(null))
                .build();
    }

    public ActivitySensorQualityDto setOverride(UUID activityId, SensorOverrideRequest request) {
        if (request == null) {
            throw new IllegalArgumentException("Request body is required");
        }
        SensorType sensor = sensor(request.getSensor());
        if (request.getTrust() == null || request.getTrust().isBlank()) {
            repository.deleteOverride(activityId, sensor);
        } else {
            repository.saveOverride(activityId, sensor, trust(request.getTrust()), request.getNote());
        }
        personalRecordService.rebuildRecords();
        return activity(activityId);
    }

    private SensorStatusDto status(UUID activityId, LocalDate date, SensorType sensor, SensorTrustSnapshot snapshot) {
        ActivityStreamQuality quality = snapshot.quality(activityId, sensor);
        SensorTrust override = snapshot.override(activityId, sensor);
        return SensorStatusDto.builder()
                .trust(snapshot.trust(activityId, date, sensor).name())
                .streamVerdict(quality != null ? quality.verdict().name() : null)
                .flaggedShare(quality != null ? Math.round(quality.flaggedShare() * 1000) / 1000.0 : null)
                .override(override != null ? override.name() : null)
                .build();
    }

    private static SensorPeriodDto toDto(SensorPeriod period) {
        return SensorPeriodDto.builder()
                .id(period.id())
                .sensor(period.sensor().name())
                .from(period.from())
                .to(period.to())
                .trust(period.trust().name())
                .strict(period.strict())
                .status(period.status().name())
                .source(period.source())
                .note(period.note())
                .build();
    }

    private static PowerCalibrationPointDto toDto(ActivityCalibration calibration) {
        return PowerCalibrationPointDto.builder()
                .activityId(calibration.activityId())
                .date(calibration.date())
                .ratio(calibration.ratio() != null ? Math.round(calibration.ratio() * 1000) / 1000.0 : null)
                .windows(calibration.windows())
                .verdict(calibration.verdict().name())
                .systemMassKg(calibration.systemMassKg())
                .build();
    }

    private static SensorType sensor(String value) {
        return parse(SensorType.class, value, "sensor");
    }

    private static SensorTrust trust(String value) {
        return parse(SensorTrust.class, value, "trust");
    }

    private static <E extends Enum<E>> E parse(Class<E> type, String value, String field) {
        if (value == null || value.isBlank()) {
            throw new IllegalArgumentException("'" + field + "' is required");
        }
        try {
            return Enum.valueOf(type, value.trim().toUpperCase(Locale.ROOT));
        } catch (IllegalArgumentException exception) {
            throw new IllegalArgumentException("Unsupported " + field + ": " + value, exception);
        }
    }
}
