package pl.strava.analizator.infrastructure.export;

import static org.assertj.core.api.Assertions.assertThat;

import java.math.BigDecimal;
import java.nio.charset.StandardCharsets;
import java.time.OffsetDateTime;
import java.util.List;
import java.util.UUID;

import org.junit.jupiter.api.Test;

import pl.strava.analizator.domain.model.WorkoutCategory;
import pl.strava.analizator.domain.model.WorkoutStep;
import pl.strava.analizator.domain.model.WorkoutTemplate;

class ZwoEncoderTest {

    @Test
    void encodesWarmupStepCorrectly() {
        WorkoutTemplate template = buildTemplate("Warmup Only", List.of(
                WorkoutStep.builder()
                        .type("warmup")
                        .durationSec(600)
                        .powerPctFtpLow(40)
                        .powerPctFtpHigh(65)
                        .build()
        ));

        String xml = new String(ZwoEncoder.encode(template), StandardCharsets.UTF_8);

        assertThat(xml).contains("<Warmup");
        assertThat(xml).contains("Duration=\"600\"");
        assertThat(xml).contains("PowerLow=\"0.40\"");
        assertThat(xml).contains("PowerHigh=\"0.65\"");
    }

    @Test
    void encodesIntervalStepsCorrectly() {
        WorkoutTemplate template = buildTemplate("Intervals", List.of(
                WorkoutStep.builder()
                        .type("interval")
                        .repeat(5)
                        .onDurationSec(240)
                        .onPowerPctFtpLow(110)
                        .onPowerPctFtpHigh(120)
                        .offDurationSec(120)
                        .offPowerPctFtpLow(40)
                        .offPowerPctFtpHigh(50)
                        .build()
        ));

        String xml = new String(ZwoEncoder.encode(template), StandardCharsets.UTF_8);

        assertThat(xml).contains("<IntervalsT");
        assertThat(xml).contains("Repeat=\"5\"");
        assertThat(xml).contains("OnDuration=\"240\"");
        assertThat(xml).contains("OnPower=\"1.15\""); // the middle of 110–120 %, as the player rides it
        assertThat(xml).contains("OffDuration=\"120\"");
        assertThat(xml).contains("OffPower=\"0.45\"");
    }

    @Test
    void encodesCooldownStepCorrectly() {
        WorkoutTemplate template = buildTemplate("Cooldown Only", List.of(
                WorkoutStep.builder()
                        .type("cooldown")
                        .durationSec(300)
                        .powerPctFtpLow(30)
                        .powerPctFtpHigh(55)
                        .build()
        ));

        String xml = new String(ZwoEncoder.encode(template), StandardCharsets.UTF_8);

        assertThat(xml).contains("<Cooldown");
        assertThat(xml).contains("Duration=\"300\"");
        assertThat(xml).contains("PowerLow=\"0.55\" PowerHigh=\"0.30\""); // Zwift: start → end, a cooldown starts high
    }

    @Test
    void encodesSteadyStateStepCorrectly() {
        WorkoutTemplate template = buildTemplate("Steady", List.of(
                WorkoutStep.builder()
                        .type("steady")
                        .durationSec(1200)
                        .powerPctFtpLow(88)
                        .powerPctFtpHigh(93)
                        .build()
        ));

        String xml = new String(ZwoEncoder.encode(template), StandardCharsets.UTF_8);

        assertThat(xml).contains("<SteadyState");
        assertThat(xml).contains("Duration=\"1200\"");
        assertThat(xml).contains("Power=\"0.91\""); // the middle of the range
    }

    @Test
    void fullWorkoutProducesValidXml() {
        WorkoutTemplate template = buildTemplate("Sweet Spot 2×20", List.of(
                WorkoutStep.builder().type("warmup").durationSec(600).powerPctFtpLow(50).powerPctFtpHigh(65).build(),
                WorkoutStep.builder().type("interval").repeat(2).onDurationSec(1200).onPowerPctFtpLow(88).onPowerPctFtpHigh(93).offDurationSec(300).offPowerPctFtpLow(40).offPowerPctFtpHigh(50).build(),
                WorkoutStep.builder().type("cooldown").durationSec(600).powerPctFtpLow(30).powerPctFtpHigh(55).build()
        ));

        String xml = new String(ZwoEncoder.encode(template), StandardCharsets.UTF_8);

        assertThat(xml).startsWith("<?xml");
        assertThat(xml).contains("<workout_file>");
        assertThat(xml).contains("</workout_file>");
        assertThat(xml).contains("<name>Sweet Spot 2×20</name>");
        assertThat(xml).contains("<sportType>bike</sportType>");
        assertThat(xml).contains("<workout>");
        assertThat(xml).contains("</workout>");
    }

