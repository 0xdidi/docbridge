CREATE TABLE users (
  id TEXT PRIMARY KEY,
  github_user_id INTEGER UNIQUE NOT NULL,
  github_login TEXT NOT NULL,
  github_avatar_url TEXT,
  github_access_token_enc TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE google_connections (
  user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  google_email TEXT NOT NULL,
  refresh_token_enc TEXT NOT NULL,
  access_token_enc TEXT,
  access_token_expires_at INTEGER,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE bridges (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  source_type TEXT NOT NULL DEFAULT 'github',
  target_type TEXT NOT NULL DEFAULT 'google_docs',
  github_installation_id INTEGER NOT NULL,
  repo_owner TEXT NOT NULL,
  repo_name TEXT NOT NULL,
  branch TEXT NOT NULL DEFAULT 'main',
  manifest_path TEXT NOT NULL DEFAULT '.docbridge.json',
  drive_folder_id TEXT,
  drive_folder_name TEXT,
  last_synced_sha TEXT,
  last_synced_at TEXT,
  last_status TEXT,
  last_error TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  UNIQUE(repo_owner, repo_name, branch, user_id)
);

CREATE TABLE synced_docs (
  id TEXT PRIMARY KEY,
  bridge_id TEXT NOT NULL REFERENCES bridges(id) ON DELETE CASCADE,
  group_id TEXT NOT NULL,
  title TEXT NOT NULL,
  external_doc_id TEXT NOT NULL,
  content_hash TEXT,
  file_count INTEGER NOT NULL DEFAULT 0,
  char_count INTEGER NOT NULL DEFAULT 0,
  last_synced_at TEXT,
  UNIQUE(bridge_id, group_id)
);

CREATE TABLE sync_runs (
  id TEXT PRIMARY KEY,
  bridge_id TEXT NOT NULL REFERENCES bridges(id) ON DELETE CASCADE,
  trigger TEXT NOT NULL,
  commit_sha TEXT,
  status TEXT NOT NULL,
  groups_total INTEGER NOT NULL DEFAULT 0,
  groups_synced INTEGER NOT NULL DEFAULT 0,
  error TEXT,
  started_at TEXT NOT NULL,
  finished_at TEXT
);

CREATE INDEX idx_bridges_repo ON bridges(repo_owner, repo_name, branch);
CREATE INDEX idx_bridges_user ON bridges(user_id);
CREATE INDEX idx_sync_runs_bridge ON sync_runs(bridge_id, started_at DESC);
