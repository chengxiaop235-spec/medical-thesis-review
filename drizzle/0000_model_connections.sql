CREATE TABLE model_connections (
  owner_id TEXT NOT NULL,
  profile_id TEXT NOT NULL,
  provider TEXT NOT NULL,
  endpoint TEXT NOT NULL,
  model TEXT NOT NULL,
  sealed_key TEXT NOT NULL,
  updated_ms INTEGER NOT NULL,
  PRIMARY KEY (owner_id, profile_id)
);
