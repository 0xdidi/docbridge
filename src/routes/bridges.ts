import {
  createInstallationToken,
  fetchFile,
  listInstallationRepos,
  listUserInstallations,
} from '../connectors/github.ts';
import { decryptSecret } from '../lib/crypto.ts';
import {
  createBridge,
  deleteBridge,
  getBridgeById,
  getGoogleConnection,
  getUserById,
  listBridgesForUser,
  listSyncedDocs,
  listSyncRuns,
} from '../lib/db.ts';
import { parseManifest } from '../lib/manifest.ts';
import { readSessionUserId } from '../lib/session.ts';
import { syncBridge } from '../sync/engine.ts';
import type { Env } from '../types.ts';

function json(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

async function requireUser(request: Request, env: Env) {
  const userId = await readSessionUserId(request, env.SESSION_SECRET);
  if (!userId) return null;
  return getUserById(env.DB, userId);
}

export async function handleGetMe(request: Request, env: Env): Promise<Response> {
  const user = await requireUser(request, env);
  if (!user) return json({ error: 'Unauthorized' }, 401);

  const google = await getGoogleConnection(env.DB, user.id);
  return json({
    user: {
      id: user.id,
      login: user.github_login,
      avatarUrl: user.github_avatar_url,
    },
    google: google ? { connected: true, email: google.google_email } : { connected: false },
    installUrl: `https://github.com/apps/${env.GITHUB_APP_SLUG}/installations/new`,
  });
}

export async function handleListRepos(request: Request, env: Env): Promise<Response> {
  const user = await requireUser(request, env);
  if (!user) return json({ error: 'Unauthorized' }, 401);
  if (!user.github_access_token_enc) {
    return json({ error: 'Reconnect GitHub to list repositories' }, 400);
  }

  const userToken = await decryptSecret(user.github_access_token_enc, env.TOKEN_ENCRYPTION_KEY);
  const installations = await listUserInstallations(userToken);

  const items = await Promise.all(
    installations.map(async (inst) => {
      const repos = await listInstallationRepos(userToken, inst.id);
      return {
        installationId: inst.id,
        account: inst.account.login,
        repos: repos.map((r) => ({
          id: r.id,
          owner: r.owner.login,
          name: r.name,
          fullName: r.full_name,
          defaultBranch: r.default_branch,
          private: r.private,
        })),
      };
    }),
  );

  return json({ installations: items });
}

export async function handleListBridges(request: Request, env: Env): Promise<Response> {
  const user = await requireUser(request, env);
  if (!user) return json({ error: 'Unauthorized' }, 401);

  const bridges = await listBridgesForUser(env.DB, user.id);
  const enriched = await Promise.all(
    bridges.map(async (b) => {
      const [docs, runs] = await Promise.all([
        listSyncedDocs(env.DB, b.id),
        listSyncRuns(env.DB, b.id, 5),
      ]);
      return { ...b, docs, runs };
    }),
  );

  return json({ bridges: enriched });
}

export async function handleCreateBridge(request: Request, env: Env): Promise<Response> {
  const user = await requireUser(request, env);
  if (!user) return json({ error: 'Unauthorized' }, 401);

  const google = await getGoogleConnection(env.DB, user.id);
  if (!google) {
    return json({ error: 'Connect Google Drive before creating a bridge' }, 400);
  }
  if (!user.github_access_token_enc) {
    return json({ error: 'Reconnect GitHub before creating a bridge' }, 400);
  }

  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return json({ error: 'Invalid JSON body' }, 400);
  }

  const installationId = Number(body.installationId);
  const repoOwner = typeof body.repoOwner === 'string' ? body.repoOwner.trim() : '';
  const repoName = typeof body.repoName === 'string' ? body.repoName.trim() : '';
  const branch = typeof body.branch === 'string' && body.branch.trim() ? body.branch.trim() : 'main';
  const rawManifestPath = typeof body.manifestPath === 'string' ? body.manifestPath.trim().replace(/^\/+/, '') : '';
  const manifestPath = rawManifestPath || '.docbridge.json';
  const customManifestRequested = Boolean(rawManifestPath && rawManifestPath !== '.docbridge.json');
  const driveFolderName =
    typeof body.driveFolderName === 'string' && body.driveFolderName.trim()
      ? body.driveFolderName.trim()
      : null;

  if (!Number.isInteger(installationId) || installationId <= 0 || !repoOwner || !repoName) {
    return json({ error: 'installationId, repoOwner, and repoName are required' }, 400);
  }

  // Verify the caller owns or has access to this installation before binding it.
  const userToken = await decryptSecret(user.github_access_token_enc, env.TOKEN_ENCRYPTION_KEY);
  const installations = await listUserInstallations(userToken);
  if (!installations.some((i) => i.id === installationId)) {
    return json({ error: 'Installation not accessible by your GitHub account' }, 403);
  }

  const instToken = await createInstallationToken(env, installationId);
  const manifestText = await fetchFile(instToken, repoOwner, repoName, manifestPath, branch);
  if (!manifestText && customManifestRequested) {
    return json(
      { error: `Manifest "${manifestPath}" was not found on ${repoOwner}/${repoName}@${branch}` },
      400,
    );
  }

  let folderName = driveFolderName;
  if (manifestText) {
    try {
      const manifest = parseManifest(manifestText);
      if (!folderName) {
        folderName = manifest.folderName ?? `${repoOwner}/${repoName}`;
      }
    } catch (err) {
      return json({ error: (err as Error).message }, 400);
    }
  } else if (!folderName) {
    folderName = `${repoOwner}/${repoName} Docs`;
  }

  try {
    const bridge = await createBridge(env.DB, {
      userId: user.id,
      githubInstallationId: installationId,
      repoOwner,
      repoName,
      branch,
      manifestPath,
      driveFolderName: folderName,
    });
    return json({ bridge }, 201);
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Could not create bridge';
    const status = msg.includes('UNIQUE') ? 409 : 500;
    return json({ error: status === 409 ? 'A bridge for this repository and branch already exists' : msg }, status);
  }
}

export async function handleSyncBridge(
  request: Request,
  env: Env,
  bridgeId: string,
): Promise<Response> {
  const user = await requireUser(request, env);
  if (!user) return json({ error: 'Unauthorized' }, 401);

  const bridge = await getBridgeById(env.DB, bridgeId);
  if (!bridge || bridge.user_id !== user.id) {
    return json({ error: 'Bridge not found' }, 404);
  }

  let groupIds: string[] | undefined;
  try {
    const text = await request.text();
    if (text) {
      const parsed = JSON.parse(text) as { groupIds?: unknown };
      if (Array.isArray(parsed.groupIds)) {
        groupIds = parsed.groupIds.filter((v): v is string => typeof v === 'string');
      }
    }
  } catch {
    return json({ error: 'Invalid JSON body' }, 400);
  }

  try {
    const result = await syncBridge(env, bridge.id, {
      trigger: 'manual',
      groupIds,
    });
    return json(result);
  } catch (err) {
    return json({ error: err instanceof Error ? err.message : 'Sync failed' }, 500);
  }
}

export async function handleDeleteBridge(
  request: Request,
  env: Env,
  bridgeId: string,
): Promise<Response> {
  const user = await requireUser(request, env);
  if (!user) return json({ error: 'Unauthorized' }, 401);

  const deleted = await deleteBridge(env.DB, bridgeId, user.id);
  if (!deleted) return json({ error: 'Bridge not found' }, 404);
  return json({ ok: true });
}
