import assert from 'node:assert/strict';
import { generateKeyPairSync, createHmac } from 'node:crypto';
import test from 'node:test';
import {
  decryptSecret,
  encryptSecret,
  sha256Hex,
  signGithubAppJwt,
  verifyGithubWebhookSignature,
} from '../src/lib/crypto.ts';
import {
  createOAuthStateCookie,
  createSessionCookie,
  readSessionUserId,
  verifyOAuthState,
} from '../src/lib/session.ts';

const TEST_KEY = Buffer.from('0123456789abcdef0123456789abcdef').toString('base64');
const TEST_SESSION_SECRET = '00112233445566778899aabbccddeeff00112233445566778899aabbccddeeff';

test('encryptSecret and decryptSecret roundtrip and reject tampering', async () => {
  const sealed = await encryptSecret('refresh-token-123', TEST_KEY);
  assert.ok(sealed.startsWith('v1.'));
  assert.equal(await decryptSecret(sealed, TEST_KEY), 'refresh-token-123');

  const parts = sealed.split('.');
  const tampered = `${parts[0]}.${parts[1]}.${parts[2].slice(0, -2)}AA`;
  await assert.rejects(() => decryptSecret(tampered, TEST_KEY));
});

test('encryptSecret accepts hex, base64url, and passphrase keys and rejects short keys', async () => {
  const hexKey = Buffer.from('0123456789abcdef0123456789abcdef').toString('hex');
  const b64UrlKey = Buffer.from('0123456789abcdef0123456789abcdef').toString('base64url');
  const passphrase = 'a-sufficiently-long-passphrase-key';

  // Hex and base64url resolve to the exact same 32 raw bytes as TEST_KEY.
  const fromStandard = await encryptSecret('token-abc', TEST_KEY);
  assert.equal(await decryptSecret(fromStandard, hexKey), 'token-abc');
  assert.equal(await decryptSecret(fromStandard, b64UrlKey), 'token-abc');

  const fromPass = await encryptSecret('token-pass', passphrase);
  assert.equal(await decryptSecret(fromPass, passphrase), 'token-pass');

  await assert.rejects(() => encryptSecret('token-short', 'too-short'));
  await assert.rejects(() => encryptSecret('token-empty', ''));
});

test('verifyGithubWebhookSignature validates HMAC SHA-256 signatures', async () => {
  const body = JSON.stringify({ ref: 'refs/heads/main' });
  const secret = 'webhook-secret-value';
  const digest = createHmac('sha256', secret).update(body).digest('hex');

  assert.equal(await verifyGithubWebhookSignature(body, `sha256=${digest}`, secret), true);
  assert.equal(await verifyGithubWebhookSignature(body, `sha256=${'0'.repeat(64)}`, secret), false);
  assert.equal(await verifyGithubWebhookSignature(body, null, secret), false);
});

test('signGithubAppJwt signs RS256 JWT from PKCS#1 PEM including escaped newlines', async () => {
  const { privateKey, publicKey } = generateKeyPairSync('rsa', {
    modulusLength: 2048,
    privateKeyEncoding: { type: 'pkcs1', format: 'pem' },
    publicKeyEncoding: { type: 'spki', format: 'pem' },
  });

  const singleLine = privateKey.replace(/\n/g, '\\n');
  const jwt = await signGithubAppJwt('12345', singleLine);
  const parts = jwt.split('.');
  assert.equal(parts.length, 3);

  const payload = JSON.parse(Buffer.from(parts[1], 'base64url').toString('utf8'));
  assert.equal(payload.iss, '12345');

  const keyObj = await crypto.subtle.importKey(
    'spki',
    Buffer.from(
      publicKey.replace(/-----BEGIN PUBLIC KEY-----|-----END PUBLIC KEY-----|\s+/g, ''),
      'base64',
    ),
    { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' },
    false,
    ['verify'],
  );
  const ok = await crypto.subtle.verify(
    'RSASSA-PKCS1-v1_5',
    keyObj,
    Buffer.from(parts[2], 'base64url'),
    new TextEncoder().encode(`${parts[0]}.${parts[1]}`),
  );
  assert.equal(ok, true);
});

test('session and oauth state cookies verify and reject mismatched values', async () => {
  const setCookie = await createSessionCookie('user-42', TEST_SESSION_SECRET, 'https://docbridge.greatanthony.com');
  assert.match(setCookie, /HttpOnly/);
  assert.match(setCookie, /Secure/);
  const cookieHeader = setCookie.split(';')[0];

  const req = new Request('https://docbridge.greatanthony.com/app', {
    headers: { cookie: cookieHeader },
  });
  assert.equal(await readSessionUserId(req, TEST_SESSION_SECRET), 'user-42');
  assert.equal(await readSessionUserId(req, 'wrong-secret'), null);

  const stateCookie = await createOAuthStateCookie('nonce-xyz', TEST_SESSION_SECRET, 'http://localhost:8787');
  assert.doesNotMatch(stateCookie, /Secure/);
  const stateReq = new Request('http://localhost:8787/api/auth/github/callback', {
    headers: { cookie: stateCookie.split(';')[0] },
  });
  assert.equal(await verifyOAuthState(stateReq, 'nonce-xyz', TEST_SESSION_SECRET), true);
  assert.equal(await verifyOAuthState(stateReq, 'wrong-nonce', TEST_SESSION_SECRET), false);
});

test('sha256Hex returns deterministic digest', async () => {
  const h1 = await sha256Hex('hello');
  const h2 = await sha256Hex('hello');
  assert.equal(h1.length, 64);
  assert.equal(h1, h2);
});
