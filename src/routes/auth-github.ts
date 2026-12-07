import { buildGithubAuthUrl, exchangeGithubCode, getGithubUser } from '../connectors/github.ts';
import { encryptSecret } from '../lib/crypto.ts';
import { upsertGithubUser } from '../lib/db.ts';
import {
  clearOAuthStateCookie,
  clearSessionCookie,
  createOAuthStateCookie,
  createSessionCookie,
  readSessionUserId,
  verifyOAuthState,
} from '../lib/session.ts';
import type { Env } from '../types.ts';

export async function handleGithubLogin(env: Env): Promise<Response> {
  const nonce = crypto.randomUUID();
  const stateCookie = await createOAuthStateCookie(nonce, env.SESSION_SECRET, env.APP_URL);
  const url = buildGithubAuthUrl(env, nonce);

  return new Response(null, {
    status: 302,
    headers: {
      Location: url,
      'Set-Cookie': stateCookie,
    },
  });
}

export async function handleGithubCallback(request: Request, env: Env): Promise<Response> {
  const url = new URL(request.url);
  const code = url.searchParams.get('code');
  const state = url.searchParams.get('state');
  const installationId = url.searchParams.get('installation_id');
  const existingSession = await readSessionUserId(request, env.SESSION_SECRET);

  // GitHub omits state when redirecting back from a GitHub App installation flow.
  const stateValid = state
    ? await verifyOAuthState(request, state, env.SESSION_SECRET)
    : Boolean(installationId && existingSession);

  if (!stateValid) {
    return new Response('Invalid OAuth state', { status: 400 });
  }

  if (!code) {
    if (installationId && existingSession) {
      return Response.redirect(
        `${env.APP_URL}/app?installation_id=${encodeURIComponent(installationId)}`,
        302,
      );
    }
    return new Response('Missing OAuth code', { status: 400 });
  }

  const userToken = await exchangeGithubCode(env, code);
  const ghUser = await getGithubUser(userToken);
  const tokenEnc = await encryptSecret(userToken, env.TOKEN_ENCRYPTION_KEY);

  const user = await upsertGithubUser(env.DB, {
    githubUserId: ghUser.id,
    githubLogin: ghUser.login,
    githubAvatarUrl: ghUser.avatar_url || null,
    githubAccessTokenEnc: tokenEnc,
  });

  const sessionCookie = await createSessionCookie(user.id, env.SESSION_SECRET, env.APP_URL);
  const clearState = clearOAuthStateCookie(env.APP_URL);
  const dest = installationId
    ? `${env.APP_URL}/app?installation_id=${encodeURIComponent(installationId)}`
    : `${env.APP_URL}/app`;

  const headers = new Headers({ Location: dest });
  headers.append('Set-Cookie', sessionCookie);
  headers.append('Set-Cookie', clearState);
  return new Response(null, { status: 302, headers });
}

export function handleLogout(env: Env): Response {
  return new Response(JSON.stringify({ ok: true }), {
    status: 200,
    headers: {
      'Content-Type': 'application/json',
      'Set-Cookie': clearSessionCookie(env.APP_URL),
    },
  });
}
