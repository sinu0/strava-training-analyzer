package pl.strava.analizator.routes.application.dto;

import java.math.BigDecimal;
import java.util.List;

import pl.strava.analizator.routes.domain.RoutePreview;

public record RoutePreviewDto(
        List<double[]> polyline,
        BigDecimal distanceM,
        BigDecimal elevationGainM,
        Integer estimatedTimeSec,
        /** Estimate from duration and climbing only (assumed intensity, not FTP-based). */
        Integer estimatedTss,
        String provider,
        String profile,
        BigDecimal pavedDistanceM,
        BigDecimal unpavedDistanceM,
        BigDecimal cyclewayDistanceM,
        BigDecimal quietDistanceM,
        BigDecimal cycleRouteDistanceM,
        BigDecimal familiarDistanceM,
        List<String> notices
) {
    public static RoutePreviewDto from(RoutePreview preview) {
        return new RoutePreviewDto(
                preview.getPolyline(),
                preview.getDistanceM(),
                preview.getElevationGainM(),
                preview.getEstimatedTimeSec(),
                preview.getEstimatedTss(),
                preview.getProvider(),
                preview.getProfile(),
                preview.getPavedDistanceM(),
                preview.getUnpavedDistanceM(),
                preview.getCyclewayDistanceM(),
                preview.getQuietDistanceM(),
                preview.getCycleRouteDistanceM(),
                preview.getFamiliarDistanceM(),
                preview.getNotices());
    }
}
