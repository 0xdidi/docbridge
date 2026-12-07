import assert from 'node:assert/strict';
import test from 'node:test';
import worker from '../src/index.ts';
import { createSessionCookie } from '../src/lib/session.ts';
import type { Env, UserRow } from '../src/types.ts';

const noopCtx = {
  waitUntil() {},
  passThroughOnException() {},
} as unknown as ExecutionContext;

const SESSION_SECRET = '00112233445566778899aabbccddeeff00112233445566778899aabbccddeeff';
const APP_URL = 'https://docbridge.greatanthony.com';

function createMockUserDb(user: UserRow): D1Database {
  return {
    prepare(sql: string) {
      let bound: unknown[] = [];
      const stmt = {
        bind(...args: unknown[]) {
          bound = args;
          return stmt;
        },
        async first<T>() {
          if (sql.includes('FROM users WHERE id = ?') && bound[0] === user.id) {
            return user as T;
          }
          return null;
        },
      };
      return stmt;
    },
  } as unknown as D1Database;
}

test('GET / renders minimal landing page with asymmetric hero, ledger, and config tabs', async () => {
  const env = { APP_URL, SESSION_SECRET } as Env;
  const res = await worker.fetch(new Request(`${APP_URL}/`), env, noopCtx);
  assert.equal(res.status, 200);
  const html = await res.text();

  assert.match(html, /data-theme-toggle/);
  assert.match(html, /class="hero-grid"/);
  assert.match(html, /class="ledger"/);
  assert.match(html, /class="spec-list"/);
  assert.doesNotMatch(html, /class="preview-frame"/);
  assert.match(html, /data-tab="zero"/);
  assert.match(html, /data-tab="minimal"/);
  assert.match(html, /data-tab="groups"/);
  assert.match(html, /data-tab="individual"/);
  assert.match(html, /Sign in with GitHub/);
});

test('GET /app redirects unauthenticated visitors to GitHub sign-in', async () => {
  const env = { APP_URL, SESSION_SECRET } as Env;
  const res = await worker.fetch(new Request(`${APP_URL}/app`), env, noopCtx);
  assert.equal(res.status, 302);
  assert.equal(res.headers.get('location'), `${APP_URL}/api/auth/github`);
});

test('GET /app renders sidebar dashboard shell and modal for authenticated users', async () => {
  const user: UserRow = {
    id: 'user-1',
    github_user_id: 42,
    github_login: '0xdidi',
    github_avatar_url: 'https://avatars.githubusercontent.com/u/42',
    github_access_token_enc: null,
    created_at: '2026-12-07T00:00:00Z',
    updated_at: '2026-12-07T00:00:00Z',
  };
  const env = {
    APP_URL,
    SESSION_SECRET,
    DB: createMockUserDb(user),
  } as Env;

  const setCookie = await createSessionCookie(user.id, SESSION_SECRET, APP_URL);
  const cookiePair = setCookie.split(';')[0];

  const res = await worker.fetch(
    new Request(`${APP_URL}/app`, { headers: { Cookie: cookiePair } }),
    env,
    noopCtx,
  );
  assert.equal(res.status, 200);
  assert.equal(res.headers.get('content-type'), 'text/html; charset=utf-8');

  const html = await res.text();
  assert.match(html, /<meta name="robots" content="noindex, nofollow" \/>/);
  assert.match(html, /class="metrics-strip"/);
  assert.match(html, /data-view="bridges"/);
  assert.match(html, /data-view="activity"/);
  assert.match(html, /data-view="connections"/);
  assert.match(html, /id="new-bridge-modal"/);
  assert.match(html, /data-theme-toggle/);
  assert.match(html, /\.cap-fill\s*\{\s*display:\s*block;/);
});
