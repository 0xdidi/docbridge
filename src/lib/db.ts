import type {
  BridgeRow,
  GoogleConnectionRow,
  SyncedDocRow,
  SyncRunRow,
  UserRow,
} from '../types.ts';

function nowIso(): string {
  return new Date().toISOString();
}

export async function upsertGithubUser(
  db: D1Database,
  input: {
    githubUserId: number;
    githubLogin: string;
    githubAvatarUrl: string | null;
    githubAccessTokenEnc: string;
  },
): Promise<UserRow> {
  const now = nowIso();
  const existing = await db
    .prepare('SELECT * FROM users WHERE github_user_id = ?')
    .bind(input.githubUserId)
    .first<UserRow>();

  if (existing) {
    await db
      .prepare(
        `UPDATE users
         SET github_login = ?, github_avatar_url = ?, github_access_token_enc = ?, updated_at = ?
         WHERE id = ?`,
      )
      .bind(input.githubLogin, input.githubAvatarUrl, input.githubAccessTokenEnc, now, existing.id)
      .run();
    return {
      ...existing,
      github_login: input.githubLogin,
      github_avatar_url: input.githubAvatarUrl,
      github_access_token_enc: input.githubAccessTokenEnc,
      updated_at: now,
    };
  }

  const id = crypto.randomUUID();
  await db
    .prepare(
      `INSERT INTO users (id, github_user_id, github_login, github_avatar_url, github_access_token_enc, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
    )
    .bind(id, input.githubUserId, input.githubLogin, input.githubAvatarUrl, input.githubAccessTokenEnc, now, now)
    .run();

  return {
    id,
    github_user_id: input.githubUserId,
    github_login: input.githubLogin,
    github_avatar_url: input.githubAvatarUrl,
    github_access_token_enc: input.githubAccessTokenEnc,
    created_at: now,
    updated_at: now,
  };
}

export async function getUserById(db: D1Database, userId: string): Promise<UserRow | null> {
  return db.prepare('SELECT * FROM users WHERE id = ?').bind(userId).first<UserRow>();
}

export async function upsertGoogleConnection(
  db: D1Database,
  input: {
    userId: string;
    googleEmail: string;
    refreshTokenEnc: string;
    accessTokenEnc: string | null;
    accessTokenExpiresAt: number | null;
  },
): Promise<void> {
  const now = nowIso();
  await db
    .prepare(
      `INSERT INTO google_connections (user_id, google_email, refresh_token_enc, access_token_enc, access_token_expires_at, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(user_id) DO UPDATE SET
         google_email = excluded.google_email,
         refresh_token_enc = excluded.refresh_token_enc,
         access_token_enc = excluded.access_token_enc,
         access_token_expires_at = excluded.access_token_expires_at,
         updated_at = excluded.updated_at`,
    )
    .bind(
      input.userId,
      input.googleEmail,
      input.refreshTokenEnc,
      input.accessTokenEnc,
      input.accessTokenExpiresAt,
      now,
      now,
    )
    .run();
}

export async function getGoogleConnection(
  db: D1Database,
  userId: string,
): Promise<GoogleConnectionRow | null> {
  return db
    .prepare('SELECT * FROM google_connections WHERE user_id = ?')
    .bind(userId)
    .first<GoogleConnectionRow>();
}

export async function updateGoogleAccessToken(
  db: D1Database,
  userId: string,
  accessTokenEnc: string,
  expiresAt: number,
): Promise<void> {
  await db
    .prepare(
      'UPDATE google_connections SET access_token_enc = ?, access_token_expires_at = ?, updated_at = ? WHERE user_id = ?',
    )
    .bind(accessTokenEnc, expiresAt, nowIso(), userId)
    .run();
}

export async function deleteGoogleConnection(db: D1Database, userId: string): Promise<void> {
  await db.prepare('DELETE FROM google_connections WHERE user_id = ?').bind(userId).run();
}

export async function createBridge(
  db: D1Database,
  input: {
    userId: string;
    githubInstallationId: number;
    repoOwner: string;
    repoName: string;
    branch: string;
    manifestPath: string;
    driveFolderName: string | null;
  },
): Promise<BridgeRow> {
  const now = nowIso();
  const id = crypto.randomUUID();
  await db
    .prepare(
      `INSERT INTO bridges (
         id, user_id, github_installation_id, repo_owner, repo_name, branch,
         manifest_path, drive_folder_name, created_at, updated_at
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    )
    .bind(
      id,
      input.userId,
      input.githubInstallationId,
      input.repoOwner,
      input.repoName,
      input.branch,
      input.manifestPath,
      input.driveFolderName,
      now,
      now,
    )
    .run();

  const row = await getBridgeById(db, id);
  if (!row) throw new Error('Failed to read created bridge');
  return row;
}

export async function getBridgeById(db: D1Database, bridgeId: string): Promise<BridgeRow | null> {
  return db.prepare('SELECT * FROM bridges WHERE id = ?').bind(bridgeId).first<BridgeRow>();
}

export async function listBridgesForUser(db: D1Database, userId: string): Promise<BridgeRow[]> {
  const res = await db
    .prepare('SELECT * FROM bridges WHERE user_id = ? ORDER BY created_at DESC')
    .bind(userId)
    .all<BridgeRow>();
  return res.results;
}

export async function listBridgesForPush(
  db: D1Database,
  owner: string,
  repo: string,
  branch: string,
): Promise<BridgeRow[]> {
  const res = await db
    .prepare(
      'SELECT * FROM bridges WHERE lower(repo_owner) = lower(?) AND lower(repo_name) = lower(?) AND branch = ?',
    )
    .bind(owner, repo, branch)
    .all<BridgeRow>();
  return res.results;
}

export async function setBridgeDriveFolder(
  db: D1Database,
  bridgeId: string,
  folderId: string,
  folderName: string,
): Promise<void> {
  await db
    .prepare('UPDATE bridges SET drive_folder_id = ?, drive_folder_name = ?, updated_at = ? WHERE id = ?')
    .bind(folderId, folderName, nowIso(), bridgeId)
    .run();
}

export async function updateBridgeSyncState(
  db: D1Database,
  bridgeId: string,
  state: {
    lastSyncedSha?: string | null;
    lastSyncedAt?: string;
    lastStatus: string;
    lastError?: string | null;
  },
): Promise<void> {
  await db
    .prepare(
      `UPDATE bridges
       SET last_synced_sha = COALESCE(?, last_synced_sha),
           last_synced_at = COALESCE(?, last_synced_at),
           last_status = ?,
           last_error = ?,
           updated_at = ?
       WHERE id = ?`,
    )
    .bind(
      state.lastSyncedSha ?? null,
      state.lastSyncedAt ?? null,
      state.lastStatus,
      state.lastError ?? null,
      nowIso(),
      bridgeId,
    )
    .run();
}

export async function deleteBridge(db: D1Database, bridgeId: string, userId: string): Promise<boolean> {
  const res = await db
    .prepare('DELETE FROM bridges WHERE id = ? AND user_id = ?')
    .bind(bridgeId, userId)
    .run();
  return (res.meta?.changes ?? 0) > 0;
}

export async function listSyncedDocs(db: D1Database, bridgeId: string): Promise<SyncedDocRow[]> {
  const res = await db
    .prepare('SELECT * FROM synced_docs WHERE bridge_id = ? ORDER BY group_id ASC')
    .bind(bridgeId)
    .all<SyncedDocRow>();
  return res.results;
}

export async function upsertSyncedDoc(
  db: D1Database,
  input: {
    bridgeId: string;
    groupId: string;
    title: string;
    externalDocId: string;
    contentHash: string;
    fileCount: number;
    charCount: number;
  },
): Promise<void> {
  const now = nowIso();
  await db
    .prepare(
      `INSERT INTO synced_docs (id, bridge_id, group_id, title, external_doc_id, content_hash, file_count, char_count, last_synced_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(bridge_id, group_id) DO UPDATE SET
         title = excluded.title,
         external_doc_id = excluded.external_doc_id,
         content_hash = excluded.content_hash,
         file_count = excluded.file_count,
         char_count = excluded.char_count,
         last_synced_at = excluded.last_synced_at`,
    )
    .bind(
      crypto.randomUUID(),
      input.bridgeId,
      input.groupId,
      input.title,
      input.externalDocId,
      input.contentHash,
      input.fileCount,
      input.charCount,
      now,
    )
    .run();
}

export async function createSyncRun(
  db: D1Database,
  input: {
    bridgeId: string;
    trigger: string;
    commitSha: string | null;
    groupsTotal: number;
  },
): Promise<string> {
  const id = crypto.randomUUID();
  await db
    .prepare(
      `INSERT INTO sync_runs (id, bridge_id, trigger, commit_sha, status, groups_total, groups_synced, started_at)
       VALUES (?, ?, ?, ?, 'running', ?, 0, ?)`,
    )
    .bind(id, input.bridgeId, input.trigger, input.commitSha, input.groupsTotal, nowIso())
    .run();
  return id;
}

export async function finishSyncRun(
  db: D1Database,
  runId: string,
  input: { status: string; groupsSynced: number; error?: string | null },
): Promise<void> {
  await db
    .prepare(
      'UPDATE sync_runs SET status = ?, groups_synced = ?, error = ?, finished_at = ? WHERE id = ?',
    )
    .bind(input.status, input.groupsSynced, input.error ?? null, nowIso(), runId)
    .run();
}

export async function listSyncRuns(
  db: D1Database,
  bridgeId: string,
  limit = 10,
): Promise<SyncRunRow[]> {
  const res = await db
    .prepare('SELECT * FROM sync_runs WHERE bridge_id = ? ORDER BY started_at DESC LIMIT ?')
    .bind(bridgeId, limit)
    .all<SyncRunRow>();
  return res.results;
}
