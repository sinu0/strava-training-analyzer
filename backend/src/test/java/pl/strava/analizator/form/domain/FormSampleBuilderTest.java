package pl.strava.analizator.form.domain;

import pl.strava.analizator.domain.form.HourlyWeather;
import pl.strava.analizator.domain.form.WeatherHour;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.within;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.OffsetDateTime;
import java.time.ZoneId;
import java.time.ZoneOffset;
import java.util.List;
import java.util.Map;
import java.util.UUID;

import org.junit.jupiter.api.Test;

import pl.strava.analizator.domain.model.Activity;
import pl.strava.analizator.segments.domain.Segment;
import pl.strava.analizator.segments.domain.SegmentEffort;

class FormSampleBuilderTest {

    private static final ZoneId ZONE = ZoneId.of("Europe/Warsaw");
    private static final OffsetDateTime DAY_ONE = OffsetDateTime.of(2025, 5, 1, 8, 0, 0, 0, ZoneOffset.UTC);
    // segment heading due north
    private static final Segment NORTH = Segment.builder().id(7L).distanceM(new BigDecimal("1000"))
            .averageGrade(new BigDecimal("3.5")).startLatitude(52.0).startLongitude(21.0)
            .endLatitude(52.009).endLongitude(21.0).build();

    @Test
    void firstEffortOnSegmentHasNoPrior() {
        FormSampleBuilder builder = new FormSampleBuilder(ZONE);

        List<FormEffortSample> samples = builder.add(ride(DAY_ONE, effort(200, (short) 250, true)));

        FormEffortSample sample = samples.get(0);
        assertThat(sample.priorCount()).isZero();
        assertThat(sample.priorLogSpeed()).isNull();
        assertThat(sample.logSpeed()).isCloseTo(Math.log(1000.0 / 200), within(1e-9));
        assertThat(sample.logPower()).isCloseTo(Math.log(250), within(1e-9));
        assertThat(sample.date()).isEqualTo(DAY_ONE.toLocalDate());
    }

    @Test
    void priorIsMedianOfEarlierRidesOnly() {
        FormSampleBuilder builder = new FormSampleBuilder(ZONE);
        builder.add(ride(DAY_ONE, effort(200, (short) 250, true)));
        builder.add(ride(DAY_ONE.plusDays(1), effort(250, (short) 230, true)));
        builder.add(ride(DAY_ONE.plusDays(2), effort(100, (short) 300, true)));

        // two laps in the same ride must not see each other
        List<FormEffortSample> samples = builder.add(ride(DAY_ONE.plusDays(3),
                effort(180, (short) 260, true), effort(170, (short) 270, true)));

        assertThat(samples).hasSize(2);
        assertThat(samples).allSatisfy(sample -> {
            assertThat(sample.priorCount()).isEqualTo(3);
            assertThat(sample.priorLogSpeed()).isCloseTo(Math.log(1000.0 / 200), within(1e-9));
            assertThat(sample.priorLogPower()).isCloseTo(Math.log(250), within(1e-9));
        });
    }

    @Test
    void estimatedPowerIsNotATargetNorAPrior() {
        FormSampleBuilder builder = new FormSampleBuilder(ZONE);
        builder.add(ride(DAY_ONE, effort(200, (short) 250, false)));

        FormEffortSample sample = builder.add(ride(DAY_ONE.plusDays(1), effort(200, (short) 250, false))).get(0);

        assertThat(sample.logPower()).isNull();
        assertThat(sample.priorLogPower()).isNull();
        assertThat(sample.priorPowerCount()).isZero();
        assertThat(sample.priorLogSpeed()).isNotNull();
    }

    @Test
    void implausibleEffortsAreSkipped() {
        FormSampleBuilder builder = new FormSampleBuilder(ZONE);
        SegmentEffort tooShort = effort(10, (short) 250, true);
        SegmentEffort tooFast = effort(20, (short) 250, true).toBuilder().elapsedTimeSec(35).distanceM(new BigDecimal("2000")).build();

        assertThat(builder.add(ride(DAY_ONE, tooShort, tooFast))).isEmpty();
    }

