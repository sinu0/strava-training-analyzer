package pl.strava.analizator.gamification.application;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.argThat;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.math.BigDecimal;
import java.time.DayOfWeek;
import java.time.LocalDate;
import java.time.ZoneOffset;
import java.util.List;
import java.util.Optional;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import pl.strava.analizator.gamification.application.dto.AchievementDto;
import pl.strava.analizator.gamification.domain.Achievement;
import pl.strava.analizator.domain.model.ActivityCoreView;
import pl.strava.analizator.domain.model.AthleteProfile;
import pl.strava.analizator.gamification.domain.port.AchievementRepository;
import pl.strava.analizator.domain.port.ActivityReadRepository;
import pl.strava.analizator.domain.port.AthleteProfileRepository;

@ExtendWith(MockitoExtension.class)
class GamificationServiceTest {

    @Mock
    private AchievementRepository achievementRepository;
    @Mock
    private ActivityReadRepository activityReadRepository;
    @Mock
    private AthleteProfileRepository profileRepository;

    private GamificationService service;

    @BeforeEach
    void setUp() {
        service = new GamificationService(achievementRepository, activityReadRepository, profileRepository, java.time.Clock.systemDefaultZone());
    }

    @Test
    void getAchievements_returnsAllTenAchievements() {
        when(achievementRepository.findAll()).thenReturn(List.of());

        List<AchievementDto> result = service.getAchievements();

        assertThat(result).hasSize(10);
    }

    @Test
    void getAchievements_mergesStoredUnlockState() {
        Achievement stored = Achievement.builder()
                .id("weekly-100km")
                .name("old name")
                .unlocked(true)
                .unlockedAt(LocalDate.of(2024, 6, 1))
                .build();
        when(achievementRepository.findAll()).thenReturn(List.of(stored));

        List<AchievementDto> result = service.getAchievements();

        AchievementDto dto = result.stream().filter(a -> "weekly-100km".equals(a.getId())).findFirst().orElseThrow();
        assertThat(dto.isUnlocked()).isTrue();
        assertThat(dto.getUnlockedAt()).isEqualTo(LocalDate.of(2024, 6, 1));
        assertThat(dto.getName()).isEqualTo("Setka w tygodniu"); // definition name preserved
    }

    @Test
    void evaluateAll_unlocksWeekly100km_whenWeekHasAtLeast100km() {
        LocalDate monday = LocalDate.now().with(DayOfWeek.MONDAY);
        ActivityCoreView activity = ActivityCoreView.builder().sportType("cycling")
                .startedAt(monday.atStartOfDay().atOffset(ZoneOffset.UTC))
                .distanceM(BigDecimal.valueOf(110_000))
                .build();

        when(activityReadRepository.findAllCores()).thenReturn(List.of(activity));
        when(profileRepository.findFirst()).thenReturn(Optional.empty());
        when(achievementRepository.findById(anyString())).thenReturn(Optional.empty());
        when(achievementRepository.findAll()).thenReturn(List.of());

        service.evaluateAll();

        verify(achievementRepository).save(argThat(a -> "weekly-100km".equals(a.getId()) && a.isUnlocked()));
    }

    @Test
    void evaluateAll_aWeekOfRunningIsNotARidden100km() {
        LocalDate monday = LocalDate.now().with(DayOfWeek.MONDAY);
        ActivityCoreView run = ActivityCoreView.builder().sportType("running")
                .startedAt(monday.atStartOfDay().atOffset(ZoneOffset.UTC))
                .distanceM(BigDecimal.valueOf(110_000))
                .build();
        when(activityReadRepository.findAllCores()).thenReturn(List.of(run));
        when(profileRepository.findFirst()).thenReturn(Optional.empty());
        when(achievementRepository.findById(anyString())).thenReturn(Optional.empty());
        when(achievementRepository.findAll()).thenReturn(List.of());

        service.evaluateAll();

        verify(achievementRepository, org.mockito.Mockito.never()).save(argThat(a -> "weekly-100km".equals(a.getId())));
    }

    @Test
    void evaluateAll_doesNotUnlockWeekly100km_whenNoWeekReaches100km() {
        ActivityCoreView activity = ActivityCoreView.builder().sportType("cycling")
                .startedAt(LocalDate.now().atStartOfDay().atOffset(ZoneOffset.UTC))
                .distanceM(BigDecimal.valueOf(50_000))
                .build();

        when(activityReadRepository.findAllCores()).thenReturn(List.of(activity));
        when(profileRepository.findFirst()).thenReturn(Optional.empty());
        when(achievementRepository.findById(anyString())).thenReturn(Optional.empty());
        when(achievementRepository.findAll()).thenReturn(List.of());

        service.evaluateAll();

        verify(achievementRepository, never()).save(argThat(a -> "weekly-100km".equals(a.getId()) && a.isUnlocked()));
    }

