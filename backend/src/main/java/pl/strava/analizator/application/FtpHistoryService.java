package pl.strava.analizator.application;

import java.time.Clock;
import java.time.LocalDate;

import org.springframework.stereotype.Service;

import lombok.RequiredArgsConstructor;
import pl.strava.analizator.domain.model.Activity;
import pl.strava.analizator.domain.model.AthleteProfile;
import pl.strava.analizator.domain.port.FtpHistoryRepository;

/**
 * FTP valid on a ride's date: ride metrics (TSS, IF, laps, training effect) use it, so an FTP change does not
 * rewrite older rides. Planning and workouts keep today's FTP from the profile.
 */
@Service
@RequiredArgsConstructor
public class FtpHistoryService {

    private final FtpHistoryRepository repository;
    private final Clock clock;

    /** Records an FTP change from today (app timezone); the first change also keeps the old FTP for older rides. */
    public void recordChange(Short previousFtp, short newFtp) {
        if (repository.isEmpty() && previousFtp != null && previousFtp > 0 && previousFtp != newFtp) {
            repository.saveForDay(LocalDate.EPOCH, previousFtp, "profile-before-history");
        }
        repository.saveForDay(LocalDate.now(clock), newFtp, "profile");
    }

    /** The profile with the FTP valid on the ride's date; the profile's FTP when no history row covers it. */
    public AthleteProfile profileOn(AthleteProfile profile, Activity activity) {
        if (profile == null || activity == null || activity.getStartedAt() == null) {
            return profile;
        }
        LocalDate date = activity.getStartedAt().atZoneSameInstant(clock.getZone()).toLocalDate();
        return repository.findFtpOn(date)
                .filter(ftp -> !ftp.equals(profile.getFtpWatts()))
                .map(ftp -> profile.toBuilder().ftpWatts(ftp).build())
                .orElse(profile);
    }
}
