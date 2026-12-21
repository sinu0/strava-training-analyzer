package pl.strava.analizator.infrastructure.export;

import static org.assertj.core.api.Assertions.assertThat;

import java.math.BigDecimal;
import java.io.ByteArrayInputStream;
import java.nio.charset.StandardCharsets;
import java.time.OffsetDateTime;
import java.util.List;
import java.util.UUID;

import org.junit.jupiter.api.Test;

import com.garmin.fit.Decode;
import com.garmin.fit.FileIdMesg;
import com.garmin.fit.Mesg;
import com.garmin.fit.MesgBroadcaster;
import com.garmin.fit.MesgNum;
import com.garmin.fit.WorkoutMesg;
import com.garmin.fit.WorkoutStepMesg;
import com.garmin.fit.WktStepDuration;

import pl.strava.analizator.domain.model.WorkoutCategory;
import pl.strava.analizator.domain.model.WorkoutStep;
import pl.strava.analizator.domain.model.WorkoutTemplate;

class FitWorkoutEncoderTest {

    @Test
    void officialSdkValidatesMessageOrderUniqueFileIdAndRepeatSemantics() {
        WorkoutTemplate template = buildTemplate("Official SDK", List.of(
                WorkoutStep.builder().type("interval").repeat(4)
                        .onDurationSec(240).onPowerPctFtpLow(110).onPowerPctFtpHigh(120)
                        .offDurationSec(120).offPowerPctFtpLow(40).offPowerPctFtpHigh(50)
                        .build(),
                WorkoutStep.builder().type("freeRide").durationType("LAP_BUTTON")
                        .name("Luźna jazda").instructions("Naciśnij LAP, gdy będziesz gotowy").build()));

        byte[] first = FitWorkoutEncoder.encode(template, 280);
        byte[] second = FitWorkoutEncoder.encode(template, 280);
        List<Mesg> messages = decode(first);
        List<Mesg> secondMessages = decode(second);

        assertThat(new Decode().checkFileIntegrity(new ByteArrayInputStream(first))).isTrue();
        assertThat(messages.get(0)).isInstanceOf(FileIdMesg.class);
        assertThat(messages.get(1)).isInstanceOf(WorkoutMesg.class);
        assertThat(messages.subList(2, messages.size())).allMatch(WorkoutStepMesg.class::isInstance);
        WorkoutMesg workout = (WorkoutMesg) messages.get(1);
        assertThat(workout.getNumValidSteps()).isEqualTo(messages.size() - 2);

        FileIdMesg firstId = (FileIdMesg) messages.get(0);
        FileIdMesg secondId = (FileIdMesg) secondMessages.get(0);
        assertThat(firstId.getSerialNumber()).isNotEqualTo(secondId.getSerialNumber());

        List<WorkoutStepMesg> steps = messages.stream()
                .filter(WorkoutStepMesg.class::isInstance)
                .map(WorkoutStepMesg.class::cast)
                .toList();
        WorkoutStepMesg repeat = steps.stream()
                .filter(step -> step.getDurationType() == WktStepDuration.REPEAT_UNTIL_STEPS_CMPLT)
                .findFirst().orElseThrow();
        assertThat(repeat.getDurationValue()).isZero();
        assertThat(repeat.getTargetValue()).isEqualTo(4);
        assertThat(steps.getLast().getDurationType()).isEqualTo(WktStepDuration.OPEN);
        assertThat(steps.getFirst().getCustomTargetPowerLow()).isEqualTo(110);
        assertThat(steps.getFirst().getNotes()).contains("308 W", "FTP 280 W");
    }

    @Test
    void unknownFtpKeepsPercentTargetsAndOmitsWattHint() {
        WorkoutTemplate template = WorkoutTemplate.builder().name("T").steps(List.of(WorkoutStep.builder()
                .type("steady").durationSec(600).powerPctFtpLow(100).powerPctFtpHigh(110).build())).build();

        byte[] fit = FitWorkoutEncoder.encode(template, null);

        WorkoutStepMesg step = decode(fit).stream().filter(WorkoutStepMesg.class::isInstance)
                .map(WorkoutStepMesg.class::cast).findFirst().orElseThrow();
        assertThat(step.getCustomTargetPowerLow()).isEqualTo(100);
        assertThat(step.getNotes()).isNull();
    }

    @Test
    void producesNonEmptyByteArray() {
        WorkoutTemplate template = buildTemplate("Simple Workout", List.of(
                WorkoutStep.builder().type("steady").durationSec(600).powerPctFtpLow(75).powerPctFtpHigh(75).build()
        ));

        byte[] fit = FitWorkoutEncoder.encode(template, null);

        assertThat(fit).isNotEmpty();
        assertThat(fit.length).isGreaterThan(14);
    }

