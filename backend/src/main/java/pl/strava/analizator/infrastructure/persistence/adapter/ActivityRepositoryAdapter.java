package pl.strava.analizator.infrastructure.persistence.adapter;

import java.time.OffsetDateTime;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import java.util.Map;
import java.util.LinkedHashMap;

import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Component;

import lombok.RequiredArgsConstructor;
import pl.strava.analizator.domain.model.Activity;
import pl.strava.analizator.domain.port.ActivityRepository;
import pl.strava.analizator.infrastructure.persistence.entity.ActivityEntity;
import pl.strava.analizator.infrastructure.persistence.jpa.ActivityJpaRepository;
import pl.strava.analizator.infrastructure.persistence.mapper.ActivityEntityMapper;

@Component
@RequiredArgsConstructor
public class ActivityRepositoryAdapter implements ActivityRepository {

    private final ActivityJpaRepository jpaRepository;
    private final ActivityEntityMapper mapper;

    @Override
    @org.springframework.transaction.annotation.Transactional
    public Activity save(Activity activity) {
        ActivityEntity entity = mapper.toEntity(activity);
        if (activity.getId() != null) {
            jpaRepository.findById(activity.getId()).ifPresent(existing -> {
                // These JSON fields belong to infrastructure and are absent from the domain model.
                entity.setRawData(existing.getRawData());
                entity.setWeather(existing.getWeather());
                if (entity.getDeviceWatts() == null) entity.setDeviceWatts(existing.getDeviceWatts());
            });
        }
        ActivityEntity saved = jpaRepository.save(entity);
        return mapper.toDomain(saved);
    }

    @Override
    public Optional<Activity> findById(UUID id) {
        return jpaRepository.findById(id).map(mapper::toDomain);
    }

    @Override
    public Optional<Activity> findByExternalIdAndSource(String externalId, String source) {
        return jpaRepository.findByExternalIdAndSource(externalId, source).map(mapper::toDomain);
    }

    @Override
    public List<Activity> findByStartedAtBetween(OffsetDateTime from, OffsetDateTime to) {
        return jpaRepository.findByStartedAtBetweenOrderByStartedAtDesc(from, to)
                .stream().map(mapper::toDomain).toList();
    }

    @Override
    public List<Activity> findRecentActivities(int limit) {
        return jpaRepository.findAllByOrderByStartedAtDesc(PageRequest.of(0, limit))
                .getContent().stream().map(mapper::toDomain).toList();
    }

    @Override
    public List<Activity> findAll() {
        return jpaRepository.findAll().stream().map(mapper::toDomain).toList();
    }

    @Override
    public List<UUID> findIdsBySource(String source) {
        return jpaRepository.findIdsBySource(source);
    }

    @Override
    public Optional<SyncedRide> findSyncedRide(String externalId, String source) {
        return jpaRepository.findSyncedRide(externalId, source).stream().findFirst().map(row -> new SyncedRide(
                Activity.builder().id((UUID) row[0]).externalId(externalId).source(source).name((String) row[1])
                        .sportType((String) row[2]).stravaSportType((String) row[3]).trainer((Boolean) row[4])
                        .commute((Boolean) row[5]).deviceName((String) row[6]).build(),
                (Boolean) row[7], (Boolean) row[8]));
    }

    @Override
    public List<String> findExternalIdsBySource(String source) {
        return jpaRepository.findExternalIdsBySource(source);
    }

    @Override
    @org.springframework.transaction.annotation.Transactional
    public int markDeletedOnSource(String source, java.util.Collection<String> externalIds) {
        return externalIds.isEmpty() ? 0 : jpaRepository.markDeletedOnSource(source, externalIds, java.time.Instant.now());
    }

    @Override
    @org.springframework.transaction.annotation.Transactional
    public int clearDeletedOnSource(String source, java.util.Collection<String> externalIds) {
        return externalIds.isEmpty() ? 0 : jpaRepository.clearDeletedOnSource(source, externalIds);
    }

    @Override
    public long count() {
        return jpaRepository.count();
    }

    @Override
    public long countMeasuredPowerActivities() {
        return jpaRepository.countMeasuredPowerActivities();
    }

    @Override
    public long countEstimatedPowerActivities() {
        return jpaRepository.countEstimatedPowerActivities();
    }

    @Override
    public long countUnknownPowerProvenanceActivities() {
        return jpaRepository.countUnknownPowerProvenanceActivities();
    }

    @Override
    public void deleteById(UUID id) {
        jpaRepository.deleteById(id);
    }

    @Override
    public void deleteAll() {
        jpaRepository.deleteAllInBatch();
    }

    @Override
    public Optional<OffsetDateTime> findLatestStartedAtBySource(String source) {
        return jpaRepository.findLatestStartedAtBySource(source);
    }

    @Override
    public Map<UUID, String> findNamesByIds(List<UUID> ids) {
        if (ids == null || ids.isEmpty()) return Map.of();
        Map<UUID, String> result = new LinkedHashMap<>();
        for (Object[] row : jpaRepository.findNamesByIds(ids)) {
            result.put((UUID) row[0], (String) row[1]);
        }
        return result;
    }

    @Override
    public List<OffsetDateTime> findAllStartTimes() {
        return jpaRepository.findAllStartTimes();
    }

    @Override
    public List<Activity> findByIds(List<UUID> ids) {
        if (ids == null || ids.isEmpty()) return List.of();
        return jpaRepository.findAllById(ids).stream().map(mapper::toDomain).toList();
    }

    @Override
    @org.springframework.transaction.annotation.Transactional
    public void updateLaps(UUID id, List<pl.strava.analizator.domain.vo.Lap> laps) {
        jpaRepository.updateLaps(id, mapper.lapsToMaps(laps));
    }
}
