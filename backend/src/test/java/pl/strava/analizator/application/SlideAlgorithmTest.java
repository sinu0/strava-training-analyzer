package pl.strava.analizator.application;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import pl.strava.analizator.domain.model.HeatmapPoint;

import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;

class SlideAlgorithmTest {

    private SlideAlgorithm slider;
    private SlideAlgorithm.DensitySurface flatSurface;

    @BeforeEach
    void setUp() {
        slider = new SlideAlgorithm();
        flatSurface = new SlideAlgorithm.DensitySurface() {
            @Override public HeatmapPoint gradientAt(HeatmapPoint p) { return HeatmapPoint.zero(); }
            @Override public double valueAt(HeatmapPoint p) { return 0; }
        };
    }

    @Test
    void rdpSimplifyReducesPoints() {
        List<HeatmapPoint> pts = List.of(
            new HeatmapPoint(50.000, 19.000),
            new HeatmapPoint(50.001, 19.001),
            new HeatmapPoint(50.002, 19.002),
            new HeatmapPoint(50.003, 19.003),
            new HeatmapPoint(50.004, 19.004)
        );
        List<HeatmapPoint> simplified = SlideAlgorithm.rdpSimplify(pts, 0.00001);
        assertThat(simplified.size()).isLessThan(pts.size());
    }

}
