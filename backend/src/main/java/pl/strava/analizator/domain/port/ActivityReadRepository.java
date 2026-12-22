package pl.strava.analizator.domain.port;

import java.time.OffsetDateTime;
import java.util.Collection;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;

import pl.strava.analizator.domain.model.ActivityCorePage;
import pl.strava.analizator.domain.model.ActivityCoreView;

public interface ActivityReadRepository {

    /** @param sportType a stored type, {@code SportTypes.RIDES} for every bike ride, or null for any sport */
    ActivityCorePage findSummaries(String sportType, String query, OffsetDateTime from, OffsetDateTime to,
                                   int page, int size);

    Optional<ActivityCoreView> findCoreById(UUID id);

    /** Summary fields of these activities, in no particular order; unknown ids are left out. */
    List<ActivityCoreView> findCoresByIds(Collection<UUID> ids);

    /** Summary fields of every activity started in [from, to], newest first — no streams, for totals over many rides. */
    List<ActivityCoreView> findCoresBetween(OffsetDateTime from, OffsetDateTime to);

    /** Photo addresses of the activities that have any. */
    Map<UUID, List<String>> findPhotoUrls();

    /** Summary fields of every activity ever recorded, newest first. */
    default List<ActivityCoreView> findAllCores() {
        return findCoresBetween(OffsetDateTime.parse("1970-01-01T00:00:00Z"), OffsetDateTime.parse("9999-12-31T00:00:00Z"));
    }
}
