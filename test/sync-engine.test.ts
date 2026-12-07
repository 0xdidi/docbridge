import assert from 'node:assert/strict';
import test from 'node:test';
import type { SourceConnector, TargetConnector } from '../src/connectors/types.ts';
import { syncBridge } from '../src/sync/engine.ts';
import type { BridgeRow, Env, SyncedDocRow } from '../src/types.ts';

function createMockDb(bridge: BridgeRow) {
  let storedBridge = { ...bridge };
  const docs = new Map<string, SyncedDocRow>();
  const runs = new Map<string, { status: string; groups_synced: number }>();

  const db = {
    prepare(sql: string) {
      let bound: unknown[] = [];
      const stmt = {
        bind(...args: unknown[]) {
          bound = args;
          return stmt;
        },
        async first<T>() {
          if (sql.includes('FROM bridges WHERE id = ?')) {
            return (bound[0] === storedBridge.id ? storedBridge : null) as T | null;
          }
          return null;
        },
        async all<T>() {
          if (sql.includes('FROM synced_docs WHERE bridge_id = ?')) {
            const list = [...docs.values()].sort((a, b) => a.group_id.localeCompare(b.group_id));
            return { results: list as T[] };
          }
          return { results: [] as T[] };
        },
        async run() {
          if (sql.startsWith('UPDATE bridges SET drive_folder_id')) {
            storedBridge.drive_folder_id = bound[0] as string;
            storedBridge.drive_folder_name = bound[1] as string;
          } else if (sql.startsWith('UPDATE bridges')) {
            storedBridge.last_status = bound[2] as string;
          } else if (sql.startsWith('INSERT INTO synced_docs')) {
            const row: SyncedDocRow = {
              id: bound[0] as string,
              bridge_id: bound[1] as string,
              group_id: bound[2] as string,
              title: bound[3] as string,
              external_doc_id: bound[4] as string,
              content_hash: bound[5] as string,
              file_count: bound[6] as number,
              char_count: bound[7] as number,
              last_synced_at: bound[8] as string,
            };
            docs.set(row.group_id, row);
          } else if (sql.startsWith('INSERT INTO sync_runs')) {
            runs.set(bound[0] as string, { status: 'running', groups_synced: 0 });
          } else if (sql.startsWith('UPDATE sync_runs')) {
            runs.set(bound[4] as string, {
              status: bound[0] as string,
              groups_synced: bound[1] as number,
            });
          }
          return { meta: { changes: 1 } };
        },
      };
      return stmt;
    },
  };

  return db as unknown as D1Database;
}

