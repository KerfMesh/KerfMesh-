-- Membership stays optional. Profiles also cover sign-ins without a signup.
CREATE TABLE user_profiles (
  person INTEGER PRIMARY KEY AUTOINCREMENT,
  site_user_id TEXT NOT NULL UNIQUE,
  display_name TEXT,
  email TEXT,
  last_login TEXT,
  login_count INTEGER NOT NULL DEFAULT 0,
  last_seen TEXT,
  last_app TEXT,
  app_seen TEXT,
  plan TEXT NOT NULL DEFAULT 'Free' CHECK (plan IN ('Free','Paid')),
  blocked INTEGER NOT NULL DEFAULT 0 CHECK (blocked IN (0,1))
);
CREATE INDEX profiles_recent ON user_profiles(last_seen DESC,person DESC);
CREATE TABLE user_app_usage (
  site_user_id TEXT NOT NULL,
  app TEXT NOT NULL,
  opens INTEGER NOT NULL DEFAULT 0,
  last_open TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY(site_user_id,app)
);
CREATE TABLE user_logins (
  event INTEGER PRIMARY KEY AUTOINCREMENT,
  site_user_id TEXT NOT NULL,
  signed_in TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX logins_by_user ON user_logins(site_user_id,event DESC);
