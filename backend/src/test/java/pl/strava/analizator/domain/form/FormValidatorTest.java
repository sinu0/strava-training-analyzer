package pl.strava.analizator.domain.form;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.within;

import java.time.LocalDate;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Random;
import java.util.UUID;

import org.junit.jupiter.api.Test;

class FormValidatorTest {

    private static final LocalDate START = LocalDate.of(2025, 1, 1);

    @Test
    void consistentRidesHaveHighSplitHalfReliability() {
        List<EffortResidual> residuals = new ArrayList<>();
        Random random = new Random(1);
        for (int ride = 0; ride < 40; ride++) {
            UUID id = UUID.randomUUID();
            double form = random.nextGaussian() * 0.05;
            for (int i = 0; i < 10; i++) {
                residuals.add(new EffortResidual(UUID.randomUUID(), id, START.plusDays(ride * 2L), null,
                        form + random.nextGaussian() * 0.01, 5));
            }
        }

        FormValidationReport report = new FormValidator().validate(residuals, new FormAggregator().aggregate(residuals),
                Map.of(), FormValidator.dates(List.of()));

        assertThat(report.splitHalf().rides()).isEqualTo(40);
        assertThat(report.splitHalf().spearmanBrown()).isGreaterThan(0.9);
    }

    @Test
    void pureNoiseHasNoReliability() {
        List<EffortResidual> residuals = new ArrayList<>();
        Random random = new Random(2);
        for (int ride = 0; ride < 60; ride++) {
            UUID id = UUID.randomUUID();
            for (int i = 0; i < 8; i++) {
                residuals.add(new EffortResidual(UUID.randomUUID(), id, START.plusDays(ride * 2L), null,
                        random.nextGaussian() * 0.05, 5));
            }
        }

        FormValidationReport report = new FormValidator().validate(residuals, new FormAggregator().aggregate(residuals),
                Map.of(), FormValidator.dates(List.of()));

        assertThat(Math.abs(report.splitHalf().correlation())).isLessThan(0.35);
    }

    @Test
    void reportsClassBalanceRestDaysAndLoad() {
        List<EffortResidual> residuals = new ArrayList<>();
        Map<LocalDate, Double> tss = new HashMap<>();
        List<LocalDate> dates = new ArrayList<>();
        for (int day = 0; day < 30; day++) {
            LocalDate date = START.plusDays(day * 2L);
            dates.add(date);
            tss.put(date, 80.0);
            UUID id = UUID.randomUUID();
            for (int i = 0; i < 4; i++) {
                residuals.add(new EffortResidual(UUID.randomUUID(), id, date, null, day % 2 == 0 ? 0.01 : -0.01, 5));
            }
        }

        FormValidationReport report = new FormValidator().validate(residuals, new FormAggregator().aggregate(residuals),
                tss, FormValidator.dates(dates));

        assertThat(report.dayClasses()).containsKeys("GOOD", "NORMAL", "BAD", "UNKNOWN");
        assertThat(report.dayClasses().values().stream().mapToLong(Long::longValue).sum()).isEqualTo(30);
        assertThat(report.restDays()).filteredOn(rest -> rest.fromDays() == 2).singleElement()
                .satisfies(rest -> assertThat(rest.days()).isGreaterThan(20));
        assertThat(report.tsb().n()).isGreaterThan(20);
        assertThat(report.persistence()).hasSize(3);
    }

    @Test
    void pearsonNeedsThreePoints() {
        assertThat(FormValidator.pearson(List.of(1.0, 2.0), List.of(1.0, 2.0))).isNull();
        assertThat(FormValidator.pearson(List.of(1.0, 2.0, 3.0), List.of(2.0, 4.0, 6.0))).isCloseTo(1.0, within(1e-9));
    }
}