test('syncBridge chunks multi-group syncs and skips unchanged documents by hash', async () => {
  const bridge: BridgeRow = {
    id: 'bridge-1',
    user_id: 'user-1',
    source_type: 'github',
    target_type: 'google_docs',
    github_installation_id: 99,
    repo_owner: '0xdidi',
    repo_name: 'noteboxd',
    branch: 'main',
    manifest_path: '.docbridge.json',
    drive_folder_id: null,
    drive_folder_name: null,
    last_synced_sha: null,
    last_synced_at: null,
    last_status: null,
    last_error: null,
    created_at: '2026-12-07T00:00:00Z',
    updated_at: '2026-12-07T00:00:00Z',
  };

  const manifest = JSON.stringify({
    version: 1,
    folderName: 'Noteboxd Docs',
    groups: [
      { id: 'g1', title: 'Group 1', include: ['a.md'] },
      { id: 'g2', title: 'Group 2', include: ['b.md'] },
      { id: 'g3', title: 'Group 3', include: ['c.md'] },
    ],
  });

  const fileContents: Record<string, string> = {
    '.docbridge.json': manifest,
    'a.md': '# A\nInitial',
    'b.md': '# B\nInitial',
    'c.md': '# C\nInitial',
  };

  const source: SourceConnector = {
    kind: 'github',
    async listPaths() {
      return ['a.md', 'b.md', 'c.md', '.docbridge.json'];
    },
    async readFile(path) {
      return fileContents[path] ?? null;
    },
    async readFilesBatch(paths) {
      return paths.map((p) => ({ path: p, content: fileContents[p] }));
    },
  };

  let createdCount = 0;
  const updates: Array<{ id: string; markdown: string }> = [];
  const target: TargetConnector = {
    kind: 'google_docs',
    async ensureContainer(_name, existingId) {
      return existingId ?? 'folder-123';
    },
    async createDocument(title) {
      createdCount++;
      return { externalId: `doc-${createdCount}`, title, folderId: 'folder-123' };
    },
    async updateDocumentInPlace(externalId, markdown) {
      updates.push({ id: externalId, markdown });
    },
  };

  const env = { DB: createMockDb(bridge) } as Env;
  const deps = {
    createSource: async () => source,
    createTarget: async () => target,
  };

  // Chunk 1: syncs g1 and g2, leaves g3 remaining
  const first = await syncBridge(
    env,
    'bridge-1',
    { trigger: 'manual', commitSha: '1111111', maxGroupsPerRun: 2 },
    deps,
  );
  assert.equal(first.status, 'partial');
  assert.deepEqual(first.syncedGroups, ['g1', 'g2']);
  assert.deepEqual(first.remainingGroupIds, ['g3']);
  assert.equal(createdCount, 2);

  // Chunk 2: syncs remaining g3
  const second = await syncBridge(
    env,
    'bridge-1',
    { trigger: 'manual', commitSha: '1111111', groupIds: first.remainingGroupIds },
    deps,
  );
  assert.equal(second.status, 'success');
  assert.deepEqual(second.syncedGroups, ['g3']);
  assert.deepEqual(second.remainingGroupIds, []);
  assert.equal(createdCount, 3);

  // Re-run with unchanged files: skips all writes and preserves Doc IDs
  const third = await syncBridge(
    env,
    'bridge-1',
    { trigger: 'manual', commitSha: '1111111', maxGroupsPerRun: 5 },
    deps,
  );
  assert.deepEqual(third.syncedGroups, []);
  assert.deepEqual(third.skippedGroups, ['g1', 'g2', 'g3']);
  assert.equal(updates.length, 3);

  // Update b.md: updates doc-2 in place without creating a new Doc
  fileContents['b.md'] = '# B\nUpdated content';
  const fourth = await syncBridge(
    env,
    'bridge-1',
    { trigger: 'webhook', commitSha: '2222222', changedPaths: ['b.md'] },
    deps,
  );
  assert.deepEqual(fourth.syncedGroups, ['g2']);
  assert.equal(createdCount, 3);
  assert.equal(updates.length, 4);
  assert.equal(updates[3].id, 'doc-2');
  assert.match(updates[3].markdown, /Updated content/);
});

test('syncBridge works zero-config when .docbridge.json is absent', async () => {
  const bridge: BridgeRow = {
    id: 'bridge-zero',
    user_id: 'user-1',
    source_type: 'github',
    target_type: 'google_docs',
    github_installation_id: 99,
    repo_owner: '0xdidi',
    repo_name: 'demo',
    branch: 'main',
    manifest_path: '.docbridge.json',
    drive_folder_id: null,
    drive_folder_name: null,
    last_synced_sha: null,
    last_synced_at: null,
    last_status: null,
    last_error: null,
    created_at: '2026-12-07T00:00:00Z',
    updated_at: '2026-12-07T00:00:00Z',
  };

  const files: Record<string, string> = {
    'README.md': '# Demo',
    'docs/guide.md': '# Guide',
    'node_modules/pkg/README.md': '# Ignore me',
  };

  const source: SourceConnector = {
    kind: 'github',
    async listPaths() {
      return Object.keys(files);
    },
    async readFile() {
      return null;
    },
    async readFilesBatch(paths) {
      return paths.map((p) => ({ path: p, content: files[p] }));
    },
  };

  const createdTitles: string[] = [];
  const target: TargetConnector = {
    kind: 'google_docs',
    async ensureContainer(_name, existingId) {
      return existingId ?? 'folder-zero';
    },
    async createDocument(title) {
      createdTitles.push(title);
      return { externalId: `doc-${createdTitles.length}`, title, folderId: 'folder-zero' };
    },
    async updateDocumentInPlace() {},
  };

  const res = await syncBridge(
    { DB: createMockDb(bridge) } as Env,
    'bridge-zero',
    { trigger: 'manual', commitSha: 'abcdef1' },
    { createSource: async () => source, createTarget: async () => target },
  );

  assert.equal(res.status, 'success');
  assert.deepEqual(res.syncedGroups, ['root', 'docs']);
  assert.deepEqual(createdTitles, ['Root Docs', 'docs']);
});

