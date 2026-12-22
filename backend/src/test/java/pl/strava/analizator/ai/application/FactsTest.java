package pl.strava.analizator.ai.application;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyList;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

import java.math.BigDecimal;
import java.time.Clock;
import java.time.Instant;
import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.time.ZoneId;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import pl.strava.analizator.domain.hrmodel.RideCardiacCost;
import pl.strava.analizator.domain.model.ActivityCoreView;
import pl.strava.analizator.domain.model.ActivityTrainingEffect;
import pl.strava.analizator.domain.model.TrainingPlan;
import pl.strava.analizator.domain.port.ActivityMetricRepository;
import pl.strava.analizator.domain.port.ActivityReadRepository;
import pl.strava.analizator.domain.port.ActivityTrainingEffectRepository;
import pl.strava.analizator.domain.port.DailyMetricRepository;
import pl.strava.analizator.domain.port.HrModelRepository;
import pl.strava.analizator.domain.port.TrainingPlanRepository;
import pl.strava.analizator.domain.port.TrainingStateRepository;
import pl.strava.analizator.domain.state.DailyTrainingState;
import pl.strava.analizator.domain.state.TrainingState;
import pl.strava.analizator.form.domain.DailyFormScore;
import pl.strava.analizator.form.domain.FormClass;
import pl.strava.analizator.form.domain.port.FormScoreRepository;

/** Exactly what leaves the app: every line of both texts' data. */
class FactsTest {

    private static final LocalDate DAY = LocalDate.of(2026, 9, 4);

    private final ActivityReadRepository activities = mock(ActivityReadRepository.class);
    private final ActivityMetricRepository metrics = mock(ActivityMetricRepository.class);
    private final ActivityTrainingEffectRepository effects = mock(ActivityTrainingEffectRepository.class);
    private final DailyMetricRepository daily = mock(DailyMetricRepository.class);
    private final TrainingStateRepository states = mock(TrainingStateRepository.class);
    private final FormScoreRepository forms = mock(FormScoreRepository.class);
    private final TrainingPlanRepository plans = mock(TrainingPlanRepository.class);
    private final HrModelRepository hrModel = mock(HrModelRepository.class);
    private final Clock clock = Clock.fixed(Instant.parse("2026-09-04T05:00:00Z"), ZoneId.of("Europe/Warsaw"));
    private final DayFacts dayFacts = new DayFacts(activities, metrics, effects, daily, states, forms, plans, clock);
    private final RideFacts rideFacts = new RideFacts(activities, metrics, effects, hrModel, forms, clock);

    // 23:30 UTC on 31 August is 1 September in Warsaw
    private final ActivityCoreView ride = ActivityCoreView.builder().id(UUID.randomUUID()).sportType("cycling")
            .name("Private name").description("Private note").summaryPolyline("private-route")
            .startedAt(OffsetDateTime.parse("2026-08-31T23:30:00Z")).movingTimeSec(4500).distanceM(new BigDecimal("31640"))
            .elevationGainM(new BigDecimal("148")).avgSpeedMs(new BigDecimal("7.03")).avgHeartrate((short) 143).maxHeartrate((short) 167)
            .deviceWatts(true).avgPowerW((short) 162).maxPowerW((short) 1378).build();

    @BeforeEach
    void setUp() {
        when(activities.findCoresBetween(any(), any())).thenReturn(List.of(ride));
        when(metrics.findNumericValues(anyList(), eq("training_stress_score"))).thenReturn(Map.of(ride.getId(), new BigDecimal("84.6")));
        when(effects.findByActivityId(ride.getId())).thenReturn(Optional.of(ActivityTrainingEffect.builder().primaryBenefit("THRESHOLD")
                .aerobicTe(new BigDecimal("2.5")).anaerobicTe(new BigDecimal("3.5")).recoveryTimeHours(10).details(Map.of("ftp", 230, "lthr", 171)).build()));
        when(states.findLatest()).thenReturn(Optional.empty());
        when(forms.findDailyScores(any(), any())).thenReturn(List.of());
        when(forms.findActivityScore(any())).thenReturn(Optional.empty());
        when(plans.findByDateRange(any(), any())).thenReturn(List.of());
        when(hrModel.findRide(any())).thenReturn(Optional.of(new RideCardiacCost(ride.getId(), -0.64, List.of())));
        when(daily.findNumericValue(any(), any())).thenReturn(Optional.empty());
        load("ctl", "38.2");
        load("atl", "45.4");
        load("tsb", "-7.2");
        when(daily.findNumericSeries(eq("daily_tss"), any())).thenReturn(Map.of(
                DAY.minusDays(3), new BigDecimal("85"), DAY.minusDays(5), new BigDecimal("316"), DAY.minusDays(20), new BigDecimal("899")));
    }

