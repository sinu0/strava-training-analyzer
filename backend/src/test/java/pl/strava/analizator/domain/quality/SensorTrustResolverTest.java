package pl.strava.analizator.domain.quality;

import static org.assertj.core.api.Assertions.assertThat;

import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

import org.junit.jupiter.api.Test;

class SensorTrustResolverTest {

    private static final LocalDate SUSPECT_FROM = LocalDate.of(2020, 1, 1);
    private static final LocalDate TRUSTED_FROM = LocalDate.of(2025, 6, 22);
    private final SensorTrustResolver resolver = new SensorTrustResolver(List.of(
            period(SUSPECT_FROM, TRUSTED_FROM.minusDays(1), SensorTrust.SUSPECT, false, PeriodStatus.ACTIVE),
            period(LocalDate.of(2023, 1, 1), LocalDate.of(2023, 12, 31), SensorTrust.SUSPECT, true, PeriodStatus.ACTIVE),
            period(TRUSTED_FROM, null, SensorTrust.TRUSTED, false, PeriodStatus.ACTIVE),
            period(LocalDate.of(2023, 5, 1), LocalDate.of(2023, 7, 1), SensorTrust.UNTRUSTED, false, PeriodStatus.PROPOSED),
            period(LocalDate.of(2021, 3, 1), LocalDate.of(2021, 3, 31), SensorTrust.UNTRUSTED, false, PeriodStatus.REJECTED)));

    @Test
    void reliableMeterPeriodIsTrusted() {
        assertThat(resolve(LocalDate.of(2026, 5, 1))).isEqualTo(SensorTrust.TRUSTED);
    }

    @Test
    void oldMeterPeriodIsSuspect() {
        assertThat(resolve(LocalDate.of(2022, 5, 1))).isEqualTo(SensorTrust.SUSPECT);
    }

    @Test
    void proposedFailurePeriodCountsAsSuspectUntilConfirmed() {
        assertThat(resolve(LocalDate.of(2023, 6, 1))).isEqualTo(SensorTrust.SUSPECT);
        assertThat(resolver.isStrict(SensorType.POWER, LocalDate.of(2023, 6, 1))).isTrue();
    }

    @Test
    void rejectedProposalIsIgnored() {
        assertThat(resolve(LocalDate.of(2021, 3, 10))).isEqualTo(SensorTrust.SUSPECT);
    }

    @Test
    void confirmedFailurePeriodIsUntrusted() {
        SensorTrustResolver confirmed = new SensorTrustResolver(List.of(
                period(LocalDate.of(2023, 5, 1), LocalDate.of(2023, 7, 1), SensorTrust.UNTRUSTED, false, PeriodStatus.ACTIVE)));

        assertThat(confirmed.resolve(SensorType.POWER, LocalDate.of(2023, 6, 1), null, StreamVerdict.OK,
                CalibrationVerdict.OK)).isEqualTo(SensorTrust.UNTRUSTED);
    }

    @Test
    void badStreamOrMissingStreamIsUntrustedEvenInGoodPeriod() {
        LocalDate day = LocalDate.of(2026, 5, 1);
        assertThat(resolver.resolve(SensorType.POWER, day, null, StreamVerdict.UNTRUSTED, CalibrationVerdict.OK))
                .isEqualTo(SensorTrust.UNTRUSTED);
        assertThat(resolver.resolve(SensorType.POWER, day, null, StreamVerdict.MISSING, CalibrationVerdict.UNKNOWN))
                .isEqualTo(SensorTrust.UNTRUSTED);
    }

    @Test
    void calibrationOutOfBandMakesARideSuspect() {
        assertThat(resolver.resolve(SensorType.POWER, LocalDate.of(2026, 5, 1), null, StreamVerdict.OK,
                CalibrationVerdict.OUT_OF_BAND)).isEqualTo(SensorTrust.SUSPECT);
    }

    @Test
    void userOverrideWins() {
        assertThat(resolver.resolve(SensorType.POWER, LocalDate.of(2022, 5, 1), SensorTrust.TRUSTED,
                StreamVerdict.UNTRUSTED, CalibrationVerdict.OUT_OF_BAND)).isEqualTo(SensorTrust.TRUSTED);
    }

    @Test
    void noPeriodMeansTrustFollowsTheData() {
        SensorTrustResolver empty = new SensorTrustResolver(List.of());

        assertThat(empty.resolve(SensorType.HR, LocalDate.of(2019, 1, 1), null, StreamVerdict.OK, CalibrationVerdict.UNKNOWN))
                .isEqualTo(SensorTrust.TRUSTED);
    }

    @Test
    void weightsFollowTrust() {
        assertThat(SensorTrust.TRUSTED.weight()).isEqualTo(1.0);
        assertThat(SensorTrust.SUSPECT.weight()).isEqualTo(0.5);
        assertThat(SensorTrust.UNTRUSTED.weight()).isZero();
    }

    private SensorTrust resolve(LocalDate date) {
        return resolver.resolve(SensorType.POWER, date, null, StreamVerdict.OK, CalibrationVerdict.OK);
    }

    private static SensorPeriod period(LocalDate from, LocalDate to, SensorTrust trust, boolean strict, PeriodStatus status) {
        return new SensorPeriod(UUID.randomUUID(), SensorType.POWER, from, to, trust, strict, status, "USER", null);
    }
}
