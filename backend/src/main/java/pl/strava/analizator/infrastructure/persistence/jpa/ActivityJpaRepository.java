package pl.strava.analizator.infrastructure.persistence.jpa;

import java.time.OffsetDateTime;
import java.util.Collection;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import pl.strava.analizator.infrastructure.persistence.entity.ActivityEntity;

@Repository
public interface ActivityJpaRepository extends JpaRepository<ActivityEntity, UUID>, JpaSpecificationExecutor<ActivityEntity> {

    // native: the sync must also see rides hidden as deleted on Strava, or it would re-import them into the unique key
    @Query(value = "SELECT * FROM activities WHERE external_id = :externalId AND source = :source", nativeQuery = true)
    Optional<ActivityEntity> findByExternalIdAndSource(@Param("externalId") String externalId, @Param("source") String source);

    // native for the same reason; no streams: the sync decides skip/update from these columns alone
    @Query(value = """
            SELECT a.id, a.name, a.sport_type, a.strava_sport_type, a.trainer, a.commute, a.device_name,
                   a.deleted_on_source_at IS NOT NULL AS hidden,
                   EXISTS (SELECT 1 FROM activity_metrics m WHERE m.activity_id = a.id)
                       AND EXISTS (SELECT 1 FROM activity_training_effects e WHERE e.activity_id = a.id) AS processed
            FROM activities a WHERE a.external_id = :externalId AND a.source = :source
            """, nativeQuery = true)
    List<Object[]> findSyncedRide(@Param("externalId") String externalId, @Param("source") String source);

    /** Visible rides only (entity restriction). */
    @Query("SELECT a.externalId FROM ActivityEntity a WHERE a.source = :source AND a.externalId IS NOT NULL")
    List<String> findExternalIdsBySource(@Param("source") String source);

    // native and only unflagged rows: a ride already hidden keeps its date and does not count as a change
    @Modifying
    @Query(value = "UPDATE activities SET deleted_on_source_at = :now WHERE source = :source AND deleted_on_source_at IS NULL AND external_id IN (:ids)", nativeQuery = true)
    int markDeletedOnSource(@Param("source") String source, @Param("ids") java.util.Collection<String> ids, @Param("now") java.time.Instant now);

    @Modifying
    @Query(value = "UPDATE activities SET deleted_on_source_at = NULL WHERE source = :source AND deleted_on_source_at IS NOT NULL AND external_id IN (:ids)", nativeQuery = true)
    int clearDeletedOnSource(@Param("source") String source, @Param("ids") java.util.Collection<String> ids);

    @Query("SELECT a FROM ActivityEntity a WHERE a.startedAt >= :from AND a.startedAt < :to ORDER BY a.startedAt DESC")
    List<ActivityEntity> findByStartedAtBetweenOrderByStartedAtDesc(@Param("from") OffsetDateTime from, @Param("to") OffsetDateTime to);

    @Query("SELECT a FROM ActivityEntity a WHERE a.sportType = :sportType AND a.startedAt >= :from AND a.startedAt < :to ORDER BY a.startedAt DESC")
    List<ActivityEntity> findBySportTypeAndStartedAtBetweenOrderByStartedAtDesc(
            @Param("sportType") String sportType, @Param("from") OffsetDateTime from, @Param("to") OffsetDateTime to);

    Page<ActivityEntity> findAllByOrderByStartedAtDesc(Pageable pageable);

    @Query("SELECT a.id FROM ActivityEntity a WHERE a.source = :source ORDER BY a.startedAt DESC")
    List<java.util.UUID> findIdsBySource(@Param("source") String source);

    @Query("SELECT COUNT(a) FROM ActivityEntity a WHERE a.deviceWatts = true")
    long countMeasuredPowerActivities();

    @Query("SELECT COUNT(a) FROM ActivityEntity a WHERE a.deviceWatts = false")
    long countEstimatedPowerActivities();

    @Query("""
            SELECT COUNT(a) FROM ActivityEntity a
            WHERE a.deviceWatts IS NULL AND (a.avgPowerW IS NOT NULL OR a.maxPowerW IS NOT NULL)
            """)
    long countUnknownPowerProvenanceActivities();

    @Query("SELECT MAX(a.startedAt) FROM ActivityEntity a WHERE a.source = :source")
    Optional<OffsetDateTime> findLatestStartedAtBySource(String source);

