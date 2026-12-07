import { createGithubConnector, createInstallationToken } from '../connectors/github.ts';
import { createGoogleDocsConnector, refreshGoogleAccessToken } from '../connectors/google-docs.ts';
import type { SourceConnector, TargetConnector } from '../connectors/types.ts';
import { decryptSecret, encryptSecret, sha256Hex } from '../lib/crypto.ts';
import {
  createSyncRun,
  finishSyncRun,
  getBridgeById,
  getGoogleConnection,
  listSyncedDocs,
  setBridgeDriveFolder,
  updateBridgeSyncState,
  updateGoogleAccessToken,
  upsertSyncedDoc,
} from '../lib/db.ts';
import {
  BUNDLE_FORMAT_VERSION,
  bundleGroupMarkdown,
  createDefaultManifest,
  findAffectedGroups,
  parseManifest,
  resolveGroups,
  type ResolvedGroup,
} from '../lib/manifest.ts';
import type { BridgeRow, Env, SyncedDocRow } from '../types.ts';

const DEFAULT_MAX_GROUPS_PER_RUN = 3;

export interface SyncOptions {
  trigger: 'manual' | 'webhook';
  commitSha?: string | null;
  groupIds?: string[];
  changedPaths?: string[];
  maxGroupsPerRun?: number;
}

export interface SyncResult {
  runId: string;
  status: 'success' | 'partial';
  driveFolderId: string;
  syncedGroups: string[];
  skippedGroups: string[];
  remainingGroupIds: string[];
  docs: SyncedDocRow[];
}

export interface SyncDeps {
  createSource?: (env: Env, bridge: BridgeRow) => Promise<SourceConnector>;
  createTarget?: (env: Env, userId: string) => Promise<TargetConnector>;
}

async function defaultCreateSource(env: Env, bridge: BridgeRow): Promise<SourceConnector> {
  const token = await createInstallationToken(env, bridge.github_installation_id);
  return createGithubConnector(token, bridge.repo_owner, bridge.repo_name);
}

async function getValidGoogleAccessToken(env: Env, userId: string): Promise<string> {
  const conn = await getGoogleConnection(env.DB, userId);
  if (!conn) {
    throw new Error('Google Drive is not connected for this account');
  }

  const nowSec = Math.floor(Date.now() / 1000);
  if (
    conn.access_token_enc &&
    conn.access_token_expires_at &&
    conn.access_token_expires_at > nowSec + 120
  ) {
    return decryptSecret(conn.access_token_enc, env.TOKEN_ENCRYPTION_KEY);
  }

  const refreshToken = await decryptSecret(conn.refresh_token_enc, env.TOKEN_ENCRYPTION_KEY);
  const refreshed = await refreshGoogleAccessToken(env, refreshToken);
  const expiresAt = nowSec + (refreshed.expires_in || 3600);
  const enc = await encryptSecret(refreshed.access_token, env.TOKEN_ENCRYPTION_KEY);
  await updateGoogleAccessToken(env.DB, userId, enc, expiresAt);
  return refreshed.access_token;
}

async function defaultCreateTarget(env: Env, userId: string): Promise<TargetConnector> {
  const accessToken = await getValidGoogleAccessToken(env, userId);
  return createGoogleDocsConnector(accessToken);
}

function selectTargetGroups(
  allGroups: ResolvedGroup[],
  manifestRaw: ReturnType<typeof parseManifest>,
  repoPaths: string[],
  bridge: BridgeRow,
  options: SyncOptions,
): ResolvedGroup[] {
  if (options.groupIds && options.groupIds.length > 0) {
    const wanted = new Set(options.groupIds);
    return allGroups.filter((g) => wanted.has(g.id));
  }
  if (options.changedPaths && options.changedPaths.length > 0) {
    return findAffectedGroups(manifestRaw, repoPaths, options.changedPaths, bridge.manifest_path);
  }
  return allGroups;
}

