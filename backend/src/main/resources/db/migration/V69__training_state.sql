-- Deterministic training status per day (HR at power + perception + performance), see TrainingStateAssessor.
CREATE TABLE training_state (
    local_date DATE PRIMARY KEY,
    state VARCHAR(30) NOT NULL,
    raw_state VARCHAR(30) NOT NULL,
    cardiac_cost_ewma DOUBLE PRECISION,
    rpe_residual_ewma DOUBLE PRECISION,
    form_ewma DOUBLE PRECISION,
    wellness_ewma DOUBLE PRECISION,
    reasons JSONB NOT NULL DEFAULT '[]',
    assessor_version VARCHAR(40) NOT NULL,
    computed_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