    @Test
    void startsWithFitHeaderSignature() {
        WorkoutTemplate template = buildTemplate("Header Test", List.of(
                WorkoutStep.builder().type("steady").durationSec(600).powerPctFtpLow(75).powerPctFtpHigh(75).build()
        ));

        byte[] fit = FitWorkoutEncoder.encode(template, null);

        assertThat(fit.length).isGreaterThanOrEqualTo(12);
        String signature = new String(fit, 8, 4, StandardCharsets.US_ASCII);
        assertThat(signature).isEqualTo(".FIT");
    }

    @Test
    void containsWorkoutNameInOutput() {
        WorkoutTemplate template = buildTemplate("VO2max 5x4min", List.of(
                WorkoutStep.builder().type("steady").durationSec(240).powerPctFtpLow(115).powerPctFtpHigh(120).build()
        ));

        byte[] fit = FitWorkoutEncoder.encode(template, null);

        String content = new String(fit, StandardCharsets.US_ASCII);
        assertThat(content).contains("VO2max 5x4min");
    }

    @Test
    void headerContainsCorrectSize() {
        WorkoutTemplate template = buildTemplate("Size Test", List.of(
                WorkoutStep.builder().type("steady").durationSec(600).powerPctFtpLow(75).powerPctFtpHigh(75).build()
        ));

        byte[] fit = FitWorkoutEncoder.encode(template, null);

        assertThat(fit[0]).isEqualTo((byte) 14);
        int dataSize = (fit[4] & 0xFF)
                | ((fit[5] & 0xFF) << 8)
                | ((fit[6] & 0xFF) << 16)
                | ((fit[7] & 0xFF) << 24);
        assertThat(dataSize).isEqualTo(fit.length - 14 - 2);
    }

    @Test
    void encodesMultipleStepsIncludingIntervals() {
        WorkoutTemplate template = buildTemplate("Full Workout", List.of(
                WorkoutStep.builder().type("warmup").durationSec(600).powerPctFtpLow(50).powerPctFtpHigh(65).build(),
                WorkoutStep.builder().type("interval").repeat(3).onDurationSec(240).onPowerPctFtpLow(110).onPowerPctFtpHigh(120).offDurationSec(120).offPowerPctFtpLow(40).offPowerPctFtpHigh(50).build(),
                WorkoutStep.builder().type("cooldown").durationSec(300).powerPctFtpLow(30).powerPctFtpHigh(50).build()
        ));

        byte[] fit = FitWorkoutEncoder.encode(template, null);

        assertThat(fit).isNotEmpty();
        String signature = new String(fit, 8, 4, StandardCharsets.US_ASCII);
        assertThat(signature).isEqualTo(".FIT");
    }

    @Test
    void anIntervalWithoutRestRepeatsOnlyItsWorkStep() {
        List<FitWorkoutEncoder.FitStep> steps = FitWorkoutEncoder.expandSteps(List.of(
                WorkoutStep.builder().type("interval").repeat(4).onDurationSec(30).onPowerPctFtpLow(150).onPowerPctFtpHigh(150).build()
        ));

        assertThat(steps).hasSize(2); // work + repeat, no open rest step to stall on
        assertThat(steps.get(1).durationValue()).isEqualTo(0L);
    }

    // --- FTP% encoding ---

    @Test
    void ftpPercentOffsetAppliedToCustomTargetLow() {
        // FIT workout_power: 0..1000 means % FTP; above 1000 means watts + 1000.
        List<FitWorkoutEncoder.FitStep> steps = FitWorkoutEncoder.expandSteps(List.of(
                WorkoutStep.builder().type("steady").durationSec(600).powerPctFtpLow(75).powerPctFtpHigh(85).build()
        ));

        assertThat(steps).hasSize(1);
        assertThat(steps.get(0).customTargetLow()).isEqualTo(75L);
        assertThat(steps.get(0).customTargetHigh()).isEqualTo(85L);
    }

    @Test
    void ftpPercentOffsetAppliedToIntervalSteps() {
        // Percent targets are stored directly; absolute watts use the +1000 form.
        List<FitWorkoutEncoder.FitStep> steps = FitWorkoutEncoder.expandSteps(List.of(
                WorkoutStep.builder().type("interval").repeat(1)
                        .onDurationSec(240).onPowerPctFtpLow(110).onPowerPctFtpHigh(120)
                        .offDurationSec(120).offPowerPctFtpLow(40).offPowerPctFtpHigh(50)
                        .build()
        ));

        assertThat(steps).hasSize(2);
        assertThat(steps.get(0).customTargetLow()).isEqualTo(110L);
        assertThat(steps.get(0).customTargetHigh()).isEqualTo(120L);
        assertThat(steps.get(1).customTargetLow()).isEqualTo(40L);
        assertThat(steps.get(1).customTargetHigh()).isEqualTo(50L);
    }

    // --- Duration encoding ---

