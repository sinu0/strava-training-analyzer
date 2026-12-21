package pl.strava.analizator.application.fitness;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.when;

import java.time.Clock;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import pl.strava.analizator.application.dto.HrModelHistoryDto;
import pl.strava.analizator.domain.hrmodel.DurabilityBin;
import pl.strava.analizator.domain.hrmodel.HrModelDay;
import pl.strava.analizator.domain.hrmodel.RideCardiacCost;
import pl.strava.analizator.domain.port.HrModelRepository;
import pl.strava.analizator.quality.domain.port.SensorQualityRepository;
import pl.strava.analizator.quality.domain.PeriodStatus;
import pl.strava.analizator.quality.domain.SensorPeriod;
import pl.strava.analizator.quality.domain.SensorTrust;
import pl.strava.analizator.quality.domain.SensorType;

@ExtendWith(MockitoExtension.class)
class FitnessServiceTest {

    private static final LocalDate TRUSTED_FROM = LocalDate.of(2025, 6, 22);

    @Mock private HrModelRepository repository;
    @Mock private SensorQualityRepository sensorRepository;
    @Mock private pl.strava.analizator.form.domain.port.FormScoreRepository formScoreRepository;

    private FitnessService service;

    @BeforeEach
    void setUp() {
        service = new FitnessService(repository, formScoreRepository, sensorRepository,
                Clock.fixed(Instant.parse("2026-09-26T10:00:00Z"), ZoneId.of("Europe/Warsaw")));
    }

    @Test
    void referenceIsTheStartOfTheFirstTrustedPeriod() {
        when(sensorRepository.findPeriods()).thenReturn(List.of(
                period(LocalDate.of(2020, 1, 1), SensorTrust.SUSPECT), period(TRUSTED_FROM, SensorTrust.TRUSTED)));
        when(repository.findDays(TRUSTED_FROM, TRUSTED_FROM.plusDays(60))).thenReturn(List.of(
                day(TRUSTED_FROM.plusDays(3), 200.0), day(TRUSTED_FROM.plusDays(10), 210.0), day(TRUSTED_FROM.plusDays(20), 220.0),
                new HrModelDay(TRUSTED_FROM.plusDays(25), 10, -0.4, 3, 1.0, 150.0, 160.0, null, null, null, 400.0, null)));

        var reference = service.reference().orElseThrow();

        assertThat(reference.getFrom()).isEqualTo(TRUSTED_FROM);
        assertThat(reference.getPowerAt80HrMax()).isEqualTo(210.0);
        assertThat(reference.getDays()).isEqualTo(3);
    }

    @Test
    void noTrustedPeriodMeansNoReference() {
        when(sensorRepository.findPeriods()).thenReturn(List.of());
        when(repository.findDays(any(), any())).thenReturn(List.of(day(LocalDate.of(2026, 5, 1), 230.0)));
        when(repository.findModelVersion()).thenReturn(Optional.of("hr-model-1"));
        when(repository.findHrMax()).thenReturn(Optional.of(186.44));

        HrModelHistoryDto history = service.history(null, null);

        assertThat(history.getReference()).isNull();
        assertThat(history.getHrMax()).isEqualTo(186.4);
        assertThat(history.getDays()).singleElement().satisfies(day -> assertThat(day.getPowerAt80HrMax()).isEqualTo(230.0));
    }

    @Test
    void rideCostIsRounded() {
        UUID id = UUID.randomUUID();
        when(repository.findModelVersion()).thenReturn(Optional.of("hr-model-1"));
        when(repository.findRide(id)).thenReturn(Optional.of(new RideCardiacCost(id, -3.456,
                List.of(new DurabilityBin(0, 1000, -2.04, 40.55)))));

        var cost = service.ride(id).orElseThrow();

        assertThat(cost.getResidualBpm()).isEqualTo(-3.5);
        assertThat(cost.getDurability().get(0).getResidualBpm()).isEqualTo(-2.0);
    }

    private static SensorPeriod period(LocalDate from, SensorTrust trust) {
        return new SensorPeriod(UUID.randomUUID(), SensorType.POWER, from, null, trust, false, PeriodStatus.ACTIVE, "USER", null);
    }

    private static HrModelDay day(LocalDate date, double pAt80) {
        return new HrModelDay(date, 40, 0.8, 4, 1.0, 128.0, 140.0, null, 170.0, 260.0, pAt80, null);
    }

    @Test
    void forecastIsReadFromTheLatestRun() {
        when(formScoreRepository.findLatestCompletedRun(pl.strava.analizator.form.domain.FormModelRun.KIND_DAY_FORM))
                .thenReturn(Optional.of(pl.strava.analizator.form.domain.FormModelRun.builder().metrics(java.util.Map.of("forecast",
                        java.util.Map.of("target", "cardiacCostBpm", "sessions", 180, "champion", "busso", "trusted", true,
                                "algorithms", java.util.Map.of("persistence", java.util.Map.of("mae", 5.1, "n", 140),
                                        "busso", java.util.Map.of("mae", 4.6, "n", 140)),
                                "next", java.util.Map.of("date", "2026-09-27", "value", -1.3)))).build()));

        var forecast = service.forecast().orElseThrow();

        assertThat(forecast.isTrusted()).isTrue();
        assertThat(forecast.getAlgorithms()).extracting("name").containsExactly("busso", "persistence");
        assertThat(forecast.getNextDate()).isEqualTo(LocalDate.of(2026, 9, 27));
        assertThat(forecast.getNextValue()).isEqualTo(-1.3);
    }
}
