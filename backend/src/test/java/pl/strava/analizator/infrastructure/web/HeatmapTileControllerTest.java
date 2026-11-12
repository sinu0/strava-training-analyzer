package pl.strava.analizator.infrastructure.web;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.WebMvcTest;
import org.springframework.context.annotation.Import;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import pl.strava.analizator.application.heatmap.HeatmapService;
import pl.strava.analizator.domain.heatmap.HeatmapSegmentView;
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
        double[] tile = HeatmapTileController.tileBounds(14, 9100, 5560);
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
    void colorRatioIsLogOfCountOverLogOfGlobalMax() {
        assertThat(HeatmapTileController.colorRatio(1, 1)).isZero();
        assertThat(HeatmapTileController.colorRatio(1, 100)).isZero();
        assertThat(HeatmapTileController.colorRatio(10, 100)).isEqualTo(0.5, within(1e-9));
        assertThat(HeatmapTileController.colorRatio(100, 100)).isEqualTo(1.0);
    }

    @Test
    void tileBounds_correctForZ12X2200Y1400() {
        double[] b = HeatmapTileController.tileBounds(12, 2200, 1400);
        assertThat(b[0]).isLessThan(b[1]);
        assertThat(b[2]).isLessThan(b[3]);
        assertThat(b[0]).isGreaterThan(40.0);
        assertThat(b[1]).isLessThan(60.0);
    }

    @Test
    void colorInterpolation_ratioZeroIsBrightBlue() {
        int[] c = HeatmapTileController.interpolateColor(0.0);
        assertThat(c[0]).isEqualTo(0x00);
        assertThat(c[2]).isEqualTo(0xFF);
    }

    @Test
    void colorInterpolation_ratioOneIsRed() {
        int[] c = HeatmapTileController.interpolateColor(1.0);
        assertThat(c[0]).isEqualTo(0xFF);
        assertThat(c[1]).isEqualTo(0x00);
        assertThat(c[2]).isEqualTo(0x00);
    }

    @Test
    void lonToPixel_centerOfTileIsHalfTileSize() {
        assertThat(HeatmapTileController.lonToPixel(-90.0, 1, 0)).isEqualTo(128.0);
    }
}
