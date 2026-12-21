package pl.strava.analizator.gamification.application;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.lenient;
import static org.mockito.Mockito.when;

import java.math.BigDecimal;
import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import java.util.List;
import java.util.Locale;
import java.util.Map;

import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Spy;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import pl.strava.analizator.domain.model.ActivityCoreView;
import pl.strava.analizator.domain.port.ActivityReadRepository;

@ExtendWith(MockitoExtension.class)
class SeasonWrappedServiceTest {

    @Mock
    private ActivityReadRepository activityReadRepository;

    @Mock
    private StreakService streakService;

    @Spy
    private java.time.Clock clock = java.time.Clock.fixed(java.time.Instant.parse("2025-01-01T00:00:00Z"), ZoneOffset.UTC);

    @InjectMocks
    private SeasonWrappedService service;

    private Locale previous;

    @BeforeEach
    void pinLocale() {
        previous = Locale.getDefault();
        Locale.setDefault(Locale.ROOT); // String.format("%.1f") must print a dot
        lenient().when(streakService.getStreakStats())
                .thenReturn(Map.of("longestStreak", 2, "totalActiveDays", 3, "currentStreak", 0));
    }

    @AfterEach
    void restoreLocale() {
        Locale.setDefault(previous);
    }

    private static ActivityCoreView ride(String name, int month, int day, int hour, double km, double elev, Integer movingSec) {
        return ActivityCoreView.builder()
                .name(name)
                .sportType("cycling")
                .startedAt(OffsetDateTime.of(2024, month, day, hour, 30, 0, 0, ZoneOffset.UTC))
                .distanceM(BigDecimal.valueOf(km * 1000))
                .elevationGainM(BigDecimal.valueOf(elev))
                .movingTimeSec(movingSec)
                .build();
    }

    @Test
    void countsRidesOnlyNotGymOrRuns() {
        ActivityCoreView gym = ride("Gym", 1, 8, 18, 0, 0, 3600).toBuilder().sportType("strength").build();
        ActivityCoreView run = ride("Run", 1, 9, 7, 10, 50, 3000).toBuilder().sportType("running").build();
        when(activityReadRepository.findCoresBetween(any(), any())).thenReturn(List.of(ride("A", 1, 6, 8, 100, 1000, 3600), gym, run));

        Map<String, Object> r = service.generate(2024);

        assertThat(r).containsEntry("totalRides", 1).containsEntry("totalKm", 100.0).containsEntry("totalHours", 1.0);
    }

    @Test
    void aggregatesTotalsAndFavourites() {
        // 2024-01-06 is Saturday, 2024-01-07 Sunday, 2024-02-03 Saturday
        when(activityReadRepository.findCoresBetween(any(), any())).thenReturn(List.of(
                ride("A", 1, 6, 8, 100, 1000, 3600),
                ride("B", 1, 7, 8, 50, 500, 7200),
                ride("C", 2, 3, 18, 150, 2000, 3600)));

        Map<String, Object> r = service.generate(2024);

        assertThat(r).containsEntry("year", 2024)
                .containsEntry("totalKm", 300.0)
                .containsEntry("totalElevation", 3500.0)
                .containsEntry("totalHours", 4.0)
                .containsEntry("totalRides", 3)
                .containsEntry("averageKmPerRide", 100.0)
                .containsEntry("bestMonth", "Styczeń") // 3 h in Jan vs 1 h in Feb
                .containsEntry("favoriteTime", "08:00")
                .containsEntry("favoriteDay", "Sobota")
                .containsEntry("longestStreak", 2)
                .containsEntry("totalActiveDays", 3)
                .containsEntry("longestRideKm", 150.0)
                .containsEntry("longestRideName", "C")
                .containsEntry("mostElevationM", 2000.0)
                .containsEntry("mostElevationName", "C")
                .containsEntry("distanceFun", "1.0 × Warszawa–Kraków (300 km)")
                .containsEntry("elevationFun", "1.4 × Rysy (2499 m n.p.m.)");
    }

    @Test
    void emptySeasonGivesZerosAndPlaceholders() {
        when(activityReadRepository.findCoresBetween(any(), any())).thenReturn(List.of());

        Map<String, Object> r = service.generate(2024);

        assertThat(r).containsEntry("totalRides", 0)
                .containsEntry("totalKm", 0.0)
                .containsEntry("averageKmPerRide", 0.0)
                .containsEntry("bestMonth", "—")
                .containsEntry("favoriteTime", "—")
                .containsEntry("favoriteDay", "—")
                .doesNotContainKeys("longestRideKm", "mostElevationM");
    }

    @Test
    void nullDistanceElevationAndMovingTimeCountAsZero() {
        ActivityCoreView bare = ActivityCoreView.builder().name("bare").sportType("cycling")
                .startedAt(OffsetDateTime.of(2024, 3, 4, 7, 0, 0, 0, ZoneOffset.UTC)).build();
        when(activityReadRepository.findCoresBetween(any(), any())).thenReturn(List.of(bare));

        Map<String, Object> r = service.generate(2024);

        assertThat(r).containsEntry("totalRides", 1)
                .containsEntry("totalKm", 0.0)
                .containsEntry("totalHours", 0.0)
                .containsEntry("bestMonth", "Marzec")
                .containsEntry("favoriteDay", "Poniedziałek");
    }
}