    @Test
    void evaluateAll_unlocksFtp200_whenFtpAtLeast200() {
        when(activityReadRepository.findAllCores()).thenReturn(List.of());
        when(profileRepository.findFirst()).thenReturn(Optional.of(
                AthleteProfile.builder().ftpWatts((short) 210).build()));
        when(achievementRepository.findById(anyString())).thenReturn(Optional.empty());
        when(achievementRepository.findAll()).thenReturn(List.of());

        service.evaluateAll();

        verify(achievementRepository).save(argThat(a -> "ftp-200".equals(a.getId()) && a.isUnlocked()));
    }

    @Test
    void evaluateAll_doesNotUnlockFtp250_whenFtpBelow250() {
        when(activityReadRepository.findAllCores()).thenReturn(List.of());
        when(profileRepository.findFirst()).thenReturn(Optional.of(
                AthleteProfile.builder().ftpWatts((short) 240).build()));
        when(achievementRepository.findById(anyString())).thenReturn(Optional.empty());
        when(achievementRepository.findAll()).thenReturn(List.of());

        service.evaluateAll();

        verify(achievementRepository, never()).save(argThat(a -> "ftp-250".equals(a.getId()) && a.isUnlocked()));
    }

    @Test
    void evaluateAll_unlocksStreak7days_when7ConsecutiveDays() {
        LocalDate start = LocalDate.of(2024, 6, 3); // Monday
        List<ActivityCoreView> activities = java.util.stream.IntStream.range(0, 7)
                .mapToObj(i -> ActivityCoreView.builder()
                        .startedAt(start.plusDays(i).atStartOfDay().atOffset(ZoneOffset.UTC))
                        .build())
                .toList();

        when(activityReadRepository.findAllCores()).thenReturn(activities);
        when(profileRepository.findFirst()).thenReturn(Optional.empty());
        when(achievementRepository.findById(anyString())).thenReturn(Optional.empty());
        when(achievementRepository.findAll()).thenReturn(List.of());

        service.evaluateAll();

        verify(achievementRepository).save(argThat(a -> "streak-7days".equals(a.getId()) && a.isUnlocked()));
    }

    @Test
    void evaluateAll_doesNotUnlockStreak7days_whenLessThan7ConsecutiveDays() {
        LocalDate start = LocalDate.of(2024, 6, 3);
        List<ActivityCoreView> activities = List.of(
                ActivityCoreView.builder().startedAt(start.atStartOfDay().atOffset(ZoneOffset.UTC)).build(),
                ActivityCoreView.builder().startedAt(start.plusDays(1).atStartOfDay().atOffset(ZoneOffset.UTC)).build(),
                ActivityCoreView.builder().startedAt(start.plusDays(2).atStartOfDay().atOffset(ZoneOffset.UTC)).build(),
                ActivityCoreView.builder().startedAt(start.plusDays(4).atStartOfDay().atOffset(ZoneOffset.UTC)).build(), // gap!
                ActivityCoreView.builder().startedAt(start.plusDays(5).atStartOfDay().atOffset(ZoneOffset.UTC)).build(),
                ActivityCoreView.builder().startedAt(start.plusDays(6).atStartOfDay().atOffset(ZoneOffset.UTC)).build()
        );

        when(activityReadRepository.findAllCores()).thenReturn(activities);
        when(profileRepository.findFirst()).thenReturn(Optional.empty());
        when(achievementRepository.findById(anyString())).thenReturn(Optional.empty());
        when(achievementRepository.findAll()).thenReturn(List.of());

        service.evaluateAll();

        verify(achievementRepository, never()).save(argThat(a -> "streak-7days".equals(a.getId()) && a.isUnlocked()));
    }

    @Test
    void evaluateAll_alreadyUnlockedAchievement_notSavedAgain() {
        Achievement alreadyUnlocked = Achievement.builder()
                .id("weekly-100km")
                .unlocked(true)
                .unlockedAt(LocalDate.now().minusDays(5))
                .build();

        LocalDate monday = LocalDate.now().with(DayOfWeek.MONDAY);
        ActivityCoreView activity = ActivityCoreView.builder().sportType("cycling")
                .startedAt(monday.atStartOfDay().atOffset(ZoneOffset.UTC))
                .distanceM(BigDecimal.valueOf(110_000))
                .build();

        when(activityReadRepository.findAllCores()).thenReturn(List.of(activity));
        when(profileRepository.findFirst()).thenReturn(Optional.empty());
        when(achievementRepository.findById(anyString())).thenReturn(Optional.empty());
        when(achievementRepository.findById("weekly-100km")).thenReturn(Optional.of(alreadyUnlocked));
        when(achievementRepository.findAll()).thenReturn(List.of(alreadyUnlocked));

        service.evaluateAll();

        verify(achievementRepository, never()).save(argThat(a -> "weekly-100km".equals(a.getId())));
    }

