package pl.strava.analizator.infrastructure.persistence.adapter;

import java.time.OffsetDateTime;
import java.util.Collection;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;
import java.util.stream.Collectors;

import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Component;

import lombok.RequiredArgsConstructor;
import pl.strava.analizator.domain.model.ActivityCorePage;
import pl.strava.analizator.domain.model.ActivityCoreView;
import pl.strava.analizator.domain.model.SportTypes;
import pl.strava.analizator.domain.port.ActivityReadRepository;
import pl.strava.analizator.infrastructure.persistence.jpa.ActivityCoreProjection;
import pl.strava.analizator.infrastructure.persistence.jpa.ActivityJpaRepository;

@Component
@RequiredArgsConstructor
public class ActivityReadRepositoryAdapter implements ActivityReadRepository {

    private final ActivityJpaRepository jpaRepository;

    @Override
    public ActivityCorePage findSummaries(String sportType, String query, OffsetDateTime from, OffsetDateTime to,
                                          int page, int size) {
        var result = jpaRepository.findV2Summaries(sportType == null, SportTypes.matching(sportType), query, from, to,
                PageRequest.of(page, size));
        return new ActivityCorePage(
                result.getContent().stream().map(this::toDomain).toList(),
                result.getTotalElements(), result.getNumber(), result.getSize(), result.getTotalPages());
    }

    @Override
    public Optional<ActivityCoreView> findCoreById(UUID id) {
        return findCoresByIds(List.of(id)).stream().findFirst();
    }

    @Override
    public List<ActivityCoreView> findCoresByIds(Collection<UUID> ids) {
        return ids.isEmpty() ? List.of() : jpaRepository.findV2CoresByIdIn(ids).stream().map(this::toDomain).toList();
    }

    @Override
    public List<ActivityCoreView> findCoresBetween(OffsetDateTime from, OffsetDateTime to) {
        return jpaRepository.findV2Summaries(true, SportTypes.matching(null), null, from, to, Pageable.unpaged()).getContent().stream()
                .map(this::toDomain).toList();
    }

    @Override
    public Map<UUID, List<String>> findPhotoUrls() {
        return jpaRepository.findPhotos().stream().filter(row -> row.getPhotoUrls() != null && !row.getPhotoUrls().isEmpty())
                .collect(Collectors.toMap(ActivityJpaRepository.PhotosProjection::getId, ActivityJpaRepository.PhotosProjection::getPhotoUrls));
    }

    private ActivityCoreView toDomain(ActivityCoreProjection projection) {
        return ActivityCoreView.builder()
                .id(projection.getId())
                .externalId(projection.getExternalId())
                .source(projection.getSource())
                .sportType(projection.getSportType())
                .stravaSportType(projection.getStravaSportType())
                .trainer(projection.getTrainer())
                .deviceName(projection.getDeviceName())
                .name(projection.getName())
                .description(projection.getDescription())
                .startedAt(projection.getStartedAt())
                .elapsedTimeSec(projection.getElapsedTimeSec())
                .movingTimeSec(projection.getMovingTimeSec())
                .distanceM(projection.getDistanceM())
                .elevationGainM(projection.getElevationGainM())
                .elevationLossM(projection.getElevationLossM())
                .avgSpeedMs(projection.getAvgSpeedMs())
                .maxSpeedMs(projection.getMaxSpeedMs())
                .avgHeartrate(projection.getAvgHeartrate())
                .maxHeartrate(projection.getMaxHeartrate())
                .avgPowerW(projection.getAvgPowerW()).deviceWatts(projection.getDeviceWatts())
                .maxPowerW(projection.getMaxPowerW())
                .avgCadence(projection.getAvgCadence())
                .maxCadence(projection.getMaxCadence())
                .calories(projection.getCalories())
                .relativeEffort(projection.getRelativeEffort())
                .avgTempC(projection.getAvgTempC())
                .summaryPolyline(projection.getSummaryPolyline())
                .createdAt(projection.getCreatedAt())
                .updatedAt(projection.getUpdatedAt())
                .build();
    }
}
