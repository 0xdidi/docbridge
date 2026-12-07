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

test('GET /favicon.svg serves SVG icon with cache headers', async () => {
  const res = await worker.fetch(
    new Request('https://docbridge.greatanthony.com/favicon.svg'),
    mockEnv,
    noopCtx,
  );
  assert.equal(res.status, 200);
  assert.equal(res.headers.get('content-type'), 'image/svg+xml; charset=utf-8');
  assert.match(res.headers.get('cache-control') ?? '', /max-age=/);
  const body = await res.text();
  assert.match(body, /<svg[^>]+viewBox="0 0 32 32"/);
});

test('GET / includes favicon link and inline header logo SVG', async () => {
  const res = await worker.fetch(
    new Request('https://docbridge.greatanthony.com/'),
    mockEnv,
    noopCtx,
  );
  assert.equal(res.status, 200);
  const html = await res.text();
  assert.match(html, /<link rel="icon" type="image\/svg\+xml" href="\/favicon\.svg" \/>/);
  assert.match(html, /<a class="brand" href="\/"><svg[^>]+aria-hidden="true"/);
});
