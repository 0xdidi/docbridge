import { constantTimeEqual, fromBase64Url, signHmacSha256, toBase64Url } from './crypto.ts';

const SESSION_COOKIE = 'db_session';
const OAUTH_STATE_COOKIE = 'db_oauth_state';
const SESSION_TTL_SEC = 60 * 60 * 24 * 14;
const OAUTH_STATE_TTL_SEC = 60 * 10;

interface SessionPayload {
  uid: string;
  exp: number;
}

interface OAuthStatePayload {
  nonce: string;
  exp: number;
}

export function parseCookies(header: string | null): Record<string, string> {
  const result: Record<string, string> = {};
  if (!header) return result;
  for (const part of header.split(';')) {
    const eq = part.indexOf('=');
    if (eq === -1) continue;
    const name = part.slice(0, eq).trim();
    const val = part.slice(eq + 1).trim();
    if (name) result[name] = decodeURIComponent(val);
  }
  return result;
}

async function signToken(payload: object, secret: string): Promise<string> {
  const encoded = toBase64Url(JSON.stringify(payload));
  const sig = await signHmacSha256(encoded, secret);
  return `${encoded}.${toBase64Url(sig)}`;
}

async function verifyToken<T extends { exp: number }>(token: string | undefined, secret: string): Promise<T | null> {
  if (!token) return null;
  const dot = token.indexOf('.');
  if (dot === -1) return null;
  const encoded = token.slice(0, dot);
  const sigPart = token.slice(dot + 1);
  if (!encoded || !sigPart) return null;

  try {
    const provided = fromBase64Url(sigPart);
    const expected = await signHmacSha256(encoded, secret);
    if (!constantTimeEqual(provided, expected)) return null;
    const parsed = JSON.parse(new TextDecoder().decode(fromBase64Url(encoded))) as T;
    if (typeof parsed.exp !== 'number' || parsed.exp < Math.floor(Date.now() / 1000)) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

function cookieFlags(appUrl: string, maxAge: number): string {
  const secure = appUrl.startsWith('https://') ? '; Secure' : '';
  return `Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAge}${secure}`;
}

export async function createSessionCookie(
  userId: string,
  secret: string,
  appUrl: string,
): Promise<string> {
  const token = await signToken(
    { uid: userId, exp: Math.floor(Date.now() / 1000) + SESSION_TTL_SEC } satisfies SessionPayload,
    secret,
  );
  return `${SESSION_COOKIE}=${encodeURIComponent(token)}; ${cookieFlags(appUrl, SESSION_TTL_SEC)}`;
}

export function clearSessionCookie(appUrl: string): string {
  return `${SESSION_COOKIE}=; ${cookieFlags(appUrl, 0)}`;
}

export async function readSessionUserId(
  request: Request,
  secret: string,
): Promise<string | null> {
  const cookies = parseCookies(request.headers.get('cookie'));
  const payload = await verifyToken<SessionPayload>(cookies[SESSION_COOKIE], secret);
  return payload?.uid ?? null;
}

export async function createOAuthStateCookie(
  nonce: string,
  secret: string,
  appUrl: string,
): Promise<string> {
  const token = await signToken(
    { nonce, exp: Math.floor(Date.now() / 1000) + OAUTH_STATE_TTL_SEC } satisfies OAuthStatePayload,
    secret,
  );
  return `${OAUTH_STATE_COOKIE}=${encodeURIComponent(token)}; ${cookieFlags(appUrl, OAUTH_STATE_TTL_SEC)}`;
}

export function clearOAuthStateCookie(appUrl: string): string {
  return `${OAUTH_STATE_COOKIE}=; ${cookieFlags(appUrl, 0)}`;
}

export async function verifyOAuthState(
  request: Request,
  queryState: string | null,
  secret: string,
): Promise<boolean> {
  if (!queryState) return false;
  const cookies = parseCookies(request.headers.get('cookie'));
  const payload = await verifyToken<OAuthStatePayload>(cookies[OAUTH_STATE_COOKIE], secret);
  if (!payload) return false;
  return payload.nonce === queryState;
}
