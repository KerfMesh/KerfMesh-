CREATE TABLE daily_visits (
  day_ist TEXT PRIMARY KEY NOT NULL,
  hits INTEGER NOT NULL DEFAULT 0 CHECK (hits >= 0)
);
