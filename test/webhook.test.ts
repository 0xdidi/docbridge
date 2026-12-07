import assert from 'node:assert/strict';
import { createHmac } from 'node:crypto';
import test from 'node:test';
import { extractPushDetails, handleGithubWebhook } from '../src/routes/webhooks-github.ts';
import type { BridgeRow, Env } from '../src/types.ts';

const SECRET = 'test-webhook-secret';

function sign(body: string): string {
  return `sha256=${createHmac('sha256', SECRET).update(body).digest('hex')}`;
}

test('extractPushDetails parses branch and deduplicates changed paths', () => {
  const parsed = extractPushDetails({
    ref: 'refs/heads/main',
    after: 'abc123',
    repository: { name: 'noteboxd', owner: { login: '0xdidi' } },
    commits: [
      { added: ['README.md'], modified: ['AGENTS.md'], removed: [] },
      { added: [], modified: ['README.md'], removed: ['OLD.md'] },
    ],
  });
  assert.deepEqual(parsed, {
    owner: '0xdidi',
    repo: 'noteboxd',
    branch: 'main',
    commitSha: 'abc123',
    changedPaths: ['README.md', 'AGENTS.md', 'OLD.md'],
  });

  assert.equal(extractPushDetails({ ref: 'refs/tags/v1.0.0' }), null);
  assert.equal(extractPushDetails({ ref: 'refs/heads/main', deleted: true }), null);
});

test('handleGithubWebhook rejects invalid signature and dispatches matched push bridges', async () => {
  const body = JSON.stringify({
    ref: 'refs/heads/main',
    after: 'deadbeef',
    repository: { name: 'noteboxd', owner: { login: '0xdidi' } },
    commits: [{ modified: ['README.md'] }],
  });

  const bridge: BridgeRow = {
    id: 'bridge-1',
    user_id: 'user-1',
    source_type: 'github',
    target_type: 'google_docs',
    github_installation_id: 10,
    repo_owner: '0xdidi',
    repo_name: 'noteboxd',
    branch: 'main',
    manifest_path: '.docbridge.json',
    drive_folder_id: 'fld-1',
    drive_folder_name: 'Noteboxd Docs',
    last_synced_sha: null,
    last_synced_at: null,
    last_status: null,
    last_error: null,
    created_at: '',
    updated_at: '',
  };

  const mockDb = {
    prepare() {
      return {
        bind() {
          return this;
        },
        async all() {
          return { results: [bridge] };
        },
      };
    },
  } as unknown as D1Database;

  const env = { DB: mockDb, GITHUB_WEBHOOK_SECRET: SECRET } as Env;
  const tasks: Promise<unknown>[] = [];
  const ctx = {
    waitUntil(p: Promise<unknown>) {
      tasks.push(p);
    },
  };

  const badRes = await handleGithubWebhook(
    new Request('https://docbridge.greatanthony.com/api/webhooks/github', {
      method: 'POST',
      headers: { 'x-github-event': 'push', 'x-hub-signature-256': 'sha256=' + '0'.repeat(64) },
      body,
    }),
    env,
    ctx,
  );
  assert.equal(badRes.status, 401);

  const pingRes = await handleGithubWebhook(
    new Request('https://docbridge.greatanthony.com/api/webhooks/github', {
      method: 'POST',
      headers: { 'x-github-event': 'ping', 'x-hub-signature-256': sign('{}') },
      body: '{}',
    }),
    env,
    ctx,
  );
  assert.equal(pingRes.status, 200);

  const called: Array<{ id: string; paths?: string[] }> = [];
  const okRes = await handleGithubWebhook(
    new Request('https://docbridge.greatanthony.com/api/webhooks/github', {
      method: 'POST',
      headers: { 'x-github-event': 'push', 'x-hub-signature-256': sign(body) },
      body,
    }),
    env,
    ctx,
    async (_env, bridgeId, opts) => {
      called.push({ id: bridgeId, paths: opts.changedPaths });
    },
  );
  assert.equal(okRes.status, 202);
  await Promise.all(tasks);
  assert.deepEqual(called, [{ id: 'bridge-1', paths: ['README.md'] }]);
});
