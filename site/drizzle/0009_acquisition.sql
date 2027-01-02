-- Empty app is a landing. A named app is the first successful open.
CREATE TABLE acquisition (
  day_ist TEXT NOT NULL,
  source TEXT NOT NULL,
  landing TEXT NOT NULL,
  app TEXT NOT NULL,
  hits INTEGER NOT NULL CHECK (hits > 0),
  PRIMARY KEY(day_ist, source, landing, app)
);
