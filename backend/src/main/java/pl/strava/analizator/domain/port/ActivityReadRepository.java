package pl.strava.analizator.domain.port;

import java.time.OffsetDateTime;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import pl.strava.analizator.domain.model.ActivityCorePage;
import pl.strava.analizator.domain.model.ActivityCoreView;

public interface ActivityReadRepository {

    ActivityCorePage findSummaries(String sportType, String query, OffsetDateTime from, OffsetDateTime to,
                                   int page, int size);

    Optional<ActivityCoreView> findCoreById(UUID id);

    /** Summary fields of every activity started in [from, to], newest first — no streams, for totals over many rides. */
    List<ActivityCoreView> findCoresBetween(OffsetDateTime from, OffsetDateTime to);
}