    @Test
    void evaluateAll_unlocksElevation10000m_whenTotalElevationSufficent() {
        LocalDate monday = LocalDate.now().with(DayOfWeek.MONDAY);
        ActivityCoreView activity = ActivityCoreView.builder().sportType("cycling")
                .startedAt(monday.atStartOfDay().atOffset(ZoneOffset.UTC))
                .elevationGainM(BigDecimal.valueOf(11_000))
                .build();

        when(activityReadRepository.findAllCores()).thenReturn(List.of(activity));
        when(profileRepository.findFirst()).thenReturn(Optional.empty());
        when(achievementRepository.findById(anyString())).thenReturn(Optional.empty());
        when(achievementRepository.findAll()).thenReturn(List.of());

        service.evaluateAll();

        verify(achievementRepository).save(argThat(a -> "elevation-10000m".equals(a.getId()) && a.isUnlocked()));
    }

    @Test
    void evaluateAll_returnsAllAchievements() {
        when(activityReadRepository.findAllCores()).thenReturn(List.of());
        when(profileRepository.findFirst()).thenReturn(Optional.empty());
        when(achievementRepository.findById(anyString())).thenReturn(Optional.empty());
        when(achievementRepository.findAll()).thenReturn(List.of());

        List<AchievementDto> result = service.evaluateAll();

        assertThat(result).hasSize(10);
    }

    @Test
    void evaluateAll_oneBigClimbUnlocksGoralBesideAShortSpin() {
        LocalDate monday = LocalDate.of(2026, 6, 1);
        when(activityReadRepository.findAllCores()).thenReturn(List.of(
                ride(monday, 60_000, 1500), ride(monday.plusDays(1), 20_000, 200)));
        when(profileRepository.findFirst()).thenReturn(Optional.empty());
        when(achievementRepository.findById(anyString())).thenReturn(Optional.empty());
        when(achievementRepository.findAll()).thenReturn(List.of());

        service.evaluateAll();

        verify(achievementRepository).save(argThat(a -> "elevation-1000m".equals(a.getId()) && a.isUnlocked()));
    }

    @Test
    void evaluateAll_aThousandKmNeedsFourWeeksInARow() {
        LocalDate monday = LocalDate.of(2026, 1, 5);
        // 250 km in four weeks spread over the year
        when(activityReadRepository.findAllCores()).thenReturn(List.of(ride(monday, 250_000, 0),
                ride(monday.plusWeeks(10), 250_000, 0), ride(monday.plusWeeks(20), 250_000, 0), ride(monday.plusWeeks(30), 250_000, 0)));
        when(profileRepository.findFirst()).thenReturn(Optional.empty());
        when(achievementRepository.findById(anyString())).thenReturn(Optional.empty());
        when(achievementRepository.findAll()).thenReturn(List.of());

        service.evaluateAll();

        verify(achievementRepository, org.mockito.Mockito.never()).save(argThat(a -> "monthly-1000km".equals(a.getId())));
    }

    private static ActivityCoreView ride(LocalDate day, int distanceM, int elevationM) {
        return ActivityCoreView.builder().sportType("cycling").startedAt(day.atTime(10, 0).atOffset(ZoneOffset.UTC))
                .distanceM(BigDecimal.valueOf(distanceM)).elevationGainM(BigDecimal.valueOf(elevationM)).build();
    }

    @Test
    void evaluateAll_datesTheBadgeByTheRideThatMetTheCondition() {
        ActivityCoreView first = ActivityCoreView.builder().sportType("cycling")
                .startedAt(java.time.OffsetDateTime.of(2024, 3, 4, 8, 0, 0, 0, ZoneOffset.UTC))
                .distanceM(BigDecimal.valueOf(60_000)).build();
        ActivityCoreView second = first.toBuilder()
                .startedAt(java.time.OffsetDateTime.of(2024, 3, 6, 8, 0, 0, 0, ZoneOffset.UTC)).build();
        ActivityCoreView later = first.toBuilder()
                .startedAt(java.time.OffsetDateTime.of(2024, 3, 8, 8, 0, 0, 0, ZoneOffset.UTC)).build();
        when(activityReadRepository.findAllCores()).thenReturn(List.of(later, first, second));
        when(profileRepository.findFirst()).thenReturn(Optional.empty());
        when(achievementRepository.findById(anyString())).thenReturn(Optional.empty());
        when(achievementRepository.findAll()).thenReturn(List.of());

        service.evaluateAll();

        verify(achievementRepository).save(argThat(a -> "weekly-100km".equals(a.getId())
                && LocalDate.of(2024, 3, 6).equals(a.getUnlockedAt())));
    }
}
