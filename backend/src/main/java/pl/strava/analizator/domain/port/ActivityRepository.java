package pl.strava.analizator.domain.port;

import java.time.OffsetDateTime;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import java.util.Map;

import pl.strava.analizator.domain.model.Activity;

public interface ActivityRepository {

    Activity save(Activity activity);

    Optional<Activity> findById(UUID id);

    Optional<Activity> findByExternalIdAndSource(String externalId, String source);

    List<Activity> findByStartedAtBetween(OffsetDateTime from, OffsetDateTime to);

    List<Activity> findRecentActivities(int limit);

    List<Activity> findAll();

    /** Rewrites only the laps (lap metrics after a recalculation); the streams stay untouched. */
    void updateLaps(UUID id, List<pl.strava.analizator.domain.vo.Lap> laps);

    /** Ids only, newest first: a caller loads rides one by one instead of every stream at once. */
    List<UUID> findIdsBySource(String source);

    /**
     * What the sync needs to skip or update a stored ride, without loading its streams; also sees rides hidden as
     * deleted on the source. {@code processed}: the ride has metrics and a training effect.
     */
    Optional<SyncedRide> findSyncedRide(String externalId, String source);

    /** {@code ride} holds only id, name, sport types, trainer, commute, device name and start: never save it. */
    record SyncedRide(Activity ride, boolean hidden, boolean processed) {
    }

    /** External ids of visible rides of a source (rides flagged as deleted on the source are not listed). */
    List<String> findExternalIdsBySource(String source);

    /** Flags rides as deleted on their source: hidden from reads, row kept. Returns how many changed. */
    int markDeletedOnSource(String source, java.util.Collection<String> externalIds);

    /** Clears the flag of rides that are back on the source. Returns how many changed. */
    int clearDeletedOnSource(String source, java.util.Collection<String> externalIds);

    long count();

    long countMeasuredPowerActivities();

    long countEstimatedPowerActivities();

    long countUnknownPowerProvenanceActivities();

    void deleteById(UUID id);

    void deleteAll();


    Optional<OffsetDateTime> findLatestStartedAtBySource(String source);

    Map<UUID, String> findNamesByIds(List<UUID> ids);

    /** Start times of all activities, without loading the rows (streams are large). */
    List<OffsetDateTime> findAllStartTimes();

    List<Activity> findByIds(List<UUID> ids);
}
