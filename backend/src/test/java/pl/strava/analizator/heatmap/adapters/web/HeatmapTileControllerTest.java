package pl.strava.analizator.heatmap.adapters.web;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.WebMvcTest;
import org.springframework.context.annotation.Import;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import pl.strava.analizator.heatmap.adapters.tiles.HeatmapTileRenderer;
import pl.strava.analizator.heatmap.application.HeatmapService;
import pl.strava.analizator.heatmap.domain.HeatmapSegmentView;
import pl.strava.analizator.infrastructure.config.SecurityConfig;

import javax.imageio.ImageIO;
import java.awt.image.BufferedImage;
import java.io.ByteArrayInputStream;
import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.within;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@WebMvcTest(HeatmapTileController.class)
@Import(SecurityConfig.class)
class HeatmapTileControllerTest {

    @Autowired
    private MockMvc mockMvc;

    @MockitoBean
    private HeatmapService heatmapService;

    @Test
    void returnsTransparentPngForEmptyTileWithShortCache() throws Exception {
        when(heatmapService.segmentsIn(anyDouble(), anyDouble(), anyDouble(), anyDouble())).thenReturn(List.of());

        byte[] body = mockMvc.perform(get("/api/activities/heatmap/tile/12/2200/1400.png"))
                .andExpect(status().isOk())
                .andExpect(content().contentType("image/png"))
                .andExpect(header().string("Cache-Control", "public, max-age=60"))
                .andReturn().getResponse().getContentAsByteArray();

        BufferedImage image = ImageIO.read(new ByteArrayInputStream(body));
        assertThat(image.getWidth()).isEqualTo(256);
        assertThat(image.getRGB(128, 128) >>> 24).isZero();
    }

    @Test
    void versionedTileIsCachedLong() throws Exception {
        when(heatmapService.segmentsIn(anyDouble(), anyDouble(), anyDouble(), anyDouble())).thenReturn(List.of());

        mockMvc.perform(get("/api/activities/heatmap/tile/12/2200/1400.png").param("v", "42"))
                .andExpect(status().isOk())
                .andExpect(header().string("Cache-Control", "public, max-age=86400"));
    }

    @Test
    void singlePassIsVisibleAndQueryIsPaddedBeyondTheTile() throws Exception {
        double[] tile = HeatmapTileRenderer.tileBounds(14, 9100, 5560);
        double midLat = (tile[0] + tile[1]) / 2;
        HeatmapSegmentView seg = new HeatmapSegmentView(midLat, tile[2] - 0.01, midLat, tile[3] + 0.01, 1);
        when(heatmapService.segmentsIn(anyDouble(), anyDouble(), anyDouble(), anyDouble())).thenReturn(List.of(seg));
        when(heatmapService.maxCount()).thenReturn(1);

        byte[] body = mockMvc.perform(get("/api/activities/heatmap/tile/14/9100/5560.png"))
                .andExpect(status().isOk())
                .andReturn().getResponse().getContentAsByteArray();

        BufferedImage image = ImageIO.read(new ByteArrayInputStream(body));
        int pixel = image.getRGB(128, 128);
        assertThat(pixel >>> 24).isGreaterThan(150); // visible
        assertThat(pixel & 0xFF).isEqualTo(0xFF); // lowest colour (blue)
        verify(heatmapService).segmentsIn(
                doubleThat(v -> v < tile[0]), doubleThat(v -> v < tile[2]),
                doubleThat(v -> v > tile[1]), doubleThat(v -> v > tile[3]));
    }

    @Test
    void parallelLinesTenMetresApartGlowAsOneBand() {
        assertThat(alphaBetweenParallelLines(10)).isGreaterThan(100);
    }

    @Test
    void parallelStreetsSixtyMetresApartStaySeparate() {
        assertThat(alphaBetweenParallelLines(60)).isZero();
    }

    @Test
    void shortGapAlongALineIsFilled() {
        double[] tile = HeatmapTileRenderer.tileBounds(17, 72_800, 44_400);
        double lat = (tile[0] + tile[1]) / 2;
        double lngMid = (tile[2] + tile[3]) / 2;
        double gap = 12 / (111_195 * Math.cos(Math.toRadians(lat))); // 12 m
        List<HeatmapSegmentView> segments = List.of(
                new HeatmapSegmentView(lat, tile[2], lat, lngMid - gap / 2, 5),
                new HeatmapSegmentView(lat, lngMid + gap / 2, lat, tile[3], 5));

        BufferedImage image = render(17, segments, 5);

        assertThat(image.getRGB(128, 128) >>> 24).isGreaterThan(150);
    }

    /** Alpha midway between two east–west lines {@code metres} apart at z17. */
    private static int alphaBetweenParallelLines(double metres) {
        double[] tile = HeatmapTileRenderer.tileBounds(17, 72_800, 44_400);
        double lat = (tile[0] + tile[1]) / 2;
        double offset = metres / 2 / 111_195;
        List<HeatmapSegmentView> segments = List.of(
                new HeatmapSegmentView(lat + offset, tile[2] - 0.001, lat + offset, tile[3] + 0.001, 3),
                new HeatmapSegmentView(lat - offset, tile[2] - 0.001, lat - offset, tile[3] + 0.001, 3));
        BufferedImage image = render(17, segments, 3);
        int row = (int) Math.round(HeatmapTileRenderer.latToPixel(lat, 17, 44_400));
        return image.getRGB(128, row) >>> 24;
    }

    private static BufferedImage render(int z, List<HeatmapSegmentView> segments, int maxCount) {
        double[] tile = HeatmapTileRenderer.tileBounds(z, 72_800, 44_400);
        double sigma = HeatmapTileRenderer.sigmaPixels(z, (tile[0] + tile[1]) / 2);
        return HeatmapTileRenderer.renderDensity(z, 72_800, 44_400, segments, maxCount, sigma,
                HeatmapTileRenderer.padPixels(sigma));
    }

    @Test
    void colorRatioIsLogOfCountOverLogOfGlobalMax() {
        assertThat(HeatmapTileRenderer.colorRatio(1, 1)).isZero();
        assertThat(HeatmapTileRenderer.colorRatio(1, 100)).isZero();
        assertThat(HeatmapTileRenderer.colorRatio(10, 100)).isEqualTo(0.5, within(1e-9));
        assertThat(HeatmapTileRenderer.colorRatio(100, 100)).isEqualTo(1.0);
    }

    @Test
    void tileBounds_correctForZ12X2200Y1400() {
        double[] b = HeatmapTileRenderer.tileBounds(12, 2200, 1400);
        assertThat(b[0]).isLessThan(b[1]);
        assertThat(b[2]).isLessThan(b[3]);
        assertThat(b[0]).isGreaterThan(40.0);
        assertThat(b[1]).isLessThan(60.0);
    }

    @Test
    void colorInterpolation_ratioZeroIsBrightBlue() {
        int[] c = HeatmapTileRenderer.interpolateColor(0.0);
        assertThat(c[0]).isEqualTo(0x00);
        assertThat(c[2]).isEqualTo(0xFF);
    }

    @Test
    void colorInterpolation_ratioOneIsRed() {
        int[] c = HeatmapTileRenderer.interpolateColor(1.0);
        assertThat(c[0]).isEqualTo(0xFF);
        assertThat(c[1]).isEqualTo(0x00);
        assertThat(c[2]).isEqualTo(0x00);
    }

    @Test
    void lonToPixel_centerOfTileIsHalfTileSize() {
        assertThat(HeatmapTileRenderer.lonToPixel(-90.0, 1, 0)).isEqualTo(128.0);
    }
}
