CREATE TABLE google_client (
  singleton INTEGER PRIMARY KEY CHECK (singleton=1),
  public_id TEXT NOT NULL
);
