package pl.strava.analizator.application;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.anyShort;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.time.Clock;
import java.time.Instant;
import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.time.ZoneId;
import java.time.ZoneOffset;
import java.util.Optional;

import org.junit.jupiter.api.Test;

import pl.strava.analizator.domain.metrics.calculator.TrainingStressScoreCalculator;
import pl.strava.analizator.domain.model.Activity;
import pl.strava.analizator.domain.model.AthleteProfile;
import pl.strava.analizator.domain.port.FtpHistoryRepository;

class FtpHistoryServiceTest {

    private static final ZoneId WARSAW = ZoneId.of("Europe/Warsaw");
    // 23:30 UTC on 20 Dec is already 21 Dec in Warsaw
    private final Clock clock = Clock.fixed(Instant.parse("2026-12-20T23:30:00Z"), WARSAW);
    private final FtpHistoryRepository repository = mock(FtpHistoryRepository.class);
    private final FtpHistoryService service = new FtpHistoryService(repository, clock);

    @Test
    void theFirstChangeAlsoKeepsThePreviousFtpForOlderRides() {
        when(repository.isEmpty()).thenReturn(true);

        service.recordChange((short) 230, (short) 280);

        verify(repository).saveForDay(eq(LocalDate.EPOCH), eq((short) 230), anyString());
        verify(repository).saveForDay(eq(LocalDate.of(2026, 12, 21)), eq((short) 280), anyString());
    }

    @Test
    void laterChangesAddOnlyTodaysRow() {
        when(repository.isEmpty()).thenReturn(false);

        service.recordChange((short) 280, (short) 290);

        verify(repository, never()).saveForDay(eq(LocalDate.EPOCH), anyShort(), anyString());
        verify(repository).saveForDay(eq(LocalDate.of(2026, 12, 21)), eq((short) 290), anyString());
    }

    @Test
    void aFirstFtpWithoutAPreviousOneSeedsNothing() {
        when(repository.isEmpty()).thenReturn(true);

        service.recordChange(null, (short) 250);

        verify(repository, never()).saveForDay(eq(LocalDate.EPOCH), anyShort(), anyString());
        verify(repository).saveForDay(eq(LocalDate.of(2026, 12, 21)), eq((short) 250), anyString());
    }

    @Test
    void aRideUsesTheFtpValidOnItsLocalDate() {
        when(repository.findFtpOn(LocalDate.of(2026, 3, 2))).thenReturn(Optional.of((short) 230));
        AthleteProfile profile = AthleteProfile.builder().ftpWatts((short) 280).lthrBpm((short) 170).build();

        AthleteProfile dated = service.profileOn(profile, rideAt(OffsetDateTime.of(2026, 3, 1, 23, 30, 0, 0, ZoneOffset.UTC)));

        assertThat(dated.getFtpWatts()).isEqualTo((short) 230);
        assertThat(dated.getLthrBpm()).isEqualTo((short) 170);
    }

    @Test
    void withoutAHistoryRowTheProfileFtpIsUsed() {
        when(repository.findFtpOn(LocalDate.of(2026, 3, 1))).thenReturn(Optional.empty());
        AthleteProfile profile = AthleteProfile.builder().ftpWatts((short) 280).build();

        assertThat(service.profileOn(profile, rideAt(OffsetDateTime.of(2026, 3, 1, 8, 0, 0, 0, ZoneOffset.UTC))))
                .isSameAs(profile);
        assertThat(service.profileOn(profile, Activity.builder().build())).isSameAs(profile);
    }

    @Test
    void anOldRideKeepsItsTssAfterAnFtpRise() {
        when(repository.findFtpOn(LocalDate.of(2026, 3, 1))).thenReturn(Optional.of((short) 230));
        int[] power = new int[3600];
        java.util.Arrays.fill(power, 230);
        int[] time = new int[3600];
        for (int i = 0; i < time.length; i++) time[i] = i;
        Activity ride = rideAt(OffsetDateTime.of(2026, 3, 1, 8, 0, 0, 0, ZoneOffset.UTC)).toBuilder()
                .powerStream(power).timeStream(time).movingTimeSec(3600).build();
        AthleteProfile today = AthleteProfile.builder().ftpWatts((short) 280).build();

        double tss = ((Number) new TrainingStressScoreCalculator(new pl.strava.analizator.domain.metrics.calculator.NormalizedPowerCalculator()).calculate(ride, service.profileOn(today, ride))).doubleValue();

        assertThat(tss).isCloseTo(100.0, org.assertj.core.data.Offset.offset(1.0)); // 1 h at the FTP of that day
    }

    private static Activity rideAt(OffsetDateTime startedAt) {
        return Activity.builder().externalId("1").startedAt(startedAt).build();
    }
}
