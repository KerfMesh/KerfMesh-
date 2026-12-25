CREATE TABLE agent_usage (
  day_utc TEXT NOT NULL,
  actor TEXT NOT NULL,
  calls INTEGER NOT NULL CHECK (calls BETWEEN 1 AND 10),
  PRIMARY KEY(day_utc,actor)
);
