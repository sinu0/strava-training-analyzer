package pl.strava.analizator.application;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.within;

import java.util.List;

import org.junit.jupiter.api.Test;

class PolylineCodecTest {

    @Test
    void encodesGoogleReferenceExampleAtDefaultPrecision() {
        List<double[]> points = List.of(new double[]{38.5, -120.2}, new double[]{40.7, -120.95},
                new double[]{43.252, -126.453});

        assertThat(PolylineCodec.encodeLatLng(points)).isEqualTo("_p~iF~ps|U_ulLnnqC_mqNvxq`@");
        assertThat(PolylineCodec.decodeToLatLng("_p~iF~ps|U_ulLnnqC_mqNvxq`@"))
                .extracting(p -> p[0]).containsExactly(38.5, 40.7, 43.252);
    }

    @Test
    void roundTripsAtSixDigitsIncludingNegativeCoordinates() {
        List<double[]> points = List.of(new double[]{50.061947, 19.936856}, new double[]{-33.856784, 151.215297},
                new double[]{-0.000001, -179.999999}, new double[]{89.999999, 0.000001});

        String encoded = PolylineCodec.encodeLatLng(points, 1e6);
        List<double[]> decoded = PolylineCodec.decodeToLatLng(encoded, 1e6);

        assertThat(decoded).hasSize(points.size());
        for (int i = 0; i < points.size(); i++) {
            assertThat(decoded.get(i)[0]).isCloseTo(points.get(i)[0], within(1e-9));
            assertThat(decoded.get(i)[1]).isCloseTo(points.get(i)[1], within(1e-9));
        }
    }

    @Test
    void sixDigitPrecisionKeepsDetailLostAtFive() {
        List<double[]> points = List.of(new double[]{50.0000014, 19.0000026});

        assertThat(PolylineCodec.decodeToLatLng(PolylineCodec.encodeLatLng(points, 1e6), 1e6).get(0))
                .containsExactly(50.000001, 19.000003);
        assertThat(PolylineCodec.decodeToLatLng(PolylineCodec.encodeLatLng(points)).get(0))
                .containsExactly(50.0, 19.0);
    }

    @Test
    void emptyInputs() {
        assertThat(PolylineCodec.encodeLatLng(List.of(), 1e6)).isNull();
        assertThat(PolylineCodec.decodeToLatLng(null, 1e6)).isEmpty();
        assertThat(PolylineCodec.decodeToLatLng("", 1e6)).isEmpty();
    }
}
