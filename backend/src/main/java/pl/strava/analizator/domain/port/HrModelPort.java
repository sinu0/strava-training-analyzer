package pl.strava.analizator.domain.port;

import java.util.List;

import pl.strava.analizator.domain.hrmodel.HrModelResult;
import pl.strava.analizator.domain.hrmodel.HrSeries;

/** Fits the rolling heart-rate model (ML sidecar). */
public interface HrModelPort {

    HrModelResult rolling(List<HrSeries> rides, Integer hrMax);
}
