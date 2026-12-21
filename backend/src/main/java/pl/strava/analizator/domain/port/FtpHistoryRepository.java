package pl.strava.analizator.domain.port;

import java.time.LocalDate;
import java.util.Optional;

/** Dated FTP values: each row is valid from its date until the next one. */
public interface FtpHistoryRepository {

    /** FTP of the latest row valid on {@code date}; empty when every row is newer or there is none. */
    Optional<Short> findFtpOn(LocalDate date);

    boolean isEmpty();

    /** Stores the FTP valid from {@code validFrom}; a row of the same day is replaced. */
    void saveForDay(LocalDate validFrom, short ftpWatts, String source);
}
