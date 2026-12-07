import assert from 'node:assert/strict';
import test from 'node:test';
import worker from '../src/index.ts';
import type { Env } from '../src/types.ts';

const noopCtx = {
  waitUntil() {},
  passThroughOnException() {},
} as unknown as ExecutionContext;

const mockEnv = {
  APP_URL: 'https://docbridge.greatanthony.com',
  SESSION_SECRET: 'test-session-secret',
} as Env;

for (const path of ['/', '/privacy', '/terms', '/robots.txt', '/sitemap.xml', '/api/health']) {
  test(`HEAD ${path} answers like GET without a body`, async () => {
    const res = await worker.fetch(
      new Request(`https://docbridge.greatanthony.com${path}`, { method: 'HEAD' }),
      mockEnv,
      noopCtx,
    );
    assert.equal(res.status, 200);
    assert.equal(await res.text(), '');
  });
}

test('HEAD on auth routes still 404s', async () => {
  const res = await worker.fetch(
    new Request('https://docbridge.greatanthony.com/api/auth/github', { method: 'HEAD' }),
    mockEnv,
    noopCtx,
  );
  assert.equal(res.status, 404);
});
