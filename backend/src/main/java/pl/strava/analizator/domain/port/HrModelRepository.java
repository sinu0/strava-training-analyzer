package pl.strava.analizator.domain.port;

import java.time.LocalDate;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import pl.strava.analizator.domain.hrmodel.HrModelDay;
import pl.strava.analizator.domain.hrmodel.RideCardiacCost;

public interface HrModelRepository {

    void replaceAll(String modelVersion, Double hrMax, List<HrModelDay> days, List<RideCardiacCost> rides);

    List<HrModelDay> findDays(LocalDate from, LocalDate to);

    Optional<RideCardiacCost> findRide(UUID activityId);

    Optional<String> findModelVersion();

    Optional<Double> findHrMax();
}
