package pl.strava.analizator.domain.workout;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.List;

import org.junit.jupiter.api.Test;

import pl.strava.analizator.domain.model.WorkoutStep;

class WorkoutStepExpanderTest {

    @Test
    void anIntervalWithoutAnOnOffStructureStaysOneStep() {
        WorkoutStep plain = WorkoutStep.builder().type("interval").durationType("TIME").durationSec(60)
                .powerPctFtpLow(46).powerPctFtpHigh(46).build();

        assertThat(WorkoutStepExpander.expand(List.of(plain))).containsExactly(plain);
    }

    @Test
    void anIntervalExpandsIntoWorkAndRestPerRepeat() {
        WorkoutStep interval = WorkoutStep.builder().type("interval").repeat(2).onDurationSec(60).offDurationSec(30)
                .onPowerPctFtpLow(120).onPowerPctFtpHigh(120).build();

        assertThat(WorkoutStepExpander.expand(List.of(interval))).extracting(WorkoutStep::getType)
                .containsExactly("intervalOn", "recovery", "intervalOn", "recovery");
    }
}
