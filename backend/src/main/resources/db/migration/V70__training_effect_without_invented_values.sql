-- Audit #14: without FTP/power or an HR anchor these are unknown, not 200 W / TSS 30 / IF 0.70 guesses.
ALTER TABLE activity_training_effects ALTER COLUMN training_score DROP NOT NULL;
ALTER TABLE activity_training_effects ALTER COLUMN recovery_time_hours DROP NOT NULL;
ALTER TABLE activity_training_effects ALTER COLUMN primary_benefit DROP NOT NULL;
