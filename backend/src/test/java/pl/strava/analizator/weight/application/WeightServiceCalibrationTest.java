package pl.strava.analizator.weight.application;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import pl.strava.analizator.weight.application.dto.WeightOverviewDto;
import pl.strava.analizator.domain.model.ActivityCoreView;
import pl.strava.analizator.weight.domain.WeightRecord;
import pl.strava.analizator.domain.port.ActivityReadRepository;
import pl.strava.analizator.domain.port.AthleteProfileRepository;
import pl.strava.analizator.weight.domain.port.WeightRepository;

import java.math.BigDecimal;
import pl.strava.analizator.domain.model.AthleteProfile;
import pl.strava.analizator.weight.application.dto.AddWeightRequest;
import java.time.Instant;
import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class WeightServiceCalibrationTest {

    @Mock private WeightRepository weightRepository;
    @Mock private AthleteProfileRepository profileRepository;
    @Mock private ActivityReadRepository activityReadRepository;

    private WeightService weightService;

    @BeforeEach
    void setUp() {
        weightService = new WeightService(java.time.Clock.systemDefaultZone(), weightRepository, profileRepository, activityReadRepository);
    }

    private WeightRecord makeRecord(LocalDate date, double kg) {
        return WeightRecord.builder()
                .id(UUID.randomUUID())
                .weightKg(BigDecimal.valueOf(kg))
                .recordedDate(date)
                .createdAt(Instant.now())
                .build();
    }

    private static AthleteProfile maleProfile() {
        return AthleteProfile.builder().heightCm((short) 178).sex("MALE")
                .dateOfBirth(LocalDate.now().minusYears(30).minusDays(1)).build();
    }

    @Test
    void bmrNeedsHeightSexAndBirthDate() {
        when(profileRepository.findFirst()).thenReturn(Optional.of(
                AthleteProfile.builder().heightCm((short) 178).sex("MALE").build()));
        assertThat(weightService.calculateBmr(BigDecimal.valueOf(80))).isNull();
        when(profileRepository.findFirst()).thenReturn(Optional.empty());
        assertThat(weightService.calculateBmr(BigDecimal.valueOf(80))).isNull();
    }

    @Test
    void femaleBmrUsesMinus161() {
        when(profileRepository.findFirst()).thenReturn(Optional.of(maleProfile().toBuilder().sex("FEMALE").build()));
        // 10*60 + 6.25*178 - 5*30 - 161
        assertThat(weightService.calculateBmr(BigDecimal.valueOf(60))).isEqualTo(1401.5);
    }

    @Test
    void ridesWithoutCaloriesUseKjFromPowerOrMarkTheNeedPartial() {
        WeightRecord latest = makeRecord(LocalDate.now(), 80.0);
        when(weightRepository.findLatest()).thenReturn(Optional.of(latest));
        when(weightRepository.findAllOrderByDate()).thenReturn(List.of(latest));
        when(weightRepository.findActiveGoal()).thenReturn(Optional.empty());
        when(profileRepository.findFirst()).thenReturn(Optional.of(maleProfile()));
        ActivityCoreView powered = ActivityCoreView.builder().id(UUID.randomUUID()).deviceWatts(true)
                .avgPowerW((short) 200).movingTimeSec(3600).sportType("Ride").build(); // 720 kJ
        when(activityReadRepository.findCoresBetween(any(), any())).thenReturn(List.of(powered));

        WeightOverviewDto ok = weightService.getOverview();
        assertThat(ok.getWeeklyTrainingCalories()).isEqualByComparingTo("720");
        assertThat(ok.isEnergyNeedPartial()).isFalse();

        ActivityCoreView unknown = ActivityCoreView.builder().id(UUID.randomUUID()).movingTimeSec(3600).sportType("Ride").build();
        when(activityReadRepository.findCoresBetween(any(), any())).thenReturn(List.of(powered, unknown));
        assertThat(weightService.getOverview().isEnergyNeedPartial()).isTrue();

        ActivityCoreView walk = ActivityCoreView.builder().id(UUID.randomUUID()).movingTimeSec(3600).sportType("Walk").build();
        when(activityReadRepository.findCoresBetween(any(), any())).thenReturn(List.of(powered, walk));
        assertThat(weightService.getOverview().isEnergyNeedPartial()).isFalse();
    }

    private void stubNoActivities() {
        when(activityReadRepository.findCoresBetween(any(), any())).thenReturn(List.of());
    }

    @Test
    void aBackDatedWeightLeavesTheProfileOnTheNewestOne() {
        WeightRecord newest = makeRecord(LocalDate.now(), 78.0);
        AthleteProfile profile = AthleteProfile.builder().id(UUID.randomUUID()).weightKg(BigDecimal.valueOf(78.0)).ftpWatts((short) 250).build();
        when(weightRepository.findByDate(any())).thenReturn(Optional.empty());
        when(weightRepository.save(any())).thenAnswer(i -> i.getArgument(0));
        when(weightRepository.findLatest()).thenReturn(Optional.of(newest));
        when(profileRepository.findFirst()).thenReturn(Optional.of(profile));
        AddWeightRequest request = new AddWeightRequest();
        request.setRecordedDate(LocalDate.now().minusDays(30));
        request.setWeightKg(BigDecimal.valueOf(82.0));

        weightService.addWeight(request);

        org.mockito.Mockito.verify(profileRepository).save(org.mockito.ArgumentMatchers.argThat(saved ->
                saved.getWeightKg().compareTo(BigDecimal.valueOf(78.0)) == 0 && Short.valueOf((short) 250).equals(saved.getFtpWatts())));
    }

    @Test
    void getOverview_withNoTrainingData_usesBaseTdee() {
        WeightRecord latest = makeRecord(LocalDate.now(), 80.0);
        when(weightRepository.findLatest()).thenReturn(Optional.of(latest));
        when(weightRepository.findAllOrderByDate()).thenReturn(List.of(latest));
        when(weightRepository.findActiveGoal()).thenReturn(Optional.empty());
        when(profileRepository.findFirst()).thenReturn(Optional.of(maleProfile()));
        stubNoActivities();

        WeightOverviewDto result = weightService.getOverview();

        // BMR for 80kg, 178cm, 30y male = 10*80 + 6.25*178 - 5*30 + 5 = 800+1112.5-150+5 = 1767.5
        // TDEE sedentary = 1767.5 * 1.2 = 2121
        assertThat(result.getDailyCaloricNeed()).isNotNull();
        assertThat(result.getDailyCaloricNeed().intValue()).isBetween(2100, 2150);
    }

    @Test
    void getOverview_withTrainingCalories_addsTdee() {
        WeightRecord latest = makeRecord(LocalDate.now(), 80.0);
        when(weightRepository.findLatest()).thenReturn(Optional.of(latest));
        when(weightRepository.findAllOrderByDate()).thenReturn(List.of(latest));
        when(weightRepository.findActiveGoal()).thenReturn(Optional.empty());
        when(profileRepository.findFirst()).thenReturn(Optional.of(maleProfile()));

        // 2100 kcal from training in last 7 days → +300 kcal/day
        ActivityCoreView a1 = ActivityCoreView.builder().id(UUID.randomUUID()).calories(1050).build();
        ActivityCoreView a2 = ActivityCoreView.builder().id(UUID.randomUUID()).calories(1050).build();
        when(activityReadRepository.findCoresBetween(any(), any())).thenReturn(List.of(a1, a2));

        WeightOverviewDto result = weightService.getOverview();

        // 2121 + 300 = 2421
        assertThat(result.getDailyCaloricNeed()).isNotNull();
        assertThat(result.getDailyCaloricNeed().intValue()).isBetween(2400, 2450);
    }

    @Test
    void getOverview_withSufficientData_setsHighConfidence() {
        LocalDate today = LocalDate.now();
        List<WeightRecord> records = List.of(
                makeRecord(today.minusDays(21), 82.0),
                makeRecord(today.minusDays(14), 81.5),
                makeRecord(today.minusDays(7), 81.0),
                makeRecord(today, 80.5)
        );
        when(weightRepository.findLatest()).thenReturn(Optional.of(records.get(3)));
        when(weightRepository.findAllOrderByDate()).thenReturn(records);
        when(weightRepository.findActiveGoal()).thenReturn(Optional.empty());
        when(profileRepository.findFirst()).thenReturn(Optional.of(maleProfile()));
        stubNoActivities();

        WeightOverviewDto result = weightService.getOverview();

        assertThat(result.getDataConfidence()).isEqualTo("wysoki");
        assertThat(result.getDataConfidenceCode()).isEqualTo("HIGH");
    }

    @Test
    void getOverview_withFewMeasurements_setsLowConfidence() {
        WeightRecord latest = makeRecord(LocalDate.now(), 80.0);
        when(weightRepository.findLatest()).thenReturn(Optional.of(latest));
        when(weightRepository.findAllOrderByDate()).thenReturn(List.of(latest));
        when(weightRepository.findActiveGoal()).thenReturn(Optional.empty());
        when(profileRepository.findFirst()).thenReturn(Optional.of(maleProfile()));
        stubNoActivities();

        WeightOverviewDto result = weightService.getOverview();

        assertThat(result.getDataConfidence()).isEqualTo("niski");
    }

    @Test
    void getOverview_withWeeklyWeightChange_calculatesCorrectly() {
        LocalDate today = LocalDate.now();
        WeightRecord older = makeRecord(today.minusDays(7), 81.0);
        WeightRecord newer = makeRecord(today, 80.5);
        when(weightRepository.findLatest()).thenReturn(Optional.of(newer));
        when(weightRepository.findAllOrderByDate()).thenReturn(List.of(older, newer));
        when(weightRepository.findActiveGoal()).thenReturn(Optional.empty());
        when(profileRepository.findFirst()).thenReturn(Optional.of(maleProfile()));
        stubNoActivities();

        WeightOverviewDto result = weightService.getOverview();

        // -0.5 kg over 7 days = -0.5 kg/week
        assertThat(result.getWeeklyWeightChange()).isNotNull();
        assertThat(result.getWeeklyWeightChange().doubleValue()).isCloseTo(-0.5, org.assertj.core.data.Offset.offset(0.05));
    }

    @Test
    void aWaterSwingOneDayApartIsNoWeeklyTrend() {
        LocalDate monday = LocalDate.of(2026, 12, 14);
        assertThat(WeightService.weeklyTrend(List.of(makeRecord(monday, 80.0), makeRecord(monday.plusDays(1), 80.8)))).isNull();
    }

    @Test
    void theWeeklyTrendIsTheSlopeOfTheLastFourWeeks() {
        LocalDate start = LocalDate.of(2026, 11, 1);
        // -0.1 kg every other day with a +0.8 kg swing on the last day: the slope stays near -0.35 kg/week
        List<WeightRecord> history = new java.util.ArrayList<>();
        for (int day = 0; day <= 20; day += 2) history.add(makeRecord(start.plusDays(day), 80.0 - day * 0.05));
        history.add(makeRecord(start.plusDays(21), 80.0 - 20 * 0.05 + 0.8));

        double trend = WeightService.weeklyTrend(history).doubleValue();

        assertThat(trend).isBetween(-0.4, 0.0);
    }
}