    @Test
    void powerValuesAreFractionsOfFtp() {
        WorkoutTemplate template = buildTemplate("Power Test", List.of(
                WorkoutStep.builder().type("steady").durationSec(600).powerPctFtpLow(100).powerPctFtpHigh(100).build(),
                WorkoutStep.builder().type("steady").durationSec(600).powerPctFtpLow(150).powerPctFtpHigh(150).build()
        ));

        String xml = new String(ZwoEncoder.encode(template), StandardCharsets.UTF_8);

        assertThat(xml).contains("Power=\"1.00\"");
        assertThat(xml).contains("Power=\"1.50\"");
    }

    @Test
    void encodesRampFreeRideAndEscapedInstructions() {
        WorkoutTemplate template = buildTemplate("Mixed", List.of(
                WorkoutStep.builder().type("ramp").durationSec(300)
                        .powerPctFtpLow(50).powerPctFtpHigh(90)
                        .instructions("Płynnie & spokojnie").build(),
                WorkoutStep.builder().type("freeRide").durationSec(180).build()));

        String xml = new String(ZwoEncoder.encode(template), StandardCharsets.UTF_8);

        assertThat(xml).contains("<Ramp Duration=\"300\" PowerLow=\"0.50\" PowerHigh=\"0.90\"");
        assertThat(xml).contains("<FreeRide Duration=\"180\"");
        assertThat(xml).contains("message=\"Płynnie &amp; spokojnie\"");
    }

    @Test
    void heartRateStepsRideFreeWithTheirTargetAsANestedCue() {
        String xml = encode(WorkoutStep.builder().type("steady").durationType("TIME").durationSec(600)
                .heartRateBpmLow(130).heartRateBpmHigh(145).build());

        assertThat(xml).contains("<FreeRide Duration=\"600\">").contains("message=\"Tętno 130–145 bpm\"").doesNotContain("Power=");
    }

    @Test
    void anIntervalWithoutRestIsOneBlockNotFiveMinutesOfRest() {
        String xml = encode(WorkoutStep.builder().type("interval").repeat(3).onDurationSec(60)
                .onPowerPctFtpLow(120).onPowerPctFtpHigh(120).build());

        assertThat(xml).contains("<SteadyState Duration=\"180\" Power=\"1.20\"").doesNotContain("IntervalsT");
    }

    @Test
    void anOpenStepIsAFreeRideTheRiderSkips() {
        String xml = encode(WorkoutStep.builder().type("freeride").durationType("OPEN").build());

        assertThat(xml).contains("<FreeRide Duration=\"3600\">").contains("Krok otwarty");
    }

    @Test
    void cadenceAndANullNameSurviveTheExport() {
        WorkoutTemplate template = buildTemplate(null, List.of(WorkoutStep.builder().type("steady").durationType("TIME")
                .durationSec(300).powerPctFtpLow(70).powerPctFtpHigh(70).cadenceRpmLow(90).cadenceRpmHigh(100).build()));

        String xml = new String(ZwoEncoder.encode(template), StandardCharsets.UTF_8);

        assertThat(xml).contains("<name></name>").contains("Cadence=\"95\"");
    }

    private String encode(WorkoutStep step) {
        return new String(ZwoEncoder.encode(buildTemplate("T", List.of(step))), StandardCharsets.UTF_8);
    }

    private WorkoutTemplate buildTemplate(String name, List<WorkoutStep> steps) {
        return WorkoutTemplate.builder()
                .id(UUID.randomUUID())
                .name(name)
                .category(WorkoutCategory.SWEET_SPOT)
                .description("Test workout")
                .targetTss(BigDecimal.valueOf(80))
                .targetDurationMin(60)
                .relativeEffort(7)
                .intensityFactor(BigDecimal.valueOf(0.88))
                .steps(steps)
                .createdBy("system")
                .createdAt(OffsetDateTime.now())
                .build();
    }
}
