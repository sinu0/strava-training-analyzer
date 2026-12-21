-- Training programs can no longer be generated or read (removed 2026-12-21) and no plan ever pointed at one.
ALTER TABLE training_plans DROP COLUMN program_id;
DROP TABLE training_plan_programs;
