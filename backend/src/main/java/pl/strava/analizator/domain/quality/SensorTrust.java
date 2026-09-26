package pl.strava.analizator.domain.quality;

/** How far a sensor's data can be used; the weight scales its influence on models. */
public enum SensorTrust {
    TRUSTED(1.0),
    SUSPECT(0.5),
    UNTRUSTED(0.0);

    private final double weight;

    SensorTrust(double weight) {
        this.weight = weight;
    }

    public double weight() {
        return weight;
    }

    SensorTrust worst(SensorTrust other) {
        return other != null && other.ordinal() > ordinal() ? other : this;
    }
}
