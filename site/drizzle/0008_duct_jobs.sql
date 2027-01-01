CREATE TABLE duct_jobs (
 owner_key TEXT NOT NULL,
 job_id TEXT NOT NULL,
 version INTEGER NOT NULL,
 modified INTEGER NOT NULL,
 payload TEXT NOT NULL,
 PRIMARY KEY(owner_key, job_id)
);
CREATE INDEX duct_recent ON duct_jobs(owner_key, modified DESC);
