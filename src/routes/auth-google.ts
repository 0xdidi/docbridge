import {
  buildGoogleAuthUrl,
  exchangeGoogleCode,
  getGoogleUserEmail,
} from '../connectors/google-docs.ts';
import { encryptSecret } from '../lib/crypto.ts';
import { deleteGoogleConnection, upsertGoogleConnection } from '../lib/db.ts';
import {
  clearOAuthStateCookie,
  createOAuthStateCookie,
  readSessionUserId,
  verifyOAuthState,
} from '../lib/session.ts';
import type { Env } from '../types.ts';

export async function handleGoogleConnect(request: Request, env: Env): Promise<Response> {
  const userId = await readSessionUserId(request, env.SESSION_SECRET);
  if (!userId) {
    return Response.redirect(`${env.APP_URL}/api/auth/github`, 302);
  }

  const nonce = crypto.randomUUID();
  const stateCookie = await createOAuthStateCookie(nonce, env.SESSION_SECRET, env.APP_URL);
  return new Response(null, {
    status: 302,
    headers: {
      Location: buildGoogleAuthUrl(env, nonce),
      'Set-Cookie': stateCookie,
    },
  });
}

export async function handleGoogleCallback(request: Request, env: Env): Promise<Response> {
  const userId = await readSessionUserId(request, env.SESSION_SECRET);
  if (!userId) {
    return new Response('Sign in with GitHub first', { status: 401 });
  }

  const url = new URL(request.url);
  const error = url.searchParams.get('error');
  if (error) {
    return Response.redirect(`${env.APP_URL}/app?error=${encodeURIComponent(error)}`, 302);
  }

  const code = url.searchParams.get('code');
  const state = url.searchParams.get('state');
  if (!code || !(await verifyOAuthState(request, state, env.SESSION_SECRET))) {
    return new Response('Invalid Google OAuth callback', { status: 400 });
  }

  const tokens = await exchangeGoogleCode(env, code);
  if (!tokens.refresh_token) {
    return Response.redirect(
      `${env.APP_URL}/app?error=${encodeURIComponent('missing_refresh_token')}`,
      302,
    );
  }

  const email = await getGoogleUserEmail(tokens.access_token);
  const refreshTokenEnc = await encryptSecret(tokens.refresh_token, env.TOKEN_ENCRYPTION_KEY);
  const accessTokenEnc = await encryptSecret(tokens.access_token, env.TOKEN_ENCRYPTION_KEY);
  const expiresAt = Math.floor(Date.now() / 1000) + (tokens.expires_in || 3600);

  await upsertGoogleConnection(env.DB, {
    userId,
    googleEmail: email,
    refreshTokenEnc,
    accessTokenEnc,
    accessTokenExpiresAt: expiresAt,
  });

  const headers = new Headers({ Location: `${env.APP_URL}/app?google=connected` });
  headers.append('Set-Cookie', clearOAuthStateCookie(env.APP_URL));
  return new Response(null, { status: 302, headers });
}

export async function handleGoogleDisconnect(request: Request, env: Env): Promise<Response> {
  const userId = await readSessionUserId(request, env.SESSION_SECRET);
  if (!userId) {
    return new Response(JSON.stringify({ error: 'Unauthorized' }), {
      status: 401,
      headers: { 'Content-Type': 'application/json' },
    });
  }
  await deleteGoogleConnection(env.DB, userId);
  return new Response(JSON.stringify({ ok: true }), {
    status: 200,
    headers: { 'Content-Type': 'application/json' },
  });
}
