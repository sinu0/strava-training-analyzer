package pl.strava.analizator.domain.hrmodel;

import java.util.List;

public record HrModelResult(String modelVersion, Double hrMax, List<HrModelDay> days, List<RideCardiacCost> rides) {
}
