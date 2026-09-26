package pl.strava.analizator.domain.state;

/** Spearman rank correlation of a block feature with the fitness change, with a bootstrap 95% interval. */
public record BlockAssociation(String feature, Double rho, Double ciLow, Double ciHigh, int blocks) {
}
