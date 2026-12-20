package pl.strava.analizator.domain.model;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;

class SportTypesTest {

    @Test
    void classifiesStoredValues() {
        assertThat(SportTypes.isCycling("cycling")).isTrue();
        assertThat(SportTypes.isOutdoorCycling("cycling")).isTrue();
        assertThat(SportTypes.isCycling("virtual_ride")).isTrue();
        assertThat(SportTypes.isOutdoorCycling("virtual_ride")).isFalse();
        for (String other : new String[] {"running", "walking", "strength", "swimming", "kayaking", "elliptical", "unknown"}) {
            assertThat(SportTypes.isCycling(other)).as(other).isFalse();
        }
    }

    @Test
    void acceptsRawStravaValues() {
        for (String raw : new String[] {"Ride", "GravelRide", "MountainBikeRide", "EBikeRide", "EMountainBikeRide"}) {
            assertThat(SportTypes.isOutdoorCycling(raw)).as(raw).isTrue();
        }
        assertThat(SportTypes.isCycling("VirtualRide")).isTrue();
        assertThat(SportTypes.isOutdoorCycling("VirtualRide")).isFalse();
        assertThat(SportTypes.isCycling("Run")).isFalse();
        assertThat(SportTypes.isCycling("Hike")).isFalse();
    }

    @Test
    void nullAndBlankAreNotCycling() {
        assertThat(SportTypes.isCycling(null)).isFalse();
        assertThat(SportTypes.isOutdoorCycling("")).isFalse();
    }
}
