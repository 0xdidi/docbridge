const encoder = new TextEncoder();
const decoder = new TextDecoder();

export function toBase64(bytes: Uint8Array): string {
  let bin = '';
  for (let i = 0; i < bytes.length; i++) {
    bin += String.fromCharCode(bytes[i]);
  }
  return btoa(bin);
}

export function fromBase64(b64: string): Uint8Array {
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) {
    bytes[i] = bin.charCodeAt(i);
  }
  return bytes;
}

export function toBase64Url(input: Uint8Array | string): string {
  const bytes = typeof input === 'string' ? encoder.encode(input) : input;
  return toBase64(bytes).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

export function fromBase64Url(input: string): Uint8Array {
  const padded = input.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((input.length + 3) % 4);
  return fromBase64(padded);
}

export function toHex(bytes: Uint8Array): string {
  let out = '';
  for (let i = 0; i < bytes.length; i++) {
    out += bytes[i].toString(16).padStart(2, '0');
  }
  return out;
}

export function constantTimeEqual(a: Uint8Array, b: Uint8Array): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a[i] ^ b[i];
  }
  return diff === 0;
}

async function resolveAesKeyBytes(input: string): Promise<Uint8Array> {
  const rawKey = input.trim().replace(/^['"]|['"]$/g, '');
  if (rawKey.length < 16) {
    throw new Error('TOKEN_ENCRYPTION_KEY must be set (at least 16 characters, e.g. openssl rand -base64 32)');
  }

  if (/^[0-9a-f]{64}$/i.test(rawKey)) {
    const out = new Uint8Array(32);
    for (let i = 0; i < 32; i++) {
      out[i] = Number.parseInt(rawKey.slice(i * 2, i * 2 + 2), 16);
    }
    return out;
  }

  if (/^[A-Za-z0-9+/_-]+={0,2}$/.test(rawKey)) {
    try {
      const decoded = fromBase64Url(rawKey.replace(/=+$/, ''));
      if (decoded.length === 32) {
        return decoded;
      }
    } catch {
      // Fall back to SHA-256 derivation when string is not valid base64/base64url.
    }
  }

  const digest = await crypto.subtle.digest('SHA-256', encoder.encode(rawKey));
  return new Uint8Array(digest);
}

async function importAesKey(rawInput: string, usage: 'encrypt' | 'decrypt'): Promise<CryptoKey> {
  const raw = await resolveAesKeyBytes(rawInput);
  return crypto.subtle.importKey('raw', raw, { name: 'AES-GCM' }, false, [usage]);
}

export async function encryptSecret(plaintext: string, base64Key: string): Promise<string> {
  const key = await importAesKey(base64Key, 'encrypt');
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const encrypted = await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv },
    key,
    encoder.encode(plaintext),
  );
  return `v1.${toBase64Url(iv)}.${toBase64Url(new Uint8Array(encrypted))}`;
}

export async function decryptSecret(ciphertext: string, base64Key: string): Promise<string> {
  const parts = ciphertext.split('.');
  if (parts.length !== 3 || parts[0] !== 'v1') {
    throw new Error('Unsupported encrypted payload format');
  }
  const key = await importAesKey(base64Key, 'decrypt');
  const iv = fromBase64Url(parts[1]);
  const data = fromBase64Url(parts[2]);
  const decrypted = await crypto.subtle.decrypt({ name: 'AES-GCM', iv }, key, data);
  return decoder.decode(decrypted);
}

export async function signHmacSha256(payload: string, secret: string): Promise<Uint8Array> {
  const key = await crypto.subtle.importKey(
    'raw',
    encoder.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  );
  const sig = await crypto.subtle.sign('HMAC', key, encoder.encode(payload));
  return new Uint8Array(sig);
}

export async function verifyGithubWebhookSignature(
  rawBody: string,
  signatureHeader: string | null,
  secret: string,
): Promise<boolean> {
  if (!signatureHeader || !signatureHeader.startsWith('sha256=')) {
    return false;
  }
  const hex = signatureHeader.slice('sha256='.length).trim().toLowerCase();
  if (!/^[0-9a-f]{64}$/.test(hex)) {
    return false;
  }
  const provided = new Uint8Array(32);
  for (let i = 0; i < 32; i++) {
    provided[i] = Number.parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  }
  const expected = await signHmacSha256(rawBody, secret);
  return constantTimeEqual(provided, expected);
}

export async function sha256Hex(input: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', encoder.encode(input));
  return toHex(new Uint8Array(digest));
}

function derLength(len: number): Uint8Array {
  if (len < 128) return new Uint8Array([len]);
  const bytes: number[] = [];
  let n = len;
  while (n > 0) {
    bytes.unshift(n & 0xff);
    n >>= 8;
  }
  return new Uint8Array([0x80 | bytes.length, ...bytes]);
}

function concatBytes(...chunks: Uint8Array[]): Uint8Array {
  const total = chunks.reduce((sum, c) => sum + c.length, 0);
  const out = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    out.set(chunk, offset);
    offset += chunk.length;
  }
  return out;
}

// GitHub Apps issue PKCS#1 RSA private keys; Web Crypto importKey('pkcs8') requires a PKCS#8 envelope.
export function pkcs1ToPkcs8(pkcs1Der: Uint8Array): Uint8Array {
  const version = new Uint8Array([0x02, 0x01, 0x00]);
  const rsaAlgId = new Uint8Array([
    0x30, 0x0d,
    0x06, 0x09, 0x2a, 0x86, 0x48, 0x86, 0xf7, 0x0d, 0x01, 0x01, 0x01,
    0x05, 0x00,
  ]);
  const octetString = concatBytes(new Uint8Array([0x04]), derLength(pkcs1Der.length), pkcs1Der);
  const inner = concatBytes(version, rsaAlgId, octetString);
  return concatBytes(new Uint8Array([0x30]), derLength(inner.length), inner);
}

function normalizePem(rawPem: string): { isPkcs1: boolean; der: Uint8Array } {
  const pem = rawPem.replace(/\\n/g, '\n').trim();
  const isPkcs1 = pem.includes('BEGIN RSA PRIVATE KEY');
  const body = pem
    .replace(/-----BEGIN [A-Z0-9 ]+-----/g, '')
    .replace(/-----END [A-Z0-9 ]+-----/g, '')
    .replace(/\s+/g, '');
  if (!body) {
    throw new Error('GITHUB_PRIVATE_KEY is empty');
  }
  return { isPkcs1, der: fromBase64(body) };
}

export async function signGithubAppJwt(appId: string, rawPem: string): Promise<string> {
  const { isPkcs1, der } = normalizePem(rawPem);
  const pkcs8 = isPkcs1 ? pkcs1ToPkcs8(der) : der;
  const key = await crypto.subtle.importKey(
    'pkcs8',
    pkcs8,
    { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' },
    false,
    ['sign'],
  );
  const now = Math.floor(Date.now() / 1000);
  const header = toBase64Url(JSON.stringify({ alg: 'RS256', typ: 'JWT' }));
  const payload = toBase64Url(JSON.stringify({ iat: now - 60, exp: now + 540, iss: appId }));
  const signingInput = `${header}.${payload}`;
  const sig = await crypto.subtle.sign('RSASSA-PKCS1-v1_5', key, encoder.encode(signingInput));
  return `${signingInput}.${toBase64Url(new Uint8Array(sig))}`;
}
