package pl.strava.analizator.elevation.application;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.anyList;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

import java.util.Arrays;
import java.util.Collections;
import java.util.List;

import org.junit.jupiter.api.Test;

import pl.strava.analizator.elevation.domain.port.ElevationLookupPort;

class ElevationServiceTest {

    private final ElevationLookupPort port = mock(ElevationLookupPort.class);
    private final ElevationService service = new ElevationService(port);

    @Test
    void delegatesValidPointsToThePort() {
        List<double[]> points = List.of(new double[] {50.06, 19.94}, new double[] {-90, 180});
        when(port.lookup(points)).thenReturn(Arrays.asList(214.0, null));

        assertThat(service.lookup(points)).containsExactly(214.0, null);
    }

    @Test
    void acceptsTheMaximumOf500Points() {
        when(port.lookup(anyList())).thenReturn(Collections.nCopies(500, null));

        assertThat(service.lookup(Collections.nCopies(500, new double[] {0, 0}))).hasSize(500);
    }

    @Test
    void rejectsEmptyOrTooManyPoints() {
        assertThatThrownBy(() -> service.lookup(List.of())).isInstanceOf(IllegalArgumentException.class);
        assertThatThrownBy(() -> service.lookup(null)).isInstanceOf(IllegalArgumentException.class);
        assertThatThrownBy(() -> service.lookup(Collections.nCopies(501, new double[] {0, 0})))
                .isInstanceOf(IllegalArgumentException.class);
        verifyNoInteractions(port);
    }

    @Test
    void rejectsMalformedOrOutOfRangePoints() {
        for (double[] bad : List.of(new double[] {91, 0}, new double[] {0, -181}, new double[] {1},
                new double[] {Double.NaN, 0})) {
            assertThatThrownBy(() -> service.lookup(List.of(bad))).isInstanceOf(IllegalArgumentException.class);
        }
        assertThatThrownBy(() -> service.lookup(Arrays.asList((double[]) null)))
                .isInstanceOf(IllegalArgumentException.class);
        verifyNoInteractions(port);
    }
}