test('syncBridge uploads individual Google Docs when manifest sets combine: false', async () => {
  const bridge: BridgeRow = {
    id: 'bridge-indiv',
    user_id: 'user-1',
    source_type: 'github',
    target_type: 'google_docs',
    github_installation_id: 99,
    repo_owner: '0xdidi',
    repo_name: 'demo',
    branch: 'main',
    manifest_path: '.docbridge.json',
    drive_folder_id: null,
    drive_folder_name: null,
    last_synced_sha: null,
    last_synced_at: null,
    last_status: null,
    last_error: null,
    created_at: '2026-12-07T00:00:00Z',
    updated_at: '2026-12-07T00:00:00Z',
  };

  const files: Record<string, string> = {
    '.docbridge.json': JSON.stringify({ version: 1, combine: false }),
    'README.md': '# Demo\n\nTop-level readme.',
    'docs/guide.md': '# Guide\n\nStep one.',
  };

  const source: SourceConnector = {
    kind: 'github',
    async listPaths() {
      return Object.keys(files);
    },
    async readFile(path) {
      return files[path] ?? null;
    },
    async readFilesBatch(paths) {
      return paths.map((p) => ({
        path: p,
        content: files[p],
        lastUpdatedAt: p === 'docs/guide.md' ? '2026-12-07T19:21:59Z' : null,
      }));
    },
  };

  const createdDocs: Array<{ externalId: string; title: string }> = [];
  const updates: Array<{ id: string; markdown: string }> = [];
  const target: TargetConnector = {
    kind: 'google_docs',
    async ensureContainer(_name, existingId) {
      return existingId ?? 'folder-indiv';
    },
    async createDocument(title) {
      const ref = { externalId: `doc-${createdDocs.length + 1}`, title, folderId: 'folder-indiv' };
      createdDocs.push(ref);
      return ref;
    },
    async updateDocumentInPlace(externalId, markdown) {
      updates.push({ id: externalId, markdown });
    },
  };

  const db = createMockDb(bridge);
  const deps = { createSource: async () => source, createTarget: async () => target };

  const initial = await syncBridge(
    { DB: db } as Env,
    'bridge-indiv',
    { trigger: 'manual', commitSha: '1111111' },
    deps,
  );
  assert.equal(initial.status, 'success');
  assert.deepEqual(initial.syncedGroups, ['file:docs/guide.md', 'file:README.md']);
  assert.deepEqual(
    createdDocs.map((d) => d.title),
    ['docs / guide', 'README'],
  );
  assert.doesNotMatch(updates[0].markdown, /=== BEGIN DOCUMENT/);
  assert.match(updates[0].markdown, /\nLast updated: 2026-12-07 19:21 UTC\n/);
  assert.match(updates[0].markdown, /\n# Guide\n/);

  // Updating a single file updates only that single Google Doc in place.
  files['docs/guide.md'] = '# Guide\n\nStep two.';
  const pushUpdate = await syncBridge(
    { DB: db } as Env,
    'bridge-indiv',
    { trigger: 'webhook', commitSha: '2222222', changedPaths: ['docs/guide.md'] },
    deps,
  );
  assert.deepEqual(pushUpdate.syncedGroups, ['file:docs/guide.md']);
  assert.equal(createdDocs.length, 2);
  assert.equal(updates.length, 3);
  assert.equal(updates[2].id, 'doc-1');
  assert.match(updates[2].markdown, /Step two\./);
});
