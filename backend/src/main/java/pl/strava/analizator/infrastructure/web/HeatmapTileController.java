package pl.strava.analizator.infrastructure.web;

import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import pl.strava.analizator.application.heatmap.HeatmapService;
import pl.strava.analizator.domain.heatmap.HeatmapSegmentView;

import java.awt.image.BufferedImage;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.util.List;
import javax.imageio.ImageIO;

/**
 * Heatmap PNG tiles rendered as a density map: every segment adds its count along a thin line, the result is blurred
 * with a Gaussian of {@link #SIGMA_M} metres (so lines a few metres apart — road, sidewalk, cycleway — sum into one
 * glowing band and short gaps fill in), then coloured by log(density) / log(global max). Same scale on every tile and
 * the blur sees beyond the tile edge, so there are no seams. Tiles with {@code ?v=} are immutable for that heatmap
 * version and cached long.
 */
@RestController
@RequestMapping("/api/activities/heatmap/tile")
@RequiredArgsConstructor
public class HeatmapTileController {

    private final HeatmapService heatmapService;

    private static final int TILE_SIZE = 256;

    // Bright, visible color ramp: blue → cyan → yellow → red
    private static final double[][] COLOR_STOPS = {
        {0.0,  0x00, 0x80, 0xFF},  // bright blue
        {0.35, 0x00, 0xE5, 0xFF},  // cyan
        {0.6,  0xFF, 0xA0, 0x00},  // amber
        {0.8,  0xFF, 0x40, 0x00},  // orange-red
        {1.0,  0xFF, 0x00, 0x00}   // red
    };

    /** Blur radius on the ground: parallel ways and gaps within ~2σ merge visually. */
    static final double SIGMA_M = 6;
    private static final double MIN_SIGMA_PX = 0.7;
    private static final double MAX_SIGMA_PX = 5;
    /** Density below this (in passes) is transparent — the glow's outer edge. */
    private static final double MIN_VISIBLE = 0.25;

    @GetMapping("/{z}/{x}/{y}.png")
    public ResponseEntity<byte[]> getTile(
            @PathVariable int z,
            @PathVariable int x,
            @PathVariable int y,
            @RequestParam(required = false) String v) {

        double[] tile = tileBounds(z, x, y);
        double sigma = sigmaPixels(z, (tile[0] + tile[1]) / 2);
        int pad = padPixels(sigma);
        double padTiles = (double) pad / TILE_SIZE;
        double[] bounds = tileBounds(z, x - padTiles, y - padTiles, x + 1 + padTiles, y + 1 + padTiles);
        List<HeatmapSegmentView> segments = heatmapService.segmentsIn(bounds[0], bounds[2], bounds[1], bounds[3]);
        byte[] png = encode(renderDensity(z, x, y, segments, heatmapService.maxCount(), sigma, pad));

        return ResponseEntity.ok()
                .contentType(MediaType.IMAGE_PNG)
                .header(HttpHeaders.CACHE_CONTROL, v != null ? "public, max-age=86400" : "public, max-age=60")
                .body(png);
    }

    static double sigmaPixels(int z, double lat) {
        double metersPerPixel = 156_543.034 * Math.cos(Math.toRadians(lat)) / (1L << z);
        return Math.max(MIN_SIGMA_PX, Math.min(MAX_SIGMA_PX, SIGMA_M / metersPerPixel));
    }

    static int padPixels(double sigma) {
        return (int) Math.ceil(3 * sigma) + 2;
    }

    static BufferedImage renderDensity(int z, int x, int y, List<HeatmapSegmentView> segments, int maxCount,
                                       double sigma, int pad) {
        BufferedImage image = new BufferedImage(TILE_SIZE, TILE_SIZE, BufferedImage.TYPE_INT_ARGB);
        if (segments.isEmpty()) {
            return image;
        }
        int size = TILE_SIZE + 2 * pad;
        float[] density = new float[size * size];
        for (HeatmapSegmentView s : segments) {
            splat(density, size, pad + lonToPixel(s.lng1(), z, x), pad + latToPixel(s.lat1(), z, y),
                    pad + lonToPixel(s.lng2(), z, x), pad + latToPixel(s.lat2(), z, y), s.count());
        }
        double[] kernel = gaussian(sigma);
        float[] blurred = blur(density, size, kernel);
        double peak = kernel[kernel.length / 2]; // a straight line of n passes blurs to n · peak at its centre
        for (int py = 0; py < TILE_SIZE; py++) {
            for (int px = 0; px < TILE_SIZE; px++) {
                double value = blurred[(py + pad) * size + px + pad] / peak;
                if (value < MIN_VISIBLE) {
                    continue;
                }
                double ratio = colorRatio(value, maxCount);
                int[] c = interpolateColor(ratio);
                int alpha = clamp((int) (255 * Math.min(1, Math.sqrt(value)) * (0.78 + 0.22 * ratio)));
                image.setRGB(px, py, alpha << 24 | c[0] << 16 | c[1] << 8 | c[2]);
            }
        }
        return image;
    }

