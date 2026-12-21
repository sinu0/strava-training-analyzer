package pl.strava.analizator.infrastructure.export;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.math.BigDecimal;
import java.nio.charset.StandardCharsets;
import java.time.OffsetDateTime;
import java.util.List;

import org.junit.jupiter.api.Test;

import pl.strava.analizator.domain.model.ImportedWorkout;
import pl.strava.analizator.domain.model.WorkoutCategory;
import pl.strava.analizator.domain.model.WorkoutStep;
import pl.strava.analizator.domain.model.WorkoutTemplate;

class ZwoDecoderTest {

    private final ZwoDecoder decoder = new ZwoDecoder();

    private ImportedWorkout decode(String xml) {
        return decoder.decodeZwo(xml.getBytes(StandardCharsets.UTF_8));
    }

    @Test
    void decodesAllStepKindsWithCadenceAndTextEvents() {
        ImportedWorkout w = decode("""
                <workout_file><name>Mix</name><description>Hard day</description><workout>
                  <Warmup Duration="300" PowerLow="0.40" PowerHigh="0.70" Cadence="90"/>
                  <SteadyState Duration="600" Power="0.85"><textevent timeoffset="0" message="Hold"/><textevent message="on"/></SteadyState>
                  <IntervalsT Repeat="3" OnDuration="60" OffDuration="120" OnPower="1.2" OffPower="0.5" Cadence="100" CadenceResting="80"/>
                  <Ramp Duration="120" PowerLow="0.5" PowerHigh="0.9"/>
                  <FreeRide Duration="200"/>
                  <Cooldown Duration="300" PowerLow="0.6" PowerHigh="0.3"/>
                </workout></workout_file>""");

        assertThat(w.getName()).isEqualTo("Mix");
        assertThat(w.getDescription()).isEqualTo("Hard day");
        List<WorkoutStep> s = w.getSteps();
        assertThat(s).extracting(WorkoutStep::getType)
                .containsExactly("warmup", "steady", "interval", "ramp", "freeRide", "cooldown");
        assertThat(s.get(0).getPowerPctFtpLow()).isEqualTo(40);
        assertThat(s.get(0).getCadenceRpmLow()).isEqualTo(90);
        assertThat(s.get(1).getPowerPctFtpHigh()).isEqualTo(85);
        assertThat(s.get(1).getInstructions()).isEqualTo("Hold on");
        assertThat(s.get(2).getRepeat()).isEqualTo(3);
        assertThat(s.get(2).getOnPowerPctFtpHigh()).isEqualTo(120);
        assertThat(s.get(2).getOffCadenceRpmLow()).isEqualTo(80);
        assertThat(s.get(5).getPowerPctFtpLow()).isEqualTo(60);
    }

    @Test
    void roundTripsEncoderOutput() {
        List<WorkoutStep> steps = List.of(
                WorkoutStep.builder().type("warmup").durationType("TIME").durationSec(600).powerPctFtpLow(45).powerPctFtpHigh(65).instructions("Easy").build(),
                WorkoutStep.builder().type("interval").durationType("TIME").repeat(4).onDurationSec(240).onPowerPctFtpLow(105).onPowerPctFtpHigh(105)
                        .offDurationSec(120).offPowerPctFtpLow(50).offPowerPctFtpHigh(50).build(),
                WorkoutStep.builder().type("cooldown").durationType("TIME").durationSec(300).powerPctFtpLow(30).powerPctFtpHigh(55).build());
        WorkoutTemplate t = WorkoutTemplate.builder().name("Round & trip").description("d").targetTss(BigDecimal.TEN).steps(steps)
                .createdAt(OffsetDateTime.now()).category(WorkoutCategory.THRESHOLD).build();

        ImportedWorkout back = decoder.decodeZwo(ZwoEncoder.encode(t));

        assertThat(back.getName()).isEqualTo("Round & trip");
        assertThat(back.getSteps()).isEqualTo(steps);
    }

    @Test
    void rejectsExternalEntities() {
        String xxe = "<?xml version=\"1.0\"?><!DOCTYPE x [<!ENTITY e SYSTEM \"file:///etc/passwd\">]>"
                + "<workout_file><name>&e;</name><workout><SteadyState Duration=\"60\" Power=\"0.5\"/></workout></workout_file>";
        assertThatThrownBy(() -> decode(xxe)).isInstanceOf(IllegalArgumentException.class);
    }

    @Test
    void rejectsNonXmlAndEmptyWorkouts() {
        assertThatThrownBy(() -> decode("not xml")).isInstanceOf(IllegalArgumentException.class).hasMessageContaining("not valid");
        assertThatThrownBy(() -> decode("<workout_file><workout/></workout_file>")).hasMessageContaining("no workout steps");
        assertThatThrownBy(() -> decode("<html/>")).hasMessageContaining("Not a ZWO");
    }
}
