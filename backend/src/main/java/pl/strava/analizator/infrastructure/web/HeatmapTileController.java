package pl.strava.analizator.infrastructure.web;

import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import pl.strava.analizator.application.heatmap.HeatmapService;
import pl.strava.analizator.domain.heatmap.HeatmapSegmentView;

import java.awt.*;
import java.awt.geom.Line2D;
import java.awt.image.BufferedImage;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.util.Comparator;
import java.util.List;
import javax.imageio.ImageIO;

/**
 * Heatmap PNG tiles. Colour = log(count) / log(global max), the same scale on every tile, so a road keeps its
 * colour across tile edges; count 1 is the lowest (visible) colour. Tiles with {@code ?v=} are immutable for that
 * heatmap version and cached long.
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

    @GetMapping("/{z}/{x}/{y}.png")
    public ResponseEntity<byte[]> getTile(
            @PathVariable int z,
            @PathVariable int x,
            @PathVariable int y,
            @RequestParam(required = false) String v) {

        float width = lineWidthForZoom(z);
        // pad by the line width so a line just outside the tile still paints its edge
        double pad = (Math.ceil(width / 2) + 1) / TILE_SIZE;
        double[] bounds = tileBounds(z, x - pad, y - pad, x + 1 + pad, y + 1 + pad);
        List<HeatmapSegmentView> segments = heatmapService.segmentsIn(bounds[0], bounds[2], bounds[1], bounds[3]);
        byte[] png = renderTile(z, x, y, segments, heatmapService.maxCount(), width);

        return ResponseEntity.ok()
                .contentType(MediaType.IMAGE_PNG)
                .header(HttpHeaders.CACHE_CONTROL, v != null ? "public, max-age=86400" : "public, max-age=60")
                .body(png);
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
    static double colorRatio(int count, int maxCount) {
        if (maxCount <= 1 || count <= 1) {
            return 0;
        }
        return Math.min(1, Math.log(count) / Math.log(maxCount));
    }

    private byte[] renderTile(int z, int x, int y, List<HeatmapSegmentView> segments, int maxCount, float width) {
        BufferedImage image = new BufferedImage(TILE_SIZE, TILE_SIZE, BufferedImage.TYPE_INT_ARGB);
        if (!segments.isEmpty()) {
            Graphics2D g = image.createGraphics();
            g.setRenderingHint(RenderingHints.KEY_ANTIALIASING, RenderingHints.VALUE_ANTIALIAS_ON);
            g.setRenderingHint(RenderingHints.KEY_STROKE_CONTROL, RenderingHints.VALUE_STROKE_PURE);
            g.setStroke(new BasicStroke(width, BasicStroke.CAP_ROUND, BasicStroke.JOIN_ROUND));
            // low counts first so busy roads are drawn on top
            List<HeatmapSegmentView> sorted = segments.stream()
                    .sorted(Comparator.comparingInt(HeatmapSegmentView::count))
                    .toList();
            for (HeatmapSegmentView s : sorted) {
                double ratio = colorRatio(s.count(), maxCount);
                int[] c = interpolateColor(ratio);
                g.setColor(new Color(c[0], c[1], c[2], clamp((int) (190 + ratio * 65))));
                g.draw(new Line2D.Double(
                        lonToPixel(s.lng1(), z, x), latToPixel(s.lat1(), z, y),
                        lonToPixel(s.lng2(), z, x), latToPixel(s.lat2(), z, y)));
            }
            g.dispose();
        }
        try (ByteArrayOutputStream baos = new ByteArrayOutputStream()) {
            ImageIO.write(image, "png", baos);
            return baos.toByteArray();
        } catch (IOException e) {
            throw new IllegalStateException("Failed to encode heatmap tile as PNG", e);
        }
    }

    private static float lineWidthForZoom(int z) {
        if (z >= 16) return 3.0f;
        if (z >= 14) return 2.5f;
        if (z >= 12) return 2.0f;
        return 1.5f;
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
