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
  SESSION_SECRET: '00112233445566778899aabbccddeeff00112233445566778899aabbccddeeff',
} as Env;

test('GET /favicon.svg and /icon.svg serve SVG icon with cache headers', async () => {
  for (const path of ['/favicon.svg', '/icon.svg']) {
    const res = await worker.fetch(
      new Request(`https://docbridge.greatanthony.com${path}`),
      mockEnv,
      noopCtx,
    );
    assert.equal(res.status, 200);
    assert.equal(res.headers.get('content-type'), 'image/svg+xml; charset=utf-8');
    assert.match(res.headers.get('cache-control') ?? '', /max-age=/);
    const body = await res.text();
    assert.match(body, /<svg[^>]+viewBox="0 0 32 32"/);
  }
});

test('GET /icon.png serves valid PNG bytes with cache headers', async () => {
  const res = await worker.fetch(
    new Request('https://docbridge.greatanthony.com/icon.png'),
    mockEnv,
    noopCtx,
  );
  assert.equal(res.status, 200);
  assert.equal(res.headers.get('content-type'), 'image/png');
  assert.match(res.headers.get('cache-control') ?? '', /max-age=/);
  const buf = new Uint8Array(await res.arrayBuffer());
  assert.deepEqual(Array.from(buf.slice(0, 8)), [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
});

test('GET / includes favicon links and inline header logo SVG', async () => {
  const res = await worker.fetch(
    new Request('https://docbridge.greatanthony.com/'),
    mockEnv,
    noopCtx,
  );
  assert.equal(res.status, 200);
  const html = await res.text();
  assert.match(html, /<link rel="icon" type="image\/svg\+xml" href="\/favicon\.svg" \/>/);
  assert.match(html, /<link rel="apple-touch-icon" href="\/icon\.png" \/>/);
  assert.match(html, /<a class="brand" href="\/"><svg[^>]+aria-hidden="true"/);
});
