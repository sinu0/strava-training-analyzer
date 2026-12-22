package pl.strava.analizator.domain.model;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;

class SportTypesFilterTest {

    @Test
    void ridesStandForEveryBikeTypeAndAPlainTypeForItself() {
        assertThat(SportTypes.matching("rides")).contains("cycling", "virtual_ride", "ebikeride").doesNotContain("strength")
                .allMatch(SportTypes::isCycling);
        assertThat(SportTypes.matching("Strength")).containsExactly("strength");
    }
}
