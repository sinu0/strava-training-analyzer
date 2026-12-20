package pl.strava.analizator.domain.geo;

/** Spherical helpers: the one great-circle distance for the whole app. */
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

    /** Metres per degree of latitude. */
    public static final double METERS_PER_DEGREE = EARTH_RADIUS_M * Math.PI / 180;

    /** Distance from a point to segment 1–2; local equirectangular projection around the point (short distances). */
    public static double pointToSegmentMeters(double lat, double lng, double lat1, double lng1, double lat2, double lng2) {
        double cosLat = Math.cos(Math.toRadians(lat));
        double x1 = (lng1 - lng) * cosLat;
        double y1 = lat1 - lat;
        double dx = (lng2 - lng1) * cosLat;
        double dy = lat2 - lat1;
        double lengthSq = dx * dx + dy * dy;
        double t = lengthSq == 0 ? 0 : Math.max(0, Math.min(1, -(x1 * dx + y1 * dy) / lengthSq));
        return Math.hypot(x1 + t * dx, y1 + t * dy) * METERS_PER_DEGREE;
    }

    /** Initial bearing a → b in degrees [0, 360); local flat approximation, fine for one road edge. */
    public static double bearingDegrees(double lat1, double lng1, double lat2, double lng2) {
        double east = (lng2 - lng1) * Math.cos(Math.toRadians((lat1 + lat2) / 2));
        double degrees = Math.toDegrees(Math.atan2(east, lat2 - lat1));
        return degrees < 0 ? degrees + 360 : degrees;
    }
}