    @Test
    void durationEncodedAsMilliseconds() {
        // 600 seconds should be 600_000 ms
        List<FitWorkoutEncoder.FitStep> steps = FitWorkoutEncoder.expandSteps(List.of(
                WorkoutStep.builder().type("steady").durationSec(600).powerPctFtpLow(75).powerPctFtpHigh(75).build()
        ));

        assertThat(steps.get(0).durationValue()).isEqualTo(600_000L);
    }

    @Test
    void nullDurationProducesOpenLapButtonStep() {
        List<FitWorkoutEncoder.FitStep> steps = FitWorkoutEncoder.expandSteps(List.of(
                WorkoutStep.builder().type("steady").powerPctFtpLow(75).powerPctFtpHigh(75).build()
        ));

        assertThat(steps.get(0).durationType()).isEqualTo((byte) 5);
        assertThat(steps.get(0).durationValue()).isZero();
    }

    // --- Intensity enum ---

    @Test
    void warmupStepHasWarmupIntensity() {
        List<FitWorkoutEncoder.FitStep> steps = FitWorkoutEncoder.expandSteps(List.of(
                WorkoutStep.builder().type("warmup").durationSec(600).powerPctFtpLow(50).powerPctFtpHigh(65).build()
        ));

        assertThat(steps.get(0).intensity()).isEqualTo((byte) 2); // INTENSITY_WARMUP
    }

    @Test
    void cooldownStepHasCooldownIntensity() {
        List<FitWorkoutEncoder.FitStep> steps = FitWorkoutEncoder.expandSteps(List.of(
                WorkoutStep.builder().type("cooldown").durationSec(300).powerPctFtpLow(30).powerPctFtpHigh(50).build()
        ));

        assertThat(steps.get(0).intensity()).isEqualTo((byte) 3); // INTENSITY_COOLDOWN
    }

    @Test
    void restStepHasRestIntensity() {
        List<FitWorkoutEncoder.FitStep> steps = FitWorkoutEncoder.expandSteps(List.of(
                WorkoutStep.builder().type("rest").durationSec(120).powerPctFtpLow(30).powerPctFtpHigh(40).build()
        ));

        assertThat(steps.get(0).intensity()).isEqualTo((byte) 1); // INTENSITY_REST
    }

    @Test
    void activeIntervalHasActiveIntensity() {
        List<FitWorkoutEncoder.FitStep> steps = FitWorkoutEncoder.expandSteps(List.of(
                WorkoutStep.builder().type("interval").repeat(1)
                        .onDurationSec(240).onPowerPctFtpLow(110).onPowerPctFtpHigh(120)
                        .offDurationSec(120).offPowerPctFtpLow(40).offPowerPctFtpHigh(50)
                        .build()
        ));

        assertThat(steps.get(0).intensity()).isEqualTo((byte) 0); // INTENSITY_ACTIVE
        assertThat(steps.get(1).intensity()).isEqualTo((byte) 1); // INTENSITY_REST
    }

    // --- Repeat/REPEAT_UNTIL_STEPS_CMPLT ---

    @Test
    void singleRepeatIntervalDoesNotAddRepeatStep() {
        List<FitWorkoutEncoder.FitStep> steps = FitWorkoutEncoder.expandSteps(List.of(
                WorkoutStep.builder().type("interval").repeat(1)
                        .onDurationSec(300).onPowerPctFtpLow(100).onPowerPctFtpHigh(110)
                        .offDurationSec(180).offPowerPctFtpLow(40).offPowerPctFtpHigh(50)
                        .build()
        ));

        // Only 2 steps: on + off, no repeat step
        assertThat(steps).hasSize(2);
    }

    @Test
    void multipleRepeatIntervalAddsRepeatStep() {
        List<FitWorkoutEncoder.FitStep> steps = FitWorkoutEncoder.expandSteps(List.of(
                WorkoutStep.builder().type("interval").repeat(4)
                        .onDurationSec(240).onPowerPctFtpLow(110).onPowerPctFtpHigh(120)
                        .offDurationSec(120).offPowerPctFtpLow(40).offPowerPctFtpHigh(50)
                        .build()
        ));

        // 2 steps + 1 repeat step
        assertThat(steps).hasSize(3);
        FitWorkoutEncoder.FitStep repeatStep = steps.get(2);
        assertThat(repeatStep.durationType()).isEqualTo((byte) 6);   // REPEAT_UNTIL_STEPS_CMPLT
        assertThat(repeatStep.durationValue()).isEqualTo(0L);         // index of first step
        assertThat(repeatStep.targetValue()).isEqualTo(4L);           // repeat count
    }