    @Test
    void fullDay() {
        when(states.findLatest()).thenReturn(Optional.of(new DailyTrainingState(DAY.minusDays(3), TrainingState.NEUTRAL, TrainingState.NEUTRAL,
                0.21, null, Math.log(1.041), null, List.of("FORM_UP", "NEW_CODE"))));
        when(forms.findDailyScores(DAY.minusDays(7), DAY)).thenReturn(List.of(
                new DailyFormScore(DAY.minusDays(3), Math.log(1.115), Math.log(0.989), null, null, FormClass.GOOD, 0.92, 1, 4)));
        when(plans.findByDateRange(DAY, DAY)).thenReturn(List.of(TrainingPlan.builder().plannedType("SWEET_SPOT")
                .plannedDescription("Sweet Spot 3×15").plannedDurationMin(80).plannedTss(new BigDecimal("95")).notes("Private note").build()));

        assertThat(dayFacts.of(DAY)).contains("""
                Data: 2026-09-04
                Dzień tygodnia: piątek
                Obciążenie:
                  Kondycja (CTL): 38
                  Zmęczenie (ATL): 45
                  Świeżość (TSB): -7
                  Ocena świeżości (TSB): równowaga
                  TSS wczoraj: 0
                  TSS z ostatnich 7 dni: 401
                  Średni tygodniowy TSS z 28 dni: 325
                  Ocena obciążenia z 7 dni względem zwykłego tygodnia: więcej niż zwykle
                  Liczba przejazdów w ostatnich 7 dniach: 1
                Ostatni przejazd:
                  Ile dni temu: 3
                  Czas (min): 75
                  TSS: 85
                  Główny efekt treningu: próg
                Stan treningowy:
                  Ile dni temu: 3
                  Stan: neutralny
                  Koszt sercowy (uderzenia/min ponad oczekiwane dla tej mocy): 0.2
                  Forma moc/tętno vs baza (%): 4.1
                  Powody: forma rośnie
                Forma dnia (prędkość na znanych odcinkach):
                  Ile dni temu: 3
                  Ocena formy: dobra
                  Indeks formy (%): 11.5
                  Trend formy (%): -1.1
                  Pewność (%): 92
                Zaplanowany trening:
                  Typ: sweet spot (tuż pod progiem)
                  Opis: Sweet Spot 3×15
                  Czas (min): 80
                  TSS: 95
                """);
    }

    @Test
    void oldOrUncertainFormIsLeftOutAndAMissingPlanIsSaid() {
        when(states.findLatest()).thenReturn(Optional.of(new DailyTrainingState(DAY.minusDays(8), TrainingState.ACUTE_FATIGUE,
                TrainingState.ACUTE_FATIGUE, 3.0, null, null, null, List.of())));
        when(forms.findDailyScores(any(), any())).thenReturn(List.of(
                new DailyFormScore(DAY.minusDays(1), 0.1, null, null, null, FormClass.GOOD, 0.49, 1, 4),
                new DailyFormScore(DAY, 0.2, null, null, null, FormClass.GOOD, 0.99, 1, 4)));

        assertThat(dayFacts.of(DAY).orElseThrow()).doesNotContain("Stan treningowy", "Forma dnia").endsWith("Zaplanowany trening: brak\n");
    }

