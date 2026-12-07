import { FAVICON_SVG } from './lib/icon.ts';
import { getIconPngBytes } from './lib/icon-png.ts';
import { handleGithubCallback, handleGithubLogin, handleLogout } from './routes/auth-github.ts';
import {
  handleGoogleCallback,
  handleGoogleConnect,
  handleGoogleDisconnect,
} from './routes/auth-google.ts';
import {
  handleCreateBridge,
  handleDeleteBridge,
  handleGetMe,
  handleListBridges,
  handleListRepos,
  handleSyncBridge,
} from './routes/bridges.ts';
import {
  GUIDE_PATH,
  handleGuidePage,
  handleRobotsTxt,
  handleSitemapXml,
} from './routes/guide.ts';
import {
  handleDashboardPage,
  handleLandingPage,
  handlePrivacyPage,
  handleTermsPage,
} from './routes/pages.ts';
import { handleGithubWebhook } from './routes/webhooks-github.ts';
import type { Env } from './types.ts';

function notFound(): Response {
  return new Response('Not found', { status: 404 });
}

export default {
  async fetch(request: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
    const url = new URL(request.url);
    const { pathname } = url;
    const method = request.method.toUpperCase();

    if (method === 'GET' && (pathname === '/favicon.svg' || pathname === '/icon.svg')) {
      return new Response(FAVICON_SVG, {
        headers: {
          'Content-Type': 'image/svg+xml; charset=utf-8',
          'Cache-Control': 'public, max-age=86400',
        },
      });
    }
    if (method === 'GET' && pathname === '/icon.png') {
      return new Response(getIconPngBytes(), {
        headers: {
          'Content-Type': 'image/png',
          'Cache-Control': 'public, max-age=86400',
        },
      });
    }
    if (method === 'GET' && pathname === '/favicon.ico') {
      return Response.redirect(`${url.origin}/favicon.svg`, 301);
    }

    if (method === 'GET' && pathname === '/api/health') {
      return new Response(JSON.stringify({ ok: true }), {
        headers: { 'Content-Type': 'application/json' },
      });
    }

    if (method === 'GET' && pathname === '/api/auth/github') {
      return handleGithubLogin(env);
    }
    if (method === 'GET' && pathname === '/api/auth/github/callback') {
      return handleGithubCallback(request, env);
    }
    if (method === 'POST' && pathname === '/api/auth/logout') {
      return handleLogout(env);
    }

    if (method === 'GET' && pathname === '/api/auth/google') {
      return handleGoogleConnect(request, env);
    }
    if (method === 'GET' && pathname === '/api/auth/google/callback') {
      return handleGoogleCallback(request, env);
    }
    if (method === 'POST' && pathname === '/api/auth/google/disconnect') {
      return handleGoogleDisconnect(request, env);
    }

    if (method === 'GET' && pathname === '/api/me') {
      return handleGetMe(request, env);
    }
    if (method === 'GET' && pathname === '/api/repos') {
      return handleListRepos(request, env);
    }
    if (method === 'GET' && pathname === '/api/bridges') {
      return handleListBridges(request, env);
    }
    if (method === 'POST' && pathname === '/api/bridges') {
      return handleCreateBridge(request, env);
    }

    const syncMatch = /^\/api\/bridges\/([^/]+)\/sync$/.exec(pathname);
    if (method === 'POST' && syncMatch) {
      return handleSyncBridge(request, env, decodeURIComponent(syncMatch[1]));
    }

    const bridgeMatch = /^\/api\/bridges\/([^/]+)$/.exec(pathname);
    if (method === 'DELETE' && bridgeMatch) {
      return handleDeleteBridge(request, env, decodeURIComponent(bridgeMatch[1]));
    }

    if (method === 'POST' && pathname === '/api/webhooks/github') {
      return handleGithubWebhook(request, env, ctx);
    }

    if (method === 'GET' && pathname === '/') {
      return handleLandingPage(request, env);
    }
    if (method === 'GET' && pathname === '/robots.txt') {
      return handleRobotsTxt(env);
    }
    if (method === 'GET' && pathname === '/sitemap.xml') {
      return handleSitemapXml(env);
    }
    if (method === 'GET' && pathname === GUIDE_PATH) {
      return handleGuidePage(env);
    }
    if (method === 'GET' && (pathname === '/guide' || pathname === '/guides')) {
      return Response.redirect(`${url.origin}${GUIDE_PATH}`, 301);
    }
    if (method === 'GET' && pathname === '/app') {
      return handleDashboardPage(request, env);
    }
    if (method === 'GET' && pathname === '/privacy') {
      return handlePrivacyPage(env);
    }
    if (method === 'GET' && pathname === '/terms') {
      return handleTermsPage(env);
    }

    return notFound();
  },
};