    /** Adds {@code count} per pixel of length along the segment (bilinear, half-pixel steps, end excluded). */
    private static void splat(float[] density, int size, double x1, double y1, double x2, double y2, int count) {
        double length = Math.hypot(x2 - x1, y2 - y1);
        if (length == 0) {
            return;
        }
        int steps = (int) Math.ceil(length / 0.5);
        float weight = (float) (count * length / steps);
        for (int i = 0; i < steps; i++) {
            double t = (double) i / steps;
            double px = x1 + (x2 - x1) * t;
            double py = y1 + (y2 - y1) * t;
            int ix = (int) Math.floor(px);
            int iy = (int) Math.floor(py);
            if (ix < 0 || iy < 0 || ix >= size - 1 || iy >= size - 1) {
                continue;
            }
            double fx = px - ix;
            double fy = py - iy;
            int at = iy * size + ix;
            density[at] += (float) (weight * (1 - fx) * (1 - fy));
            density[at + 1] += (float) (weight * fx * (1 - fy));
            density[at + size] += (float) (weight * (1 - fx) * fy);
            density[at + size + 1] += (float) (weight * fx * fy);
        }
    }

    private static double[] gaussian(double sigma) {
        int radius = (int) Math.ceil(3 * sigma);
        double[] kernel = new double[2 * radius + 1];
        double sum = 0;
        for (int i = -radius; i <= radius; i++) {
            kernel[i + radius] = Math.exp(-i * i / (2 * sigma * sigma));
            sum += kernel[i + radius];
        }
        for (int i = 0; i < kernel.length; i++) {
            kernel[i] /= sum;
        }
        return kernel;
    }

    /** Separable Gaussian blur. */
    private static float[] blur(float[] source, int size, double[] kernel) {
        int radius = kernel.length / 2;
        float[] horizontal = new float[source.length];
        for (int row = 0; row < size; row++) {
            for (int col = 0; col < size; col++) {
                double sum = 0;
                for (int k = -radius; k <= radius; k++) {
                    int c = col + k;
                    if (c >= 0 && c < size) {
                        sum += source[row * size + c] * kernel[k + radius];
                    }
                }
                horizontal[row * size + col] = (float) sum;
            }
        }
        float[] out = new float[source.length];
        for (int row = 0; row < size; row++) {
            for (int col = 0; col < size; col++) {
                double sum = 0;
                for (int k = -radius; k <= radius; k++) {
                    int r = row + k;
                    if (r >= 0 && r < size) {
                        sum += horizontal[r * size + col] * kernel[k + radius];
                    }
                }
                out[row * size + col] = (float) sum;
            }
        }
        return out;
    }

    private static byte[] encode(BufferedImage image) {
        try (ByteArrayOutputStream baos = new ByteArrayOutputStream()) {
            ImageIO.write(image, "png", baos);
            return baos.toByteArray();
        } catch (IOException e) {
            throw new IllegalStateException("Failed to encode heatmap tile as PNG", e);
        }
    }

    /** {minLat, maxLat, minLon, maxLon} of the tile. */
    static double[] tileBounds(int z, int x, int y) {
        return tileBounds(z, x, y, x + 1, y + 1);
    }

    /** {minLat, maxLat, minLon, maxLon} of the area between fractional tile coordinates. */
    static double[] tileBounds(int z, double x1, double y1, double x2, double y2) {
        double n = Math.pow(2, z);
        double minLon = x1 / n * 360.0 - 180.0;
        double maxLon = x2 / n * 360.0 - 180.0;
        double maxLat = Math.toDegrees(Math.atan(Math.sinh(Math.PI * (1 - 2.0 * y1 / n))));
        double minLat = Math.toDegrees(Math.atan(Math.sinh(Math.PI * (1 - 2.0 * y2 / n))));
        return new double[]{minLat, maxLat, minLon, maxLon};
    }

    static double lonToPixel(double lon, int z, int tileX) {
        double worldX = (lon + 180.0) / 360.0 * (1L << z) * TILE_SIZE;
        return worldX - (long) tileX * TILE_SIZE;
    }

    static double latToPixel(double lat, int z, int tileY) {
        double sinLat = Math.sin(Math.toRadians(lat));
        double worldY = (0.5 - Math.log((1 + sinLat) / (1 - sinLat)) / (4 * Math.PI)) * (1L << z) * TILE_SIZE;
        return worldY - (long) tileY * TILE_SIZE;
    }

    /** 0 for a single pass (and when every road has one), 1 for the most ridden road. */
    static double colorRatio(double density, int maxCount) {
        if (maxCount <= 1 || density <= 1) {
            return 0;
        }
        return Math.min(1, Math.log(density) / Math.log(maxCount));
    }

    static int[] interpolateColor(double ratio) {
        int idx = 1;
        while (idx < COLOR_STOPS.length - 1 && ratio > COLOR_STOPS[idx][0]) idx++;
        double lo = COLOR_STOPS[idx - 1][0], hi = COLOR_STOPS[idx][0];
        double t = hi > lo ? (ratio - lo) / (hi - lo) : 0.0;
        return new int[]{
            clamp((int)(COLOR_STOPS[idx-1][1] + t * (COLOR_STOPS[idx][1] - COLOR_STOPS[idx-1][1]))),
            clamp((int)(COLOR_STOPS[idx-1][2] + t * (COLOR_STOPS[idx][2] - COLOR_STOPS[idx-1][2]))),
            clamp((int)(COLOR_STOPS[idx-1][3] + t * (COLOR_STOPS[idx][3] - COLOR_STOPS[idx-1][3])))
        };
    }

    private static int clamp(int v) { return Math.max(0, Math.min(255, v)); }
}
