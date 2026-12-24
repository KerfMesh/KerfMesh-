CREATE TABLE application_opens (
  day_ist TEXT NOT NULL,
  app TEXT NOT NULL,
  opens INTEGER NOT NULL CHECK (opens > 0),
  PRIMARY KEY(day_ist, app)
);
