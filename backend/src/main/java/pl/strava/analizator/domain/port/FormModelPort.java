package pl.strava.analizator.domain.port;

import java.util.List;

import pl.strava.analizator.domain.form.FormEffortSample;
import pl.strava.analizator.domain.form.FormModelResult;

/** Trains and scores the day-form model walk-forward (each month predicted by a model fit on earlier data only). */
public interface FormModelPort {

    boolean isEnabled();

    FormModelResult walkForward(List<FormEffortSample> samples);
}
