package pl.strava.analizator.form.domain.port;

import java.util.List;

import pl.strava.analizator.form.domain.FormEffortSample;
import pl.strava.analizator.form.domain.FormModelResult;

/** Trains and scores the day-form model walk-forward (each month predicted by a model fit on earlier data only). */
public interface FormModelPort {

    boolean isEnabled();

    FormModelResult walkForward(List<FormEffortSample> samples);
}
