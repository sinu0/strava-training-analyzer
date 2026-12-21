ALTER TABLE athlete_profile
    ADD COLUMN height_cm SMALLINT CHECK (height_cm BETWEEN 100 AND 250),
    ADD COLUMN sex VARCHAR(10) CHECK (sex IN ('MALE', 'FEMALE'));