    @Test
    void effortsWithStopsInsideAreSkipped() {
        FormSampleBuilder builder = new FormSampleBuilder(ZONE);
        SegmentEffort trafficLight = effort(300, (short) 250, true).toBuilder().movingTimeSec(200).build();

        assertThat(builder.add(ride(DAY_ONE, trafficLight))).isEmpty();
    }

    @Test
    void speedUsesMovingTimeWhenAvailable() {
        FormSampleBuilder builder = new FormSampleBuilder(ZONE);
        SegmentEffort shortPause = effort(200, (short) 250, true).toBuilder().movingTimeSec(190).build();

        FormEffortSample sample = builder.add(ride(DAY_ONE, shortPause)).get(0);

        assertThat(sample.logSpeed()).isCloseTo(Math.log(1000.0 / 190), within(1e-9));
        assertThat(sample.durationSec()).isEqualTo(190);
    }

    @Test
    void untrustedPowerIsNeitherATargetNorAPrior() {
        FormSampleBuilder builder = new FormSampleBuilder(ZONE);
        FormRide bad = ride(DAY_ONE, effort(200, (short) 250, true));
        builder.add(new FormRide(bad.activity(), bad.efforts(), bad.segments(), null,
                pl.strava.analizator.quality.domain.SensorTrust.UNTRUSTED,
                pl.strava.analizator.quality.domain.SensorTrust.TRUSTED));

        FormEffortSample next = builder.add(ride(DAY_ONE.plusDays(1), effort(200, (short) 250, true))).get(0);

        assertThat(next.priorPowerCount()).isZero();
        assertThat(next.powerTrustWeight()).isEqualTo(1.0);
    }

    @Test
    void suspectPowerCountsHalfAndUntrustedHeartRateIsDropped() {
        FormSampleBuilder builder = new FormSampleBuilder(ZONE);
        FormRide base = ride(DAY_ONE, effort(200, (short) 250, true));

        FormEffortSample sample = builder.add(new FormRide(base.activity(), base.efforts(), base.segments(), null,
                pl.strava.analizator.quality.domain.SensorTrust.SUSPECT,
                pl.strava.analizator.quality.domain.SensorTrust.UNTRUSTED)).get(0);

        assertThat(sample.logPower()).isNotNull();
        assertThat(sample.powerTrustWeight()).isEqualTo(0.5);
        assertThat(sample.averageHeartrate()).isNull();
    }

    @Test
    void effortWithAStopInsideItsStreamSliceIsSkipped() {
        FormSampleBuilder builder = new FormSampleBuilder(ZONE);
        int n = 400;
        int[] time = new int[n];
        double[] velocity = new double[n];
        for (int i = 0; i < n; i++) {
            time[i] = i;
            velocity[i] = i >= 150 && i < 170 ? 0.0 : 6.0;
        }
        Activity activity = activity(DAY_ONE).toBuilder().timeStream(time).velocityStream(velocity).build();
        SegmentEffort withStop = effort(200, (short) 250, true).toBuilder().activityId(activity.getId())
                .startIndex(100).endIndex(300).build();
        SegmentEffort clean = effort(90, (short) 250, true).toBuilder().activityId(activity.getId())
                .startIndex(200).endIndex(290).distanceM(new BigDecimal("500")).build();

        List<FormEffortSample> samples = builder.add(new FormRide(activity, List.of(withStop, clean), Map.of(7L, NORTH), null));

        assertThat(samples).singleElement().extracting(FormEffortSample::effortId).isEqualTo(clean.getId());
    }

    @Test
    void workBeforeEffortComesFromPowerStream() {
        FormSampleBuilder builder = new FormSampleBuilder(ZONE);
        Activity activity = activity(DAY_ONE).toBuilder()
                .timeStream(new int[] {0, 1, 2, 3, 4, 100})
                .powerStream(new int[] {100, 200, 200, 200, 200, 300})
                .build();
        SegmentEffort effort = effort(200, (short) 250, true).toBuilder().startIndex(3).build();

        FormEffortSample sample = builder.add(new FormRide(activity, List.of(effort), Map.of(7L, NORTH), null)).get(0);

        // 200 W for 3 seconds before index 3
        assertThat(sample.kilojoulesBefore()).isCloseTo(0.6, within(1e-9));
        assertThat(sample.secondsIntoRide()).isCloseTo(3.0, within(1e-9));
    
        // a meter judged broken feeds no work either
        FormEffortSample untrusted = new FormSampleBuilder(ZONE).add(new FormRide(activity, List.of(effort),
                Map.of(7L, NORTH), null, pl.strava.analizator.quality.domain.SensorTrust.UNTRUSTED,
                pl.strava.analizator.quality.domain.SensorTrust.TRUSTED)).get(0);
        assertThat(untrusted.kilojoulesBefore()).isNull();
    }

