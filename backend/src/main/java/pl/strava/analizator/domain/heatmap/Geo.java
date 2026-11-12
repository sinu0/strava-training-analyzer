package pl.strava.analizator.domain.heatmap;

/** Spherical helpers shared by the heatmap classes. */
public final class Geo {

    private static final double EARTH_RADIUS_M = 6_371_008.8;

    private Geo() {
    }

    public static double distanceMeters(double lat1, double lng1, double lat2, double lng2) {
        double dLat = Math.toRadians(lat2 - lat1);
        double dLng = Math.toRadians(lng2 - lng1);
        double a = Math.sin(dLat / 2) * Math.sin(dLat / 2)
                + Math.cos(Math.toRadians(lat1)) * Math.cos(Math.toRadians(lat2)) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
        return 2 * EARTH_RADIUS_M * Math.asin(Math.min(1, Math.sqrt(a)));
    }

    public static double distanceMeters(GeoPoint a, GeoPoint b) {
        return distanceMeters(a.lat(), a.lng(), b.lat(), b.lng());
    }

    /** Initial bearing a → b in degrees [0, 360); local flat approximation, fine for one road edge. */
    static double bearingDegrees(double lat1, double lng1, double lat2, double lng2) {
        double east = (lng2 - lng1) * Math.cos(Math.toRadians((lat1 + lat2) / 2));
        double degrees = Math.toDegrees(Math.atan2(east, lat2 - lat1));
        return degrees < 0 ? degrees + 360 : degrees;
    }
}