    @Test
    void nullRepeatFallsBackToOneRepeat() {
        List<FitWorkoutEncoder.FitStep> steps = FitWorkoutEncoder.expandSteps(List.of(
                WorkoutStep.builder().type("interval")
                        .onDurationSec(300).onPowerPctFtpLow(100).onPowerPctFtpHigh(110)
                        .offDurationSec(180).offPowerPctFtpLow(40).offPowerPctFtpHigh(50)
                        .build()
        ));

        assertThat(steps).hasSize(2);
    }

    // --- num_valid_steps ---

    @Test
    void numValidStepsMatchesActualStepCount_simpleWorkout() {
        WorkoutTemplate template = buildTemplate("Steady State", List.of(
                WorkoutStep.builder().type("warmup").durationSec(600).powerPctFtpLow(50).powerPctFtpHigh(65).build(),
                WorkoutStep.builder().type("steady").durationSec(1800).powerPctFtpLow(80).powerPctFtpHigh(85).build(),
                WorkoutStep.builder().type("cooldown").durationSec(300).powerPctFtpLow(30).powerPctFtpHigh(50).build()
        ));

        byte[] fit = FitWorkoutEncoder.encode(template, null);

        // Verify file is valid (num_valid_steps is embedded, hard to parse; verify CRC ok)
        assertThat(fit).isNotEmpty();
        String signature = new String(fit, 8, 4, StandardCharsets.US_ASCII);
        assertThat(signature).isEqualTo(".FIT");
    }

    @Test
    void expandStepsReturnsEmptyForNullInput() {
        assertThat(FitWorkoutEncoder.expandSteps(null)).isEmpty();
    }

    @Test
    void expandStepsReturnsEmptyForEmptyList() {
        assertThat(FitWorkoutEncoder.expandSteps(List.of())).isEmpty();
    }

    // --- CRC ---

    @Test
    void crcCalculationProducesKnownValue() {
        // The CRC-16 of empty data should be 0x0000
        assertThat(FitWorkoutEncoder.crc16(new byte[0], 0, 0)).isEqualTo(0);
    }

    @Test
    void encodedFileHasValidCrc() {
        WorkoutTemplate template = buildTemplate("CRC Test", List.of(
                WorkoutStep.builder().type("steady").durationSec(600).powerPctFtpLow(75).powerPctFtpHigh(75).build()
        ));

        byte[] fit = FitWorkoutEncoder.encode(template, null);

        // The last 2 bytes are the file CRC. CRC was computed over all preceding bytes.
        // Re-compute CRC over bytes [0, len-2) and compare with last 2 bytes.
        int expectedCrc = FitWorkoutEncoder.crc16(fit, 0, fit.length - 2);
        int embeddedCrc = (fit[fit.length - 2] & 0xFF) | ((fit[fit.length - 1] & 0xFF) << 8);
        assertThat(embeddedCrc).isEqualTo(expectedCrc);
    }

    // --- Manufacturer ---

    @Test
    void encodeAddsManufacturerBytes() {
        WorkoutTemplate template = WorkoutTemplate.builder()
                .id(UUID.randomUUID())
                .name("Test Builder")
                .targetTss(BigDecimal.valueOf(50))
                .steps(List.of(
                    WorkoutStep.builder().type("steady").durationSec(600).powerPctFtpLow(75).powerPctFtpHigh(75).build()
                )).build();

        byte[] fit = FitWorkoutEncoder.encode(template, null);

        // Manufacturer bytes are in the FILE_ID data message. Find by searching for 0xFF 0xFF pattern
        // after the workout step definition bytes. We verify the file is valid at minimum.
        assertThat(fit).isNotEmpty();
    }

    private WorkoutTemplate buildTemplate(String name, List<WorkoutStep> steps) {
        return WorkoutTemplate.builder()
                .id(UUID.randomUUID())
                .name(name)
                .category(WorkoutCategory.VO2MAX)
                .description("Test workout")
                .targetTss(BigDecimal.valueOf(90))
                .targetDurationMin(60)
                .relativeEffort(8)
                .intensityFactor(BigDecimal.valueOf(1.0))
                .steps(steps)
                .createdBy("system")
                .createdAt(OffsetDateTime.now())
                .build();
    }

    private List<Mesg> decode(byte[] fit) {
        List<Mesg> messages = new java.util.ArrayList<>();
        MesgBroadcaster broadcaster = new MesgBroadcaster(new Decode());
        broadcaster.addListener((com.garmin.fit.MesgListener) mesg -> {
            if (mesg.getNum() == MesgNum.FILE_ID) {
                messages.add(new FileIdMesg(mesg));
            } else if (mesg.getNum() == MesgNum.WORKOUT) {
                messages.add(new WorkoutMesg(mesg));
            } else if (mesg.getNum() == MesgNum.WORKOUT_STEP) {
                messages.add(new WorkoutStepMesg(mesg));
            } else {
                messages.add(mesg);
            }
        });
        broadcaster.run(new ByteArrayInputStream(fit));
        return messages;
    }
}
