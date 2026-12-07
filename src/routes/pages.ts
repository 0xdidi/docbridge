import { getUserById } from '../lib/db.ts';
import { LOGO_MARK_SVG } from '../lib/icon.ts';
import { readSessionUserId } from '../lib/session.ts';
import type { Env } from '../types.ts';

export const GUIDE_PATH = '/guides/sync-github-docs-to-google-docs-drive-notebooklm';
const DEFAULT_APP_URL = 'https://docbridge.greatanthony.com';

export interface SeoMeta {
  description?: string;
  canonicalUrl?: string;
  robots?: string;
  ogType?: 'website' | 'article';
  imageUrl?: string;
  publishedTime?: string;
  modifiedTime?: string;
  jsonLd?: Record<string, unknown>[];
}

export function normalizeAppUrl(appUrl?: string): string {
  return (appUrl || DEFAULT_APP_URL).replace(/\/+$/, '');
}

export function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function htmlResponse(body: string, status = 200, cacheControl?: string): Response {
  const headers: Record<string, string> = {
    'Content-Type': 'text/html; charset=utf-8',
  };
  if (cacheControl) {
    headers['Cache-Control'] = cacheControl;
  }
  return new Response(body, { status, headers });
}

function buildSeoHead(title: string, seo?: SeoMeta): string {
  const robots = seo?.robots ?? 'index, follow';
  let imageUrl = seo?.imageUrl;
  if (!imageUrl) {
    if (seo?.canonicalUrl) {
      try {
        imageUrl = `${new URL(seo.canonicalUrl).origin}/icon.png`;
      } catch {
        imageUrl = `${DEFAULT_APP_URL}/icon.png`;
      }
    } else {
      imageUrl = `${DEFAULT_APP_URL}/icon.png`;
    }
  }
  const ogType = seo?.ogType ?? 'website';
  const lines: string[] = [];

  if (seo?.description) {
    lines.push(`<meta name="description" content="${escapeHtml(seo.description)}" />`);
  }
  lines.push(`<meta name="robots" content="${escapeHtml(robots)}" />`);
  if (seo?.canonicalUrl) {
    lines.push(`<link rel="canonical" href="${escapeHtml(seo.canonicalUrl)}" />`);
  }

  lines.push(`<meta property="og:site_name" content="DocBridge" />`);
  lines.push(`<meta property="og:type" content="${escapeHtml(ogType)}" />`);
  lines.push(`<meta property="og:title" content="${escapeHtml(title)}" />`);
  if (seo?.description) {
    lines.push(`<meta property="og:description" content="${escapeHtml(seo.description)}" />`);
  }
  if (seo?.canonicalUrl) {
    lines.push(`<meta property="og:url" content="${escapeHtml(seo.canonicalUrl)}" />`);
  }
  lines.push(`<meta property="og:image" content="${escapeHtml(imageUrl)}" />`);

  if (ogType === 'article') {
    if (seo?.publishedTime) {
      lines.push(`<meta property="article:published_time" content="${escapeHtml(seo.publishedTime)}" />`);
    }
    if (seo?.modifiedTime) {
      lines.push(`<meta property="article:modified_time" content="${escapeHtml(seo.modifiedTime)}" />`);
    }
  }

  lines.push(`<meta name="twitter:card" content="summary" />`);
  lines.push(`<meta name="twitter:title" content="${escapeHtml(title)}" />`);
  if (seo?.description) {
    lines.push(`<meta name="twitter:description" content="${escapeHtml(seo.description)}" />`);
  }
  lines.push(`<meta name="twitter:image" content="${escapeHtml(imageUrl)}" />`);

  if (seo?.jsonLd) {
    for (const item of seo.jsonLd) {
      const json = JSON.stringify(item).replace(/<\//g, '<\\/');
      lines.push(`<script type="application/ld+json">${json}</script>`);
    }
  }

  return lines.join('\n  ');
}

export function layout(
  title: string,
  content: string,
  options?: string | { script?: string; seo?: SeoMeta },
): string {
  const script = typeof options === 'string' ? options : (options?.script ?? '');
  const seo = typeof options === 'string' ? undefined : options?.seo;
  const seoHead = buildSeoHead(title, seo);

  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>${escapeHtml(title)}</title>
  ${seoHead}
  <link rel="icon" type="image/svg+xml" href="/favicon.svg" />
  <link rel="apple-touch-icon" href="/icon.png" />
  <style>
    :root {
      --bg: #fafafa;
      --surface: #ffffff;
      --ink: #111315;
      --muted: #5a626a;
      --line: #e4e7eb;
      --accent: #0f52ba;
      --accent-ink: #ffffff;
      --ok: #137333;
      --err: #b3261e;
    }
    * { box-sizing: border-box; }
    body {
      margin: 0;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
      background: var(--bg);
      color: var(--ink);
      line-height: 1.55;
    }
    a { color: var(--accent); text-decoration: none; }
    a:hover { text-decoration: underline; }
    .wrap { max-width: 880px; margin: 0 auto; padding: 32px 20px 64px; }
    header {
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding-bottom: 24px;
      border-bottom: 1px solid var(--line);
      margin-bottom: 32px;
    }
    .brand {
      display: inline-flex;
      align-items: center;
      gap: 9px;
      font-weight: 700;
      font-size: 18px;
      color: var(--ink);
      letter-spacing: -0.02em;
    }
    .brand:hover { text-decoration: none; }
    nav { display: flex; gap: 16px; align-items: center; font-size: 14px; }
    h1 { font-size: 32px; line-height: 1.2; letter-spacing: -0.025em; margin: 0 0 12px; }
    h2 { font-size: 20px; margin: 28px 0 10px; letter-spacing: -0.015em; }
    h3 { font-size: 16px; margin: 18px 0 6px; }
    p { margin: 0 0 14px; color: var(--muted); }
    .lead { font-size: 17px; color: var(--ink); max-width: 660px; }
    .card {
      background: var(--surface);
      border: 1px solid var(--line);
      border-radius: 10px;
      padding: 20px;
      margin-bottom: 18px;
    }
    .row { display: flex; gap: 12px; flex-wrap: wrap; align-items: center; }
    .between { justify-content: space-between; }
    .btn {
      display: inline-flex;
      align-items: center;
      gap: 8px;
      background: var(--accent);
      color: var(--accent-ink);
      border: 0;
      border-radius: 8px;
      padding: 10px 16px;
      font-size: 14px;
      font-weight: 600;
      cursor: pointer;
    }
    .btn:hover { opacity: 0.92; text-decoration: none; }
    .btn.secondary {
      background: var(--surface);
      color: var(--ink);
      border: 1px solid var(--line);
    }
    .btn.danger { background: var(--surface); color: var(--err); border: 1px solid var(--line); }
    .btn:disabled { opacity: 0.55; cursor: not-allowed; }
    pre {
      background: #14171a;
      color: #f3f5f7;
      padding: 16px;
      border-radius: 8px;
      overflow-x: auto;
      font-size: 13px;
      line-height: 1.5;
    }
    code { font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 0.9em; }
    label { display: block; font-size: 13px; font-weight: 600; margin-bottom: 6px; }
    input, select {
      width: 100%;
      padding: 9px 11px;
      border: 1px solid var(--line);
      border-radius: 8px;
      font-size: 14px;
      background: var(--surface);
      color: var(--ink);
    }
    .grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); gap: 14px; }
    .badge {
      display: inline-block;
      padding: 2px 8px;
      border-radius: 999px;
      font-size: 12px;
      font-weight: 600;
      background: #eef2f6;
      color: var(--ink);
    }
    .badge.ok { background: #e6f4ea; color: var(--ok); }
    .badge.err { background: #fce8e6; color: var(--err); }
    .muted { color: var(--muted); font-size: 13px; }
    ul, ol { padding-left: 20px; color: var(--muted); }
    li { margin-bottom: 6px; }
    .meta-line { color: var(--muted); font-size: 13px; margin-bottom: 18px; }
    .toc {
      background: var(--surface);
      border: 1px solid var(--line);
      border-radius: 10px;
      padding: 16px 20px;
      margin: 20px 0 28px;
    }
    .toc strong { display: block; font-size: 13px; text-transform: uppercase; letter-spacing: 0.04em; color: var(--muted); margin-bottom: 8px; }
    .toc ul { margin: 0; list-style: none; padding-left: 0; display: grid; gap: 6px; }
    .toc li { margin: 0; }
    .callout {
      background: #f2f6fc;
      border-left: 3px solid var(--accent);
      padding: 14px 16px;
      border-radius: 0 8px 8px 0;
      margin: 18px 0;
      color: var(--ink);
    }
    .callout p { margin: 0; color: var(--ink); }
    article h2 { margin-top: 34px; padding-top: 12px; border-top: 1px solid var(--line); }
    article p, article li { color: #2b3137; }
    .table-wrap { overflow-x: auto; margin: 14px 0 18px; }
    table { width: 100%; border-collapse: collapse; background: var(--surface); border: 1px solid var(--line); font-size: 14px; }
    th, td { text-align: left; padding: 10px 12px; border-bottom: 1px solid var(--line); vertical-align: top; }
    th { background: #f4f6f8; font-weight: 600; color: var(--ink); }
    .faq-item { border-bottom: 1px solid var(--line); padding: 14px 0; }
    .faq-item:last-child { border-bottom: 0; padding-bottom: 0; }
    .faq-item h3 { margin: 0 0 6px; }
    .faq-item p { margin: 0; }
    footer {
      margin-top: 48px;
      padding-top: 20px;
      border-top: 1px solid var(--line);
      display: flex;
      gap: 18px;
      flex-wrap: wrap;
      font-size: 13px;
      color: var(--muted);
    }
  </style>
</head>
<body>
  <div class="wrap">
    <header>
      <a class="brand" href="/">${LOGO_MARK_SVG}<span>DocBridge</span></a>
      <nav>
        <a href="${GUIDE_PATH}">Guide</a>
        <a href="/app">Dashboard</a>
        <a href="https://github.com/0xdidi/docbridge" target="_blank" rel="noreferrer">GitHub</a>
        <a href="/privacy">Privacy</a>
        <a href="/terms">Terms</a>
      </nav>
    </header>
    ${content}
    <footer>
      <span>DocBridge — MIT Open Source</span>
      <a href="${GUIDE_PATH}">Setup Guide</a>
      <a href="/privacy">Privacy Policy</a>
      <a href="/terms">Terms of Service</a>
      <a href="https://github.com/0xdidi/docbridge" target="_blank" rel="noreferrer">Source on GitHub</a>
    </footer>
  </div>
  ${script ? `<script>${script}</script>` : ''}
</body>
</html>`;
}

export async function handleLandingPage(request: Request, env: Env): Promise<Response> {
  const baseUrl = normalizeAppUrl(env.APP_URL);
  const userId = await readSessionUserId(request, env.SESSION_SECRET);
  const ctaHref = userId ? '/app' : '/api/auth/github';
  const ctaLabel = userId ? 'Open dashboard' : 'Sign in with GitHub';

  const body = `
    <h1>Keep NotebookLM and Gemini synced with your GitHub docs</h1>
    <p class="lead">
      DocBridge connects your GitHub repository to native Google Docs — automatically grouping
      Markdown files by folder out of the box (or via an optional <code>.docbridge.json</code>) and
      updating each Doc in place on every push so NotebookLM's Drive auto-sync never breaks.
    </p>
    <div class="row" style="margin: 22px 0 32px;">
      <a class="btn" href="${ctaHref}">${ctaLabel}</a>
      <a class="btn secondary" href="${GUIDE_PATH}">Read the setup guide</a>
      <a class="btn secondary" href="https://github.com/0xdidi/docbridge" target="_blank" rel="noreferrer">View repository</a>
    </div>

    <div class="grid">
      <div class="card">
        <h3>1. Zero-config or custom groups</h3>
        <p>Works with no config at all (auto-grouped by top-level folder), minimal include/exclude globs, or explicit bundles.</p>
      </div>
      <div class="card">
        <h3>2. Minimal Drive permissions</h3>
        <p>Uses Google's <code>drive.file</code> scope — DocBridge only touches the folder and Docs it creates.</p>
      </div>
      <div class="card">
        <h3>3. In-place updates</h3>
        <p>Updates Docs via <code>documents.batchUpdate</code> on every push, preserving links and citations.</p>
      </div>
    </div>

    <h2>Optional .docbridge.json</h2>
    <p class="muted">No config file is required — omit <code>.docbridge.json</code> to auto-group Markdown files by folder, or add a manifest for custom globs and bundles:</p>
    <pre>{
  "version": 1,
  "folderName": "My Project Docs",
  "exclude": ["docs/archive/**"],
  "groups": [
    {
      "id": "architecture",
      "title": "01 - Architecture",
      "include": ["README.md", "docs/architecture/*.md"]
    },
    {
      "id": "api",
      "title": "02 - API Reference",
      "include": ["docs/api/**/*.md"]
    }
  ]
}</pre>
  `;

  const description =
    'Sync GitHub Markdown documentation to native Google Docs in Google Drive automatically on every push. Keep NotebookLM and Gemini sources up to date without breaking links.';

  return htmlResponse(
    layout('DocBridge — Sync GitHub Docs to Google Docs', body, {
      seo: {
        description,
        canonicalUrl: `${baseUrl}/`,
        ogType: 'website',
        jsonLd: [
          {
            '@context': 'https://schema.org',
            '@type': 'SoftwareApplication',
            name: 'DocBridge',
            description,
            applicationCategory: 'DeveloperApplication',
            operatingSystem: 'Web',
            url: baseUrl,
            license: 'https://opensource.org/licenses/MIT',
            offers: {
              '@type': 'Offer',
              price: '0',
              priceCurrency: 'USD',
            },
          },
        ],
      },
    }),
  );
}

export async function handleDashboardPage(request: Request, env: Env): Promise<Response> {
  const userId = await readSessionUserId(request, env.SESSION_SECRET);
  if (!userId) {
    return Response.redirect(`${env.APP_URL}/api/auth/github`, 302);
  }
  const user = await getUserById(env.DB, userId);
  if (!user) {
    return Response.redirect(`${env.APP_URL}/api/auth/github`, 302);
  }

  const content = `
    <div class="row between" style="margin-bottom: 18px;">
      <div>
        <h1 style="margin-bottom: 4px;">Dashboard</h1>
        <p class="muted" id="identity-line">Loading account...</p>
      </div>
      <button class="btn secondary" id="logout-btn" type="button">Sign out</button>
    </div>

    <div id="flash" class="card" style="display:none;"></div>

    <div class="grid">
      <div class="card">
        <h3>GitHub App</h3>
        <p class="muted">Grant read-only access to the repositories you want to sync (<code>.docbridge.json</code> is optional).</p>
        <a class="btn secondary" id="install-app-link" href="#">Install / manage GitHub App</a>
      </div>
      <div class="card">
        <h3>Google Drive</h3>
        <p class="muted" id="google-status">Checking connection...</p>
        <div class="row" id="google-actions"></div>
      </div>
    </div>

    <div class="card">
      <h2 style="margin-top: 0;">Create a bridge</h2>
      <form id="bridge-form">
        <div class="grid">
          <div>
            <label for="repo-select">Repository</label>
            <select id="repo-select" required>
              <option value="">Loading repositories...</option>
            </select>
          </div>
          <div>
            <label for="branch-input">Branch</label>
            <input id="branch-input" value="main" required />
          </div>
          <div>
            <label for="manifest-input">Manifest path (optional)</label>
            <input id="manifest-input" value=".docbridge.json" placeholder=".docbridge.json (auto-groups if absent)" />
          </div>
          <div>
            <label for="folder-input">Drive folder name (optional)</label>
            <input id="folder-input" placeholder="Uses manifest folderName by default" />
          </div>
        </div>
        <div style="margin-top: 14px;">
          <button class="btn" id="create-btn" type="submit">Create bridge</button>
        </div>
      </form>
    </div>

    <h2>Bridges</h2>
    <div id="bridges-list"><p class="muted">Loading bridges...</p></div>
  `;

  const script = `
    function esc(str) {
      return String(str ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
    }

    function showFlash(msg, isError) {
      var el = document.getElementById('flash');
      el.style.display = 'block';
      el.style.borderColor = isError ? 'var(--err)' : 'var(--ok)';
      el.textContent = msg;
    }

    var repoCatalog = [];

    async function loadMe() {
      var res = await fetch('/api/me');
      if (res.status === 401) { window.location.href = '/api/auth/github'; return; }
      var data = await res.json();
      document.getElementById('identity-line').textContent = 'Signed in as @' + data.user.login;
      document.getElementById('install-app-link').href = data.installUrl;

      var gStatus = document.getElementById('google-status');
      var gActions = document.getElementById('google-actions');
      if (data.google.connected) {
        gStatus.textContent = 'Connected as ' + data.google.email + ' (drive.file scope).';
        gActions.innerHTML = '<button class="btn danger" id="disconnect-google" type="button">Disconnect</button>';
        document.getElementById('disconnect-google').onclick = async function () {
          await fetch('/api/auth/google/disconnect', { method: 'POST' });
          await loadMe();
        };
      } else {
        gStatus.textContent = 'Not connected.';
        gActions.innerHTML = '<a class="btn" href="/api/auth/google">Connect Google Drive</a>';
      }
    }

    async function loadRepos() {
      var select = document.getElementById('repo-select');
      var res = await fetch('/api/repos');
      var data = await res.json();
      repoCatalog = [];
      var options = [];
      (data.installations || []).forEach(function (inst) {
        (inst.repos || []).forEach(function (repo) {
          var idx = repoCatalog.length;
          repoCatalog.push({
            installationId: inst.installationId,
            owner: repo.owner,
            name: repo.name,
            defaultBranch: repo.defaultBranch
          });
          options.push('<option value="' + idx + '">' + esc(repo.fullName) + '</option>');
        });
      });
      if (options.length === 0) {
        select.innerHTML = '<option value="">No repositories installed yet</option>';
      } else {
        select.innerHTML = options.join('');
        document.getElementById('branch-input').value = repoCatalog[0].defaultBranch || 'main';
      }
    }

    document.getElementById('repo-select').onchange = function (e) {
      var item = repoCatalog[Number(e.target.value)];
      if (item && item.defaultBranch) {
        document.getElementById('branch-input').value = item.defaultBranch;
      }
    };

    async function loadBridges() {
      var container = document.getElementById('bridges-list');
      var res = await fetch('/api/bridges');
      var data = await res.json();
      var bridges = data.bridges || [];
      if (bridges.length === 0) {
        container.innerHTML = '<div class="card"><p class="muted" style="margin:0;">No bridges configured yet.</p></div>';
        return;
      }

      container.innerHTML = bridges.map(function (b) {
        var statusClass = b.last_status === 'success' ? 'ok' : (b.last_status === 'error' ? 'err' : '');
        var badge = b.last_status ? '<span class="badge ' + statusClass + '">' + esc(b.last_status) + '</span>' : '<span class="badge">never synced</span>';
        var folderLink = b.drive_folder_id
          ? '<a href="https://drive.google.com/drive/folders/' + encodeURIComponent(b.drive_folder_id) + '" target="_blank" rel="noreferrer">Open Drive folder</a>'
          : '';
        var docsHtml = (b.docs || []).map(function (d) {
          return '<li><a href="https://docs.google.com/document/d/' + encodeURIComponent(d.external_doc_id) + '/edit" target="_blank" rel="noreferrer">' +
            esc(d.title) + '</a> <span class="muted">(' + d.file_count + ' files)</span></li>';
        }).join('');
        var errHtml = b.last_error ? '<p class="muted" style="color:var(--err);">Error: ' + esc(b.last_error) + '</p>' : '';

        return '<div class="card">' +
          '<div class="row between">' +
            '<div><strong>' + esc(b.repo_owner + '/' + b.repo_name) + '</strong> <code>' + esc(b.branch) + '</code> ' + badge + '</div>' +
            '<div class="row">' +
              folderLink +
              '<button class="btn" data-sync="' + esc(b.id) + '" type="button">Sync now</button>' +
              '<button class="btn danger" data-del="' + esc(b.id) + '" type="button">Delete</button>' +
            '</div>' +
          '</div>' +
          '<p class="muted" style="margin-top:6px;">Manifest: <code>' + esc(b.manifest_path) + '</code> (auto if absent) · Auto-syncs on push to <code>' + esc(b.branch) + '</code>' +
            (b.last_synced_at ? ' · Last synced ' + esc(b.last_synced_at) : '') + '</p>' +
          errHtml +
          (docsHtml ? '<ul>' + docsHtml + '</ul>' : '<p class="muted" style="margin:0;">No synced Google Docs yet. Click Sync now to create them.</p>') +
        '</div>';
      }).join('');

      container.querySelectorAll('[data-sync]').forEach(function (btn) {
        btn.onclick = async function () {
          var id = btn.getAttribute('data-sync');
          btn.disabled = true;
          btn.textContent = 'Syncing...';
          try {
            var summary = await runBridgeSync(id, function (left) {
              btn.textContent = 'Syncing (' + left + ' left)...';
            });
            showFlash('Sync complete (' + summary.totalSynced + ' updated).', false);
          } catch (err) {
            showFlash(err.message, true);
          } finally {
            btn.disabled = false;
            btn.textContent = 'Sync now';
            await loadBridges();
          }
        };
      });

      container.querySelectorAll('[data-del]').forEach(function (btn) {
        btn.onclick = async function () {
          var id = btn.getAttribute('data-del');
          if (!confirm('Remove this bridge? Existing Google Docs in Drive will not be deleted.')) return;
          await fetch('/api/bridges/' + encodeURIComponent(id), { method: 'DELETE' });
          await loadBridges();
        };
      });
    }

    async function runBridgeSync(id, onProgress) {
      var remaining = undefined;
      var totalSynced = 0;
      var totalSkipped = 0;
      while (true) {
        var res = await fetch('/api/bridges/' + encodeURIComponent(id) + '/sync', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(remaining ? { groupIds: remaining } : {})
        });
        var result = await res.json();
        if (!res.ok) throw new Error(result.error || 'Sync failed');
        totalSynced += (result.syncedGroups || []).length;
        totalSkipped += (result.skippedGroups || []).length;
        if (!result.remainingGroupIds || result.remainingGroupIds.length === 0) {
          return { totalSynced: totalSynced, totalSkipped: totalSkipped };
        }
        remaining = result.remainingGroupIds;
        if (onProgress) onProgress(remaining.length);
      }
    }

    document.getElementById('bridge-form').onsubmit = async function (e) {
      e.preventDefault();
      var idx = document.getElementById('repo-select').value;
      var item = repoCatalog[Number(idx)];
      if (!item) { showFlash('Select a repository first.', true); return; }
      var btn = document.getElementById('create-btn');
      var branch = document.getElementById('branch-input').value;
      btn.disabled = true;
      btn.textContent = 'Creating bridge...';
      try {
        var res = await fetch('/api/bridges', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            installationId: item.installationId,
            repoOwner: item.owner,
            repoName: item.name,
            branch: branch,
            manifestPath: document.getElementById('manifest-input').value,
            driveFolderName: document.getElementById('folder-input').value
          })
        });
        var data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Failed to create bridge');
        await loadBridges();
        showFlash('Bridge created. Running initial sync...', false);
        btn.textContent = 'Syncing...';
        var summary = await runBridgeSync(data.bridge.id, function (left) {
          btn.textContent = 'Syncing (' + left + ' left)...';
          showFlash('Bridge created. Syncing Google Docs (' + left + ' remaining)...', false);
        });
        showFlash('Initial sync complete (' + summary.totalSynced + ' docs created). Future pushes to ' + branch + ' sync automatically.', false);
        await loadBridges();
      } catch (err) {
        showFlash(err.message, true);
      } finally {
        btn.disabled = false;
        btn.textContent = 'Create bridge';
      }
    };

    document.getElementById('logout-btn').onclick = async function () {
      await fetch('/api/auth/logout', { method: 'POST' });
      window.location.href = '/';
    };

    (async function () {
      var params = new URLSearchParams(window.location.search);
      if (params.get('google') === 'connected') showFlash('Google Drive connected.', false);
      if (params.get('installation_id')) showFlash('GitHub App installed. Select a repository below.', false);
      if (params.get('error')) showFlash('Auth error: ' + params.get('error'), true);
      await loadMe();
      await Promise.all([loadRepos(), loadBridges()]);
    })();
  `;

  return htmlResponse(
    layout('DocBridge — Dashboard', content, {
      script,
      seo: {
        robots: 'noindex, nofollow',
      },
    }),
  );
}

export function handlePrivacyPage(env?: Env): Response {
  const baseUrl = normalizeAppUrl(env?.APP_URL);
  const body = `
    <h1>Privacy Policy</h1>
    <p class="muted">Last updated: December 7, 2026</p>

    <div class="card">
      <h2>1. Data We Access</h2>
      <ul>
        <li><strong>GitHub account & repositories:</strong> Your GitHub user ID, username, avatar URL, and read-only repository file contents for repositories you explicitly authorize via the DocBridge GitHub App.</li>
        <li><strong>Google Drive & Docs:</strong> Only the minimal <code>https://www.googleapis.com/auth/drive.file</code> scope alongside your Google email address. DocBridge can only access folders and Google Docs that DocBridge itself creates. It cannot read or modify unrelated files in your Google Drive.</li>
      </ul>

      <h2>2. How Data Is Stored</h2>
      <ul>
        <li>OAuth tokens and refresh tokens are encrypted at rest using AES-256-GCM before storage in Cloudflare D1.</li>
        <li>Document contents are streamed transiently during sync jobs to update your Google Docs and are not retained in DocBridge databases beyond metadata (titles, file counts, character counts, and SHA-256 content hashes).</li>
      </ul>

      <h2>3. Data Sharing & Limited Use</h2>
      <p>
        DocBridge does not sell, rent, or transfer user data or Google Workspace data to third parties,
        nor use it for advertising or model training. Data is transferred solely to the Google Drive
        and Google Docs APIs to perform the synchronization you configured.
      </p>

      <h2>4. Deletion</h2>
      <p>
        Disconnecting Google Drive or deleting a bridge immediately deletes the stored OAuth tokens
        or bridge metadata from DocBridge. Existing Google Docs remain safely in your Drive.
      </p>
    </div>
  `;
  return htmlResponse(
    layout('DocBridge — Privacy Policy', body, {
      seo: {
        description:
          'DocBridge Privacy Policy covering read-only GitHub App access, minimal Google Drive drive.file scope, AES-256-GCM token encryption, and data deletion.',
        canonicalUrl: `${baseUrl}/privacy`,
      },
    }),
  );
}

export function handleTermsPage(env?: Env): Response {
  const baseUrl = normalizeAppUrl(env?.APP_URL);
  const body = `
    <h1>Terms of Service</h1>
    <p class="muted">Last updated: December 7, 2026</p>

    <div class="card">
      <h2>1. Service Description</h2>
      <p>
        DocBridge is an open-source utility (MIT License) that synchronizes Markdown files from
        authorized GitHub repositories into native Google Docs in your Google Drive.
      </p>

      <h2>2. Your Responsibilities</h2>
      <ul>
        <li>You must have permission to access and sync any GitHub repository you connect to DocBridge.</li>
        <li>You are responsible for managing sharing permissions on the Google Docs created in your Drive.</li>
        <li>Do not use DocBridge to abuse GitHub or Google API quotas or distribute unlawful content.</li>
      </ul>

      <h2>3. Availability & Warranty</h2>
      <p>
        The hosted service at <code>docbridge.greatanthony.com</code> is provided "as is" without
        warranties of any kind. Source code is publicly available under the MIT License for self-hosting.
      </p>
    </div>
  `;
  return htmlResponse(
    layout('DocBridge — Terms of Service', body, {
      seo: {
        description:
          'DocBridge Terms of Service for syncing GitHub Markdown repositories to native Google Docs under the MIT License.',
        canonicalUrl: `${baseUrl}/terms`,
      },
    }),
  );
}
