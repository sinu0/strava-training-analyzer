package pl.strava.analizator.heatmap.adapters.web;

import java.util.List;

import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import lombok.RequiredArgsConstructor;
import pl.strava.analizator.heatmap.application.HeatmapService;
import pl.strava.analizator.heatmap.domain.HeatmapSegmentView;
import pl.strava.analizator.heatmap.adapters.tiles.HeatmapTileRenderer;

/** Heatmap PNG tiles; rendering lives in {@link HeatmapTileRenderer}. Tiles with {@code ?v=} are immutable and cached long. */
@RestController
@RequestMapping("/api/activities/heatmap/tile")
@RequiredArgsConstructor
public class HeatmapTileController {

    private final HeatmapService heatmapService;

    @GetMapping("/{z}/{x}/{y}.png")
    public ResponseEntity<byte[]> getTile(
            @PathVariable int z,
            @PathVariable int x,
            @PathVariable int y,
            @RequestParam(required = false) String v) {

        double[] tile = HeatmapTileRenderer.tileBounds(z, x, y);
        double sigma = HeatmapTileRenderer.sigmaPixels(z, (tile[0] + tile[1]) / 2);
        int pad = HeatmapTileRenderer.padPixels(sigma);
        double padTiles = (double) pad / HeatmapTileRenderer.TILE_SIZE;
        double[] bounds = HeatmapTileRenderer.tileBounds(z, x - padTiles, y - padTiles, x + 1 + padTiles, y + 1 + padTiles);
        List<HeatmapSegmentView> segments = heatmapService.segmentsIn(bounds[0], bounds[2], bounds[1], bounds[3]);
        byte[] png = HeatmapTileRenderer.encode(HeatmapTileRenderer.renderDensity(z, x, y, segments, heatmapService.maxCount(), sigma, pad));

        return ResponseEntity.ok()
                .contentType(MediaType.IMAGE_PNG)
                .header(HttpHeaders.CACHE_CONTROL, v != null ? "public, max-age=86400" : "public, max-age=60")
                .body(png);
    }
}