    @Query(value = """
            SELECT a.id AS id, a.externalId AS externalId, a.source AS source,
                   a.sportType AS sportType, a.stravaSportType AS stravaSportType,
                   a.trainer AS trainer, a.deviceName AS deviceName, a.name AS name, a.description AS description,
                   a.startedAt AS startedAt, a.elapsedTimeSec AS elapsedTimeSec,
                   a.movingTimeSec AS movingTimeSec, a.distanceM AS distanceM,
                   a.elevationGainM AS elevationGainM, a.elevationLossM AS elevationLossM,
                   a.avgSpeedMs AS avgSpeedMs, a.maxSpeedMs AS maxSpeedMs,
                   a.avgHeartrate AS avgHeartrate, a.maxHeartrate AS maxHeartrate,
                   a.avgPowerW AS avgPowerW, a.deviceWatts AS deviceWatts, a.maxPowerW AS maxPowerW,
                   a.avgCadence AS avgCadence, a.maxCadence AS maxCadence,
                   a.calories AS calories, a.relativeEffort AS relativeEffort, a.avgTempC AS avgTempC,
                   a.summaryPolyline AS summaryPolyline, a.createdAt AS createdAt,
                   a.updatedAt AS updatedAt
            FROM ActivityEntity a
            WHERE (:anySport = TRUE OR LOWER(a.sportType) IN :sportTypes)
              AND (:searchQuery IS NULL
                   OR LOWER(COALESCE(a.name, '')) LIKE CONCAT('%', :searchQuery, '%')
                   OR LOWER(COALESCE(a.description, '')) LIKE CONCAT('%', :searchQuery, '%')
                   OR LOWER(COALESCE(a.sportType, '')) LIKE CONCAT('%', :searchQuery, '%'))
              AND a.startedAt >= :fromDate
              AND a.startedAt < :toDate
            ORDER BY a.startedAt DESC
            """,
            countQuery = """
            SELECT COUNT(a) FROM ActivityEntity a
            WHERE (:anySport = TRUE OR LOWER(a.sportType) IN :sportTypes)
              AND (:searchQuery IS NULL
                   OR LOWER(COALESCE(a.name, '')) LIKE CONCAT('%', :searchQuery, '%')
                   OR LOWER(COALESCE(a.description, '')) LIKE CONCAT('%', :searchQuery, '%')
                   OR LOWER(COALESCE(a.sportType, '')) LIKE CONCAT('%', :searchQuery, '%'))
              AND a.startedAt >= :fromDate
              AND a.startedAt < :toDate
            """)
    Page<ActivityCoreProjection> findV2Summaries(
            @Param("anySport") boolean anySport,
            @Param("sportTypes") Collection<String> sportTypes,
            @Param("searchQuery") String searchQuery,
            @Param("fromDate") OffsetDateTime from,
            @Param("toDate") OffsetDateTime to,
            Pageable pageable);

    @Query("""
            SELECT a.id AS id, a.externalId AS externalId, a.source AS source,
                   a.sportType AS sportType, a.stravaSportType AS stravaSportType,
                   a.trainer AS trainer, a.deviceName AS deviceName, a.name AS name, a.description AS description,
                   a.startedAt AS startedAt, a.elapsedTimeSec AS elapsedTimeSec,
                   a.movingTimeSec AS movingTimeSec, a.distanceM AS distanceM,
                   a.elevationGainM AS elevationGainM, a.elevationLossM AS elevationLossM,
                   a.avgSpeedMs AS avgSpeedMs, a.maxSpeedMs AS maxSpeedMs,
                   a.avgHeartrate AS avgHeartrate, a.maxHeartrate AS maxHeartrate,
                   a.avgPowerW AS avgPowerW, a.deviceWatts AS deviceWatts, a.maxPowerW AS maxPowerW,
                   a.avgCadence AS avgCadence, a.maxCadence AS maxCadence,
                   a.calories AS calories, a.relativeEffort AS relativeEffort, a.avgTempC AS avgTempC,
                   a.summaryPolyline AS summaryPolyline, a.createdAt AS createdAt,
                   a.updatedAt AS updatedAt
            FROM ActivityEntity a WHERE a.id IN :ids
            """)
    List<ActivityCoreProjection> findV2CoresByIdIn(@Param("ids") Collection<UUID> ids);

    interface PhotosProjection {
        UUID getId();
        List<String> getPhotoUrls();
    }

    @Query("SELECT a.id AS id, a.photoUrls AS photoUrls FROM ActivityEntity a WHERE a.photoUrls IS NOT NULL")
    List<PhotosProjection> findPhotos();

    @Query(value = """
            SELECT a.id FROM activities a
            WHERE a.source = 'strava' AND a.deleted_on_source_at IS NULL
              AND NOT EXISTS (SELECT 1 FROM segment_activity_imports sai WHERE sai.activity_id = a.id)
            ORDER BY a.started_at DESC
            """, nativeQuery = true)
    List<UUID> findActivitiesNeedingSegmentScan(Pageable pageable);

    @Query(value = """
            SELECT COUNT(*) FROM activities a
            WHERE a.source = 'strava' AND a.deleted_on_source_at IS NULL
              AND NOT EXISTS (SELECT 1 FROM segment_activity_imports sai WHERE sai.activity_id = a.id)
            """, nativeQuery = true)
    long countActivitiesNeedingSegmentScan();

    @Query(value = """
            SELECT se.activity_id AS activityId,
                   COUNT(*)::integer AS segmentCount,
                   COUNT(*) FILTER (WHERE se.record_at_time)::integer AS newRecordCount
            FROM segment_efforts se
            WHERE se.activity_id IN (:activityIds)
            GROUP BY se.activity_id
            """, nativeQuery = true)
    List<ActivitySegmentStatsProjection> summarizeSegments(@Param("activityIds") List<UUID> activityIds);

    @Query("SELECT a.id, a.name FROM ActivityEntity a WHERE a.id IN :ids")
    List<Object[]> findNamesByIds(@Param("ids") List<UUID> ids);

    @Query("SELECT a.startedAt FROM ActivityEntity a WHERE a.startedAt IS NOT NULL")
    List<java.time.OffsetDateTime> findAllStartTimes();

    // a bulk update writes the one column: saving the whole entity would rewrite every stream (TOAST bloat)
    @Modifying
    @Query("UPDATE ActivityEntity a SET a.laps = :laps WHERE a.id = :id")
    void updateLaps(@Param("id") UUID id, @Param("laps") List<java.util.Map<String, Object>> laps);
}
