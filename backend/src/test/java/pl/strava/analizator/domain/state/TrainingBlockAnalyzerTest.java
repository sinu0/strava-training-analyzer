package pl.strava.analizator.domain.state;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.within;

import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;

import org.junit.jupiter.api.Test;

class TrainingBlockAnalyzerTest {

    @Test
    void tooFewBlocksGiveNoAssociation() {
        List<TrainingBlock> blocks = blocks(4, 1.0);

        assertThat(new TrainingBlockAnalyzer().associations(blocks)).allSatisfy(association -> {
            assertThat(association.rho()).isNull();
            assertThat(association.blocks()).isEqualTo(4);
        });
    }

    @Test
    void monotonicRelationHasRhoOneAndAnIntervalAroundIt() {
        BlockAssociation hours = new TrainingBlockAnalyzer().associations(blocks(10, 1.0)).get(0);

        assertThat(hours.feature()).isEqualTo("cyclingHoursPerWeek");
        assertThat(hours.rho()).isCloseTo(1.0, within(1e-9));
        assertThat(hours.ciLow()).isLessThanOrEqualTo(hours.rho());
        assertThat(hours.blocks()).isEqualTo(10);
    }

    @Test
    void ranksShareTies() {
        assertThat(TrainingBlockAnalyzer.ranks(new double[] {10, 20, 20, 30})).containsExactly(1.0, 2.5, 2.5, 4.0);
    }

    @Test
    void aBlockWithUnknownLoadIsLeftOutOfTheLoadAssociation() {
        List<TrainingBlock> blocks = new ArrayList<>(blocks(7, 1.0));
        TrainingBlock first = blocks.get(0);
        blocks.set(0, new TrainingBlock(first.from(), first.to(), first.cyclingHoursPerWeek(), null,
                first.strengthSessionsPerWeek(), first.meanIntensityFactor(), first.powerAt80Change()));

        var load = new TrainingBlockAnalyzer().associations(blocks).stream().filter(a -> a.feature().equals("tssPerWeek")).findFirst().orElseThrow();

        assertThat(load.blocks()).isEqualTo(6);
    }

    private static List<TrainingBlock> blocks(int count, double slope) {
        List<TrainingBlock> blocks = new ArrayList<>();
        for (int i = 0; i < count; i++) {
            blocks.add(new TrainingBlock(LocalDate.of(2025, 1, 1).plusWeeks(6L * i), LocalDate.of(2025, 2, 11).plusWeeks(6L * i),
                    3 + i, 200.0 + 30 * i, i % 3, 0.7, slope * i * 2.0));
        }
        return blocks;
    }
}