    @Test
    void nothingToExplain() {
        when(daily.findNumericValue(DAY.minusDays(1), "tsb")).thenReturn(Optional.empty());
        assertThat(dayFacts.of(DAY)).isEmpty();

        load("tsb", "3");
        when(activities.findCoresBetween(any(), any())).thenReturn(List.of(ride.toBuilder().sportType("WeightTraining").build()));
        assertThat(dayFacts.of(DAY)).isEmpty();
    }

    @Test
    void fullRide() {
        when(activities.findCoreById(ride.getId())).thenReturn(Optional.of(ride));
        metric("normalized_power", "189.4");
        metric("intensity_factor", "0.823");
        metric("variability_index", "1.169");
        metric("aerobic_decoupling", "3.12");
        metric("power_fade", "-8.71");
        metric("efficiency_factor", "1.324");
        when(metrics.findJsonValue(ride.getId(), "peak_efforts")).thenReturn(Optional.of(Map.of("power", Map.of("5min", 252.2, "20min", 184.0))));
        Map<String, Object> zones = new LinkedHashMap<>(Map.of("Z1", 180));
        zones.put("Z2", 1920);
        when(metrics.findJsonValue(ride.getId(), "time_in_zones")).thenReturn(Optional.of(Map.of("hrZoneSeconds", zones)));

        assertThat(rideFacts.of(ride.getId())).contains("""
                Data: 2026-09-01
                Trening w pomieszczeniu: nie
                Główny efekt treningu: próg
                Czas (min): 75
                Dystans (km): 31.6
                Przewyższenie (m): 148
                Średnia prędkość (km/h): 25.3
                TSS: 85
                Moc:
                  Średnia moc (W): 162
                  Moc znormalizowana NP (W): 189
                  Moc maksymalna (W): 1378
                  Współczynnik intensywności IF: 0.82
                  Współczynnik zmienności VI: 1.17
                  FTP (W): 230
                  Najlepsze 5 min (W): 252
                  Najlepsze 20 min (W): 184
                Tętno:
                  Średnie tętno (bpm): 143
                  Maksymalne tętno (bpm): 167
                  Próg tętna LTHR (bpm): 171
                Minuty w strefach tętna:
                  Z1: 3
                  Z2: 32
                Gotowe oceny:
                  Ocena TSS względem typowych jazd: tyle co zwykle
                  Ocena czasu względem typowych jazd: tyle co zwykle
                  Ocena intensywności (IF): umiarkowana
                  Ocena wytrzymałości tlenowej (z rozjazdu tętna i mocy): dobra
                Rozjazd tętna i mocy (%): 3.1
                Spadek mocy pod koniec (%): -8.7
                Współczynnik efektywności: 1.32
                Efekt tlenowy (0-5): 2.5
                Efekt beztlenowy (0-5): 3.5
                Sugerowany czas regeneracji (h): 10
                Koszt sercowy tej jazdy (bpm): -0.6
                Typowe jazdy z ostatnich 60 dni (mediany):
                  Liczba jazd: 1
                  Czas (min): 75
                  Dystans (km): 31.6
                  TSS: 85
                  Średnia moc (W): 162
                  Średnie tętno (bpm): 143
                """);
    }

    @Test
    void estimatedPowerIsNotMentioned() {
        when(activities.findCoreById(ride.getId())).thenReturn(Optional.of(ride.toBuilder().deviceWatts(false).build()));
        when(activities.findCoresBetween(any(), any())).thenReturn(List.of());
        metric("intensity_factor", "0.9");
        metric("power_fade", "12");

        assertThat(rideFacts.of(ride.getId()).orElseThrow()).doesNotContain("moc", "Moc", "IF", "Typowe jazdy");
    }

    @Test
    void otherSportsHaveNoComment() {
        when(activities.findCoreById(ride.getId())).thenReturn(Optional.of(ride.toBuilder().sportType("Walk").build()));

        assertThat(rideFacts.of(ride.getId())).isEmpty();
    }

    private void load(String name, String value) {
        when(daily.findNumericValue(DAY.minusDays(1), name)).thenReturn(Optional.of(new BigDecimal(value)));
    }

    private void metric(String name, String value) {
        when(metrics.findNumericValue(ride.getId(), name)).thenReturn(Optional.of(new BigDecimal(value)));
    }
}
