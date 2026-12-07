export interface Env {
  DB: D1Database;
  APP_URL: string;
  GITHUB_APP_ID: string;
  GITHUB_APP_SLUG: string;
  GITHUB_CLIENT_ID: string;
  GITHUB_CLIENT_SECRET: string;
  GITHUB_PRIVATE_KEY: string;
  GITHUB_WEBHOOK_SECRET: string;
  GOOGLE_CLIENT_ID: string;
  GOOGLE_CLIENT_SECRET: string;
  TOKEN_ENCRYPTION_KEY: string;
  SESSION_SECRET: string;
}

export interface UserRow {
  id: string;
  github_user_id: number;
  github_login: string;
  github_avatar_url: string | null;
  github_access_token_enc: string | null;
  created_at: string;
  updated_at: string;
}

export interface GoogleConnectionRow {
  user_id: string;
  google_email: string;
  refresh_token_enc: string;
  access_token_enc: string | null;
  access_token_expires_at: number | null;
  created_at: string;
  updated_at: string;
}

export interface BridgeRow {
  id: string;
  user_id: string;
  source_type: string;
  target_type: string;
  github_installation_id: number;
  repo_owner: string;
  repo_name: string;
  branch: string;
  manifest_path: string;
  drive_folder_id: string | null;
  drive_folder_name: string | null;
  last_synced_sha: string | null;
  last_synced_at: string | null;
  last_status: string | null;
  last_error: string | null;
  created_at: string;
  updated_at: string;
}

export interface SyncedDocRow {
  id: string;
  bridge_id: string;
  group_id: string;
  title: string;
  external_doc_id: string;
  content_hash: string | null;
  file_count: number;
  char_count: number;
  last_synced_at: string | null;
}

export interface SyncRunRow {
  id: string;
  bridge_id: string;
  trigger: string;
  commit_sha: string | null;
  status: string;
  groups_total: number;
  groups_synced: number;
  error: string | null;
  started_at: string;
  finished_at: string | null;
}