export async function syncBridge(
  env: Env,
  bridgeId: string,
  options: SyncOptions,
  deps: SyncDeps = {},
): Promise<SyncResult> {
  const bridge = await getBridgeById(env.DB, bridgeId);
  if (!bridge) {
    throw new Error('Bridge not found');
  }

  const createSource = deps.createSource ?? defaultCreateSource;
  const createTarget = deps.createTarget ?? defaultCreateTarget;

  const source = await createSource(env, bridge);
  const target = await createTarget(env, bridge.user_id);

  const manifestText = await source.readFile(bridge.manifest_path, bridge.branch);
  const manifest = manifestText
    ? parseManifest(manifestText)
    : createDefaultManifest(`${bridge.repo_owner}/${bridge.repo_name} Docs`);
  const repoPaths = await source.listPaths(bridge.branch);
  const allGroups = resolveGroups(manifest, repoPaths);
  if (allGroups.length === 0) {
    throw new Error(`No Markdown files matched in ${bridge.repo_owner}/${bridge.repo_name}@${bridge.branch}`);
  }
  const targetGroups = selectTargetGroups(allGroups, manifest, repoPaths, bridge, options);

  const maxGroups = options.maxGroupsPerRun ?? DEFAULT_MAX_GROUPS_PER_RUN;
  const batch = targetGroups.slice(0, maxGroups);
  const remainingGroupIds = targetGroups.slice(maxGroups).map((g) => g.id);

  const runId = await createSyncRun(env.DB, {
    bridgeId: bridge.id,
    trigger: options.trigger,
    commitSha: options.commitSha ?? null,
    groupsTotal: targetGroups.length,
  });

  const syncedGroups: string[] = [];
  const skippedGroups: string[] = [];

  try {
    const folderName =
      bridge.drive_folder_name || manifest.folderName || `${bridge.repo_owner}/${bridge.repo_name}`;
    const driveFolderId = await target.ensureContainer(folderName, bridge.drive_folder_id);
    if (!bridge.drive_folder_id) {
      await setBridgeDriveFolder(env.DB, bridge.id, driveFolderId, folderName);
    }

    const existingDocs = await listSyncedDocs(env.DB, bridge.id);
    const byGroup = new Map(existingDocs.map((d) => [d.group_id, d]));

    const syncedAt = new Date().toISOString();

    for (const group of batch) {
      const files = await source.readFilesBatch(group.files, bridge.branch);
      const bodyHash = await sha256Hex(
        JSON.stringify(files.map((f) => [f.path, f.content, f.lastUpdatedAt ?? null])) +
          `|${group.title}|${group.mode ?? 'combined'}|v${BUNDLE_FORMAT_VERSION}`,
      );
      const existing = byGroup.get(group.id);

      if (existing && existing.content_hash === bodyHash) {
        skippedGroups.push(group.id);
        continue;
      }

      const markdown = bundleGroupMarkdown(group, files, {
        repo: `${bridge.repo_owner}/${bridge.repo_name}`,
        branch: bridge.branch,
        commitSha: options.commitSha,
        syncedAt,
      });

      let externalDocId = existing?.external_doc_id;
      if (!externalDocId) {
        const created = await target.createDocument(group.title, driveFolderId);
        externalDocId = created.externalId;
      }

      await target.updateDocumentInPlace(externalDocId, markdown);

      await upsertSyncedDoc(env.DB, {
        bridgeId: bridge.id,
        groupId: group.id,
        title: group.title,
        externalDocId,
        contentHash: bodyHash,
        fileCount: files.length,
        charCount: markdown.length,
      });

      syncedGroups.push(group.id);
    }

    const status = remainingGroupIds.length > 0 ? 'partial' : 'success';
    await finishSyncRun(env.DB, runId, {
      status,
      groupsSynced: syncedGroups.length + skippedGroups.length,
    });
    await updateBridgeSyncState(env.DB, bridge.id, {
      lastSyncedSha: options.commitSha ?? bridge.last_synced_sha,
      lastSyncedAt: syncedAt,
      lastStatus: status,
      lastError: null,
    });

    const docs = await listSyncedDocs(env.DB, bridge.id);
    return {
      runId,
      status,
      driveFolderId,
      syncedGroups,
      skippedGroups,
      remainingGroupIds,
      docs,
    };
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Sync failed';
    await finishSyncRun(env.DB, runId, {
      status: 'error',
      groupsSynced: syncedGroups.length + skippedGroups.length,
      error: message,
    });
    await updateBridgeSyncState(env.DB, bridge.id, {
      lastStatus: 'error',
      lastError: message,
    });
    throw err;
  }
}
