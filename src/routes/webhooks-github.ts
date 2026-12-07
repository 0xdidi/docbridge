import { verifyGithubWebhookSignature } from '../lib/crypto.ts';
import { listBridgesForPush } from '../lib/db.ts';
import { syncBridge, type SyncOptions } from '../sync/engine.ts';
import type { Env } from '../types.ts';

interface GithubPushCommit {
  added?: string[];
  modified?: string[];
  removed?: string[];
}

export interface GithubPushPayload {
  ref?: string;
  after?: string;
  deleted?: boolean;
  repository?: {
    name?: string;
    owner?: {
      login?: string;
      name?: string;
    };
  };
  commits?: GithubPushCommit[];
}

export function extractPushDetails(payload: GithubPushPayload): {
  owner: string;
  repo: string;
  branch: string;
  commitSha: string | null;
  changedPaths: string[];
} | null {
  if (payload.deleted || !payload.ref || !payload.ref.startsWith('refs/heads/')) {
    return null;
  }
  const owner = payload.repository?.owner?.login ?? payload.repository?.owner?.name;
  const repo = payload.repository?.name;
  if (!owner || !repo) return null;

  const branch = payload.ref.slice('refs/heads/'.length);
  const paths = new Set<string>();
  for (const commit of payload.commits ?? []) {
    for (const p of commit.added ?? []) paths.add(p);
    for (const p of commit.modified ?? []) paths.add(p);
    for (const p of commit.removed ?? []) paths.add(p);
  }

  return {
    owner,
    repo,
    branch,
    commitSha: payload.after ?? null,
    changedPaths: [...paths],
  };
}

export type WebhookSyncRunner = (env: Env, bridgeId: string, options: SyncOptions) => Promise<unknown>;

export async function handleGithubWebhook(
  request: Request,
  env: Env,
  ctx: Pick<ExecutionContext, 'waitUntil'>,
  runSync: WebhookSyncRunner = syncBridge,
): Promise<Response> {
  const rawBody = await request.text();
  const signature = request.headers.get('x-hub-signature-256');
  const valid = await verifyGithubWebhookSignature(rawBody, signature, env.GITHUB_WEBHOOK_SECRET);
  if (!valid) {
    return new Response('Invalid signature', { status: 401 });
  }

  const event = request.headers.get('x-github-event');
  if (event === 'ping') {
    return new Response(JSON.stringify({ ok: true }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  if (event !== 'push') {
    return new Response(JSON.stringify({ ok: true, ignored: event }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  let payload: GithubPushPayload;
  try {
    payload = JSON.parse(rawBody) as GithubPushPayload;
  } catch {
    return new Response('Invalid JSON payload', { status: 400 });
  }

  const push = extractPushDetails(payload);
  if (!push) {
    return new Response(JSON.stringify({ ok: true, skipped: true }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  const bridges = await listBridgesForPush(env.DB, push.owner, push.repo, push.branch);
  for (const bridge of bridges) {
    ctx.waitUntil(
      runSync(env, bridge.id, {
        trigger: 'webhook',
        commitSha: push.commitSha,
        changedPaths: push.changedPaths,
      }).catch((err) => {
        console.error(`Webhook sync failed for bridge ${bridge.id}:`, err);
      }),
    );
  }

  return new Response(JSON.stringify({ ok: true, matchedBridges: bridges.length }), {
    status: 202,
    headers: { 'Content-Type': 'application/json' },
  });
}