    @Test
    void longPausesDoNotCountAsWork() {
        FormSampleBuilder builder = new FormSampleBuilder(ZONE);
        Activity activity = activity(DAY_ONE).toBuilder()
                .timeStream(new int[] {0, 1, 1000, 1001})
                .powerStream(new int[] {100, 100, 100, 100})
                .build();
        SegmentEffort effort = effort(200, (short) 250, true).toBuilder().startIndex(3).build();

        FormEffortSample sample = builder.add(new FormRide(activity, List.of(effort), Map.of(7L, NORTH), null)).get(0);

        assertThat(sample.kilojoulesBefore()).isCloseTo((100 + 100 * FormSampleBuilder.MAX_STREAM_GAP_SEC + 100) / 1000.0,
                within(1e-9));
    }

    @Test
    void windFromNorthIsHeadwindOnNorthboundSegment() {
        FormSampleBuilder builder = new FormSampleBuilder(ZONE);
        HourlyWeather weather = new HourlyWeather(List.of(
                new WeatherHour(DAY_ONE.toInstant(), 12.0, 5.0, 0.0),
                new WeatherHour(DAY_ONE.plusHours(1).toInstant(), 14.0, 9.0, 90.0)));

        FormEffortSample sample = builder.add(new FormRide(activity(DAY_ONE),
                List.of(effort(200, (short) 250, true)), Map.of(7L, NORTH), weather)).get(0);

        assertThat(sample.headwindMs()).isCloseTo(5.0, within(1e-6));
        assertThat(sample.crosswindMs()).isCloseTo(0.0, within(1e-6));
        assertThat(sample.temperatureC()).isEqualTo(12.0);
    }

    @Test
    void loopSegmentHasNoWindDirection() {
        FormSampleBuilder builder = new FormSampleBuilder(ZONE);
        Segment loop = NORTH.toBuilder().endLatitude(52.0001).build();
        HourlyWeather weather = new HourlyWeather(List.of(new WeatherHour(DAY_ONE.toInstant(), 12.0, 5.0, 0.0)));

        FormEffortSample sample = builder.add(new FormRide(activity(DAY_ONE),
                List.of(effort(200, (short) 250, true)), Map.of(7L, loop), weather)).get(0);

        assertThat(sample.headwindMs()).isNull();
        assertThat(sample.temperatureC()).isEqualTo(12.0);
    }

    @Test
    void weatherFarFromEffortTimeIsIgnored() {
        HourlyWeather weather = new HourlyWeather(List.of(new WeatherHour(Instant.parse("2025-05-01T20:00:00Z"), 12.0, 5.0, 0.0)));

        assertThat(weather.at(DAY_ONE.toInstant())).isEmpty();
    }

    private static FormRide ride(OffsetDateTime startedAt, SegmentEffort... efforts) {
        Activity activity = activity(startedAt);
        List<SegmentEffort> list = java.util.Arrays.stream(efforts)
                .map(effort -> effort.toBuilder().activityId(activity.getId()).startedAt(startedAt.plusMinutes(10)).build())
                .toList();
        return new FormRide(activity, list, Map.of(7L, NORTH), null);
    }

    private static Activity activity(OffsetDateTime startedAt) {
        return Activity.builder().id(UUID.randomUUID()).sportType("cycling").startedAt(startedAt).build();
    }

    private static SegmentEffort effort(int elapsedSec, short power, boolean measured) {
        return SegmentEffort.builder().id(UUID.randomUUID()).segmentId(7L).startedAt(DAY_ONE)
                .elapsedTimeSec(elapsedSec).distanceM(new BigDecimal("1000"))
                .averagePowerW(power).deviceWatts(measured).averageHeartrate((short) 150).build();
    }
}
