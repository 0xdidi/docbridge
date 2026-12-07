import assert from 'node:assert/strict';
import test from 'node:test';
import { buildFilesBatchGraphql, fetchFilesBatch } from '../src/connectors/github.ts';

test('buildFilesBatchGraphql builds blob and commit history queries with variables', () => {
  const { query, variables } = buildFilesBatchGraphql('0xdidi', 'demo', 'main', [
    'README.md',
    'docs/guide.md',
  ]);

  assert.equal(variables.owner, '0xdidi');
  assert.equal(variables.name, 'demo');
  assert.equal(variables.ref, 'main');
  assert.equal(variables.e0, 'main:README.md');
  assert.equal(variables.p0, 'README.md');
  assert.equal(variables.e1, 'main:docs/guide.md');
  assert.equal(variables.p1, 'docs/guide.md');

  assert.match(query, /f0: object\(expression: \$e0\) \{ \.\.\. on Blob \{ text isBinary \} \}/);
  assert.match(query, /h0: history\(first: 1, path: \$p0\) \{ nodes \{ committedDate \} \}/);
  assert.match(query, /h1: history\(first: 1, path: \$p1\) \{ nodes \{ committedDate \} \}/);
});

test('fetchFilesBatch reads blobs and commit dates across chunks, skipping binaries', async () => {
  const originalFetch = globalThis.fetch;
  const requests: Array<Record<string, string>> = [];

  const paths = Array.from({ length: 14 }, (_, i) => `docs/file-${i}.md`);
  globalThis.fetch = (async (_url: string | URL | Request, init?: RequestInit) => {
    const body = JSON.parse(String(init?.body ?? '{}')) as { variables: Record<string, string> };
    requests.push(body.variables);

    const chunkLen = requests.length === 1 ? 12 : 2;
    const repo: Record<string, unknown> = { head: {} as Record<string, unknown> };
    const head = repo.head as Record<string, unknown>;

    for (let i = 0; i < chunkLen; i++) {
      if (requests.length === 1 && i === 1) {
        // Binary blob is skipped
        repo[`f${i}`] = { text: null, isBinary: true };
        head[`h${i}`] = { nodes: [{ committedDate: '2026-12-01T10:00:00Z' }] };
      } else if (requests.length === 1 && i === 2) {
        // Missing history falls back to null cleanly
        repo[`f${i}`] = { text: '# No history', isBinary: false };
        head[`h${i}`] = { nodes: [] };
      } else {
        repo[`f${i}`] = { text: `# File ${i}`, isBinary: false };
        head[`h${i}`] = { nodes: [{ committedDate: '2026-12-07T19:21:59Z' }] };
      }
    }

    return new Response(JSON.stringify({ data: { repository: repo } }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    });
  }) as typeof fetch;

  try {
    const docs = await fetchFilesBatch('tok', '0xdidi', 'demo', 'main', paths);
    assert.equal(requests.length, 2);
    assert.equal(docs.length, 13);
    assert.deepEqual(docs[0], {
      path: 'docs/file-0.md',
      content: '# File 0',
      lastUpdatedAt: '2026-12-07T19:21:59Z',
    });
    assert.deepEqual(docs[1], {
      path: 'docs/file-2.md',
      content: '# No history',
      lastUpdatedAt: null,
    });
    assert.equal(docs[12].path, 'docs/file-13.md');
    assert.equal(docs[12].lastUpdatedAt, '2026-12-07T19:21:59Z');
  } finally {
    globalThis.fetch = originalFetch;
  }
});
