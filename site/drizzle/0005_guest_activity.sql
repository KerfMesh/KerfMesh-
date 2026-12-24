CREATE TABLE guest_activity (
 day_ist TEXT PRIMARY KEY NOT NULL,
 browsers INTEGER NOT NULL DEFAULT 0 CHECK(browsers >= 0),
 hits INTEGER NOT NULL DEFAULT 0 CHECK(hits >= 0),
 blocked INTEGER NOT NULL DEFAULT 0 CHECK(blocked >= 0)
);
