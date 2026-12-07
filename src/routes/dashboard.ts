import { getUserById } from '../lib/db.ts';
import { LOGO_MARK_SVG } from '../lib/icon.ts';
import { readSessionUserId } from '../lib/session.ts';
import type { Env } from '../types.ts';
import {
  BASE_STYLES,
  DASHBOARD_STYLES,
  GOOGLE_FONTS_LINK,
  THEME_INIT_SCRIPT,
  THEME_TOGGLE_ICON,
  THEME_TOGGLE_SCRIPT,
} from './styles.ts';

const GUIDE_PATH = '/guides/sync-github-docs-to-google-docs-drive-notebooklm';

export async function handleDashboardPage(request: Request, env: Env): Promise<Response> {
  const userId = await readSessionUserId(request, env.SESSION_SECRET);
  if (!userId) {
    return Response.redirect(`${env.APP_URL}/api/auth/github`, 302);
  }
  const user = await getUserById(env.DB, userId);
  if (!user) {
    return Response.redirect(`${env.APP_URL}/api/auth/github`, 302);
  }

  const html = `<!doctype html>
<html lang="en" class="dark">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />
  <title>DocBridge — Dashboard</title>
  <meta name="robots" content="noindex, nofollow" />
  <link rel="icon" type="image/svg+xml" href="/favicon.svg" />
  <link rel="apple-touch-icon" href="/icon.png" />
  ${GOOGLE_FONTS_LINK}
  <script>${THEME_INIT_SCRIPT}</script>
  <style>${BASE_STYLES}\n${DASHBOARD_STYLES}</style>
</head>
<body>
  <div class="app-shell">
    <aside class="sidebar">
      <div class="sidebar-top">
        <div class="sidebar-brand">
          <a class="brand" href="/">${LOGO_MARK_SVG}<span>DocBridge</span></a>
        </div>
        <nav class="side-nav" aria-label="Dashboard sections">
          <button class="nav-item active" type="button" data-view="bridges">
            <span class="nav-item-main">
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/></svg>
              <span>Bridges</span>
            </span>
            <span class="nav-count tabular-nums" id="nav-bridges-count">0</span>
          </button>
          <button class="nav-item" type="button" data-view="activity">
            <span class="nav-item-main">
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="22 12 18 12 15 21 9 3 6 12 2 12"/></svg>
              <span>Activity</span>
            </span>
            <span class="nav-count tabular-nums" id="nav-runs-count">0</span>
          </button>
          <button class="nav-item" type="button" data-view="connections">
            <span class="nav-item-main">
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/></svg>
              <span>Connections</span>
            </span>
          </button>
        </nav>
      </div>

      <div class="sidebar-bottom">
        <div class="conn-strip">
          <div class="conn-pill">
            <span>GitHub App</span>
            <span class="badge" id="side-github-badge"><span class="dot"></span><span>…</span></span>
          </div>
          <div class="conn-pill">
            <span>Google Drive</span>
            <span class="badge" id="side-google-badge"><span class="dot"></span><span>…</span></span>
          </div>
        </div>
        <div class="row between" style="padding: 0 4px;">
          <a class="muted" href="${GUIDE_PATH}">Setup guide</a>
          <button class="icon-btn" type="button" data-theme-toggle aria-label="Switch theme">${THEME_TOGGLE_ICON}</button>
        </div>
        <div class="user-row">
          <div class="user-info">
            <span id="avatar-slot"></span>
            <span class="user-login" id="identity-line">@…</span>
          </div>
          <button class="btn ghost sm" id="logout-btn" type="button" title="Sign out">Sign out</button>
        </div>
      </div>
    </aside>

    <main class="app-main">
      <div class="topbar">
        <div>
          <h1 id="view-title">Bridges</h1>
          <p id="view-subtitle">GitHub repositories synced to native Google Docs</p>
        </div>
        <div class="row">
          <button class="btn" id="open-new-bridge-btn" type="button">+ New bridge</button>
        </div>
      </div>

      <div class="workspace">
        <div id="setup-banner" class="setup-banner" style="display:none;"></div>

        <section id="view-bridges" class="view-panel active">
          <div class="metrics-strip">
            <div class="metric-cell">
              <div class="stat-label">Active bridges</div>
              <div class="stat-val" id="stat-bridges">—</div>
            </div>
            <div class="metric-cell">
              <div class="stat-label">Synced Google Docs</div>
              <div class="stat-val" id="stat-docs">—</div>
            </div>
            <div class="metric-cell">
              <div class="stat-label">Last sync</div>
              <div class="stat-val sm" id="stat-last-sync">—</div>
            </div>
          </div>
          <div id="bridges-list"><p class="muted">Loading bridges…</p></div>
        </section>

        <section id="view-activity" class="view-panel">
          <div id="activity-list"><p class="muted">Loading sync history…</p></div>
        </section>

        <section id="view-connections" class="view-panel">
          <div class="grid">
            <div class="card">
              <div class="row between" style="margin-bottom: 8px;">
                <h3 style="margin:0;">GitHub App</h3>
                <span class="badge" id="conn-github-badge">Checking…</span>
              </div>
              <p class="muted" id="conn-github-desc">Grant read-only Contents &amp; Metadata access to repositories you want to sync.</p>
              <div id="conn-repos-preview" class="muted" style="margin-bottom: 14px;"></div>
              <a class="btn secondary sm" id="install-app-link" href="#">Install / manage GitHub App</a>
            </div>

            <div class="card">
              <div class="row between" style="margin-bottom: 8px;">
                <h3 style="margin:0;">Google Drive</h3>
                <span class="badge" id="conn-google-badge">Checking…</span>
              </div>
              <p class="muted" id="google-status">Checking connection…</p>
              <div class="row" id="google-actions" style="margin-top: 14px;"></div>
            </div>
          </div>
        </section>
      </div>
    </main>
  </div>

  <div class="modal-backdrop" id="new-bridge-modal" role="dialog" aria-modal="true" aria-labelledby="modal-title">
    <div class="modal-card">
      <div class="modal-head">
        <h2 id="modal-title">New bridge</h2>
        <button class="icon-btn" id="close-modal-btn" type="button" aria-label="Close modal">
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M18 6 6 18M6 6l12 12"/></svg>
        </button>
      </div>
      <form id="bridge-form" class="form-grid">
        <div>
          <label for="repo-select">Repository</label>
          <select id="repo-select" required>
            <option value="">Loading repositories…</option>
          </select>
        </div>
        <div class="form-row-2">
          <div>
            <label for="branch-input">Branch</label>
            <input id="branch-input" value="main" required />
          </div>
          <div>
            <label for="manifest-input">Manifest path (optional)</label>
            <input id="manifest-input" value=".docbridge.json" placeholder="Auto-groups if absent" />
          </div>
        </div>
        <div>
          <label for="folder-input">Google Drive folder name (optional)</label>
          <input id="folder-input" placeholder="Defaults to repo or manifest folderName" />
        </div>
        <p class="muted" style="margin:0;">No <code>.docbridge.json</code> needed — DocBridge auto-groups Markdown files by top-level folder and runs the first sync immediately.</p>
        <div class="modal-foot">
          <button class="btn secondary" id="cancel-modal-btn" type="button">Cancel</button>
          <button class="btn" id="create-btn" type="submit">Create &amp; sync bridge</button>
        </div>
      </form>
    </div>
  </div>

  <div class="toast" id="toast" role="status" aria-live="polite">
    <span class="dot" id="toast-dot"></span>
    <span id="toast-msg" style="flex:1;"></span>
    <button class="btn ghost sm" id="toast-close" type="button" aria-label="Dismiss">Dismiss</button>
  </div>

  <script>${THEME_TOGGLE_SCRIPT}</script>
  <script>
    function esc(str) {
      return String(str ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
    }

    function fmtChars(n) {
      var num = Number(n || 0);
      if (num >= 1000000) return (num / 1000000).toFixed(2) + 'M';
      if (num >= 1000) return (num / 1000).toFixed(1) + 'k';
      return String(num);
    }

    function fmtTime(iso) {
      if (!iso) return 'Never';
      var d = new Date(iso);
      if (isNaN(d.getTime())) return String(iso);
      var diffSec = Math.floor((Date.now() - d.getTime()) / 1000);
      if (diffSec < 60 && diffSec >= -5) return 'Just now';
      if (diffSec < 3600 && diffSec > 0) return Math.floor(diffSec / 60) + 'm ago';
      if (diffSec < 86400 && diffSec > 0) return Math.floor(diffSec / 3600) + 'h ago';
      if (diffSec < 604800 && diffSec > 0) return Math.floor(diffSec / 86400) + 'd ago';
      return d.toISOString().slice(0, 10);
    }

    var toastTimer = null;
    function showToast(msg, tone) {
      var toast = document.getElementById('toast');
      var dot = document.getElementById('toast-dot');
      document.getElementById('toast-msg').textContent = msg;
      dot.className = 'dot ' + (tone === 'err' ? 'err' : tone === 'warn' ? 'warn' : 'ok');
      toast.classList.add('show');
      if (toastTimer) clearTimeout(toastTimer);
      toastTimer = setTimeout(function () { toast.classList.remove('show'); }, 6000);
    }
    document.getElementById('toast-close').onclick = function () {
      document.getElementById('toast').classList.remove('show');
    };

    var viewMeta = {
      bridges: { title: 'Bridges', subtitle: 'GitHub repositories synced to native Google Docs' },
      activity: { title: 'Activity', subtitle: 'Recent webhook and manual sync runs across all bridges' },
      connections: { title: 'Connections', subtitle: 'GitHub App repositories and Google Drive drive.file authorization' }
    };

    function setView(viewName) {
      document.querySelectorAll('.nav-item[data-view]').forEach(function (btn) {
        btn.classList.toggle('active', btn.getAttribute('data-view') === viewName);
      });
      document.querySelectorAll('.view-panel').forEach(function (panel) {
        panel.classList.toggle('active', panel.id === 'view-' + viewName);
      });
      var meta = viewMeta[viewName] || viewMeta.bridges;
      document.getElementById('view-title').textContent = meta.title;
      document.getElementById('view-subtitle').textContent = meta.subtitle;
    }

    document.querySelectorAll('.nav-item[data-view]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        setView(btn.getAttribute('data-view'));
      });
    });

    var repoCatalog = [];
    var meData = null;
    var bridgesData = [];
    var isCreatingBridge = false;

    function openModal() {
      document.getElementById('new-bridge-modal').classList.add('open');
      setTimeout(function () { document.getElementById('repo-select').focus({ preventScroll: true }); }, 20);
    }

    function closeModal() {
      if (isCreatingBridge) return;
      document.getElementById('new-bridge-modal').classList.remove('open');
    }

    document.getElementById('open-new-bridge-btn').onclick = openModal;
    document.getElementById('close-modal-btn').onclick = closeModal;
    document.getElementById('cancel-modal-btn').onclick = closeModal;
    document.getElementById('new-bridge-modal').addEventListener('click', function (e) {
      if (e.target === this) closeModal();
    });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') closeModal();
    });

    function renderSetupBanner() {
      var banner = document.getElementById('setup-banner');
      if (!meData) { banner.style.display = 'none'; return; }
      var googleOk = Boolean(meData.google && meData.google.connected);
      var reposOk = repoCatalog.length > 0;
      if (googleOk && reposOk) {
        banner.style.display = 'none';
        return;
      }
      var steps = [];
      if (!reposOk) {
        steps.push('<a class="btn secondary sm" href="' + esc(meData.installUrl) + '">1. Install GitHub App</a>');
      }
      if (!googleOk) {
        steps.push('<a class="btn sm" href="/api/auth/google">' + (reposOk ? 'Connect Google Drive' : '2. Connect Google Drive') + '</a>');
      }
      banner.style.display = 'flex';
      banner.innerHTML =
        '<div><strong>Finish setup to start syncing</strong><p class="muted" style="margin:2px 0 0;">Authorize read-only GitHub repositories and Google Drive (<code>drive.file</code> scope).</p></div>' +
        '<div class="row">' + steps.join('') + '</div>';
    }

    async function loadMe() {
      var res = await fetch('/api/me');
      if (res.status === 401) { window.location.href = '/api/auth/github'; return; }
      meData = await res.json();

      document.getElementById('identity-line').textContent = '@' + meData.user.login;
      var slot = document.getElementById('avatar-slot');
      var avatarUrl = meData.user.avatarUrl;
      if (typeof avatarUrl === 'string' && avatarUrl.indexOf('https://') === 0) {
        slot.innerHTML = '<img class="avatar" width="24" height="24" src="' + esc(avatarUrl) + '" alt="" />';
      } else {
        slot.innerHTML = '<span class="avatar avatar-fallback">' + esc((meData.user.login || '?').slice(0, 1).toUpperCase()) + '</span>';
      }

      document.getElementById('install-app-link').href = meData.installUrl;

      var gStatus = document.getElementById('google-status');
      var gActions = document.getElementById('google-actions');
      var connGBadge = document.getElementById('conn-google-badge');
      var sideGBadge = document.getElementById('side-google-badge');

      if (meData.google && meData.google.connected) {
        gStatus.textContent = 'Connected as ' + meData.google.email + '. Scoped strictly to drive.file — DocBridge can only access the folder and Google Docs it creates.';
        gActions.innerHTML = '<button class="btn danger sm" id="disconnect-google" type="button">Disconnect</button>';
        connGBadge.className = 'badge ok';
        connGBadge.innerHTML = '<span class="dot ok"></span><span>Connected</span>';
        sideGBadge.className = 'badge ok';
        sideGBadge.innerHTML = '<span class="dot ok"></span><span>Ready</span>';
        document.getElementById('disconnect-google').onclick = async function () {
          await fetch('/api/auth/google/disconnect', { method: 'POST' });
          await loadMe();
          showToast('Google Drive disconnected.', 'warn');
        };
      } else {
        gStatus.textContent = 'Not connected yet. Connect Google Drive so DocBridge can create and update native Google Docs.';
        gActions.innerHTML = '<a class="btn sm" href="/api/auth/google">Connect Google Drive</a>';
        connGBadge.className = 'badge warn';
        connGBadge.innerHTML = '<span class="dot warn"></span><span>Not connected</span>';
        sideGBadge.className = 'badge warn';
        sideGBadge.innerHTML = '<span class="dot warn"></span><span>Connect</span>';
      }
      renderSetupBanner();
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
            fullName: repo.fullName,
            defaultBranch: repo.defaultBranch
          });
          options.push('<option value="' + idx + '">' + esc(repo.fullName) + '</option>');
        });
      });

      var connGhBadge = document.getElementById('conn-github-badge');
      var sideGhBadge = document.getElementById('side-github-badge');
      var preview = document.getElementById('conn-repos-preview');

      if (options.length === 0) {
        select.innerHTML = '<option value="">No repositories installed yet</option>';
        connGhBadge.className = 'badge warn';
        connGhBadge.innerHTML = '<span class="dot warn"></span><span>No repos</span>';
        sideGhBadge.className = 'badge warn';
        sideGhBadge.innerHTML = '<span class="dot warn"></span><span>0 repos</span>';
        preview.textContent = 'No repositories authorized yet.';
      } else {
        select.innerHTML = options.join('');
        document.getElementById('branch-input').value = repoCatalog[0].defaultBranch || 'main';
        connGhBadge.className = 'badge ok';
        connGhBadge.innerHTML = '<span class="dot ok"></span><span>' + repoCatalog.length + ' repo' + (repoCatalog.length === 1 ? '' : 's') + '</span>';
        sideGhBadge.className = 'badge ok';
        sideGhBadge.innerHTML = '<span class="dot ok"></span><span>' + repoCatalog.length + ' repo' + (repoCatalog.length === 1 ? '' : 's') + '</span>';
        preview.innerHTML = 'Authorized: ' + repoCatalog.slice(0, 6).map(function (r) {
          return '<code>' + esc(r.fullName) + '</code>';
        }).join(' ') + (repoCatalog.length > 6 ? ' +' + (repoCatalog.length - 6) + ' more' : '');
      }
      renderSetupBanner();
    }

    document.getElementById('repo-select').onchange = function (e) {
      var item = repoCatalog[Number(e.target.value)];
      if (item && item.defaultBranch) {
        document.getElementById('branch-input').value = item.defaultBranch;
      }
    };

    function statusBadgeHtml(status) {
      if (status === 'success') return '<span class="badge ok"><span class="dot ok"></span><span>Synced</span></span>';
      if (status === 'error') return '<span class="badge err"><span class="dot err"></span><span>Error</span></span>';
      if (status === 'partial' || status === 'running') return '<span class="badge warn"><span class="dot warn"></span><span>' + esc(status) + '</span></span>';
      return '<span class="badge"><span class="dot"></span><span>Pending</span></span>';
    }

    function renderActivity() {
      var container = document.getElementById('activity-list');
      var runs = [];
      bridgesData.forEach(function (b) {
        (b.runs || []).forEach(function (r) {
          runs.push({
            repo: b.repo_owner + '/' + b.repo_name,
            branch: b.branch,
            trigger: r.trigger,
            commit_sha: r.commit_sha,
            status: r.status,
            groups_synced: r.groups_synced,
            groups_total: r.groups_total,
            error: r.error,
            started_at: r.started_at
          });
        });
      });

      runs.sort(function (a, b) {
        return String(b.started_at || '').localeCompare(String(a.started_at || ''));
      });
      document.getElementById('nav-runs-count').textContent = String(runs.length);

      if (runs.length === 0) {
        container.innerHTML =
          '<div class="empty-state"><h3>No sync activity yet</h3><p>Sync runs appear here automatically whenever a bridge completes its initial sync or receives a GitHub push.</p></div>';
        return;
      }

      var rowsHtml = runs.map(function (r) {
        var sha = r.commit_sha ? '<code>' + esc(String(r.commit_sha).slice(0, 7)) + '</code>' : '<span class="muted">—</span>';
        var errLine = r.error ? '<div class="muted" style="color:var(--err);font-size:12px;margin-top:3px;">' + esc(r.error) + '</div>' : '';
        return '<tr>' +
          '<td><strong>' + esc(r.repo) + '</strong> <code>' + esc(r.branch) + '</code>' + errLine + '</td>' +
          '<td><span class="badge">' + esc(r.trigger) + '</span></td>' +
          '<td>' + sha + '</td>' +
          '<td class="mono col-num">' + esc(r.groups_synced + '/' + r.groups_total) + '</td>' +
          '<td>' + statusBadgeHtml(r.status) + '</td>' +
          '<td class="muted col-num">' + esc(fmtTime(r.started_at)) + '</td>' +
        '</tr>';
      }).join('');

      container.innerHTML =
        '<div class="table-wrap" style="margin:0;">' +
          '<table><thead><tr><th>Repository</th><th>Trigger</th><th>Commit</th><th class="col-num">Groups</th><th>Status</th><th class="col-num">Started</th></tr></thead>' +
          '<tbody>' + rowsHtml + '</tbody></table>' +
        '</div>';
    }

    async function loadBridges() {
      var container = document.getElementById('bridges-list');
      var res = await fetch('/api/bridges');
      var data = await res.json();
      bridgesData = data.bridges || [];

      var totalDocs = 0;
      var latestSync = null;
      bridgesData.forEach(function (b) {
        totalDocs += (b.docs || []).length;
        if (b.last_synced_at && (!latestSync || b.last_synced_at > latestSync)) {
          latestSync = b.last_synced_at;
        }
      });

      document.getElementById('nav-bridges-count').textContent = String(bridgesData.length);
      document.getElementById('stat-bridges').textContent = String(bridgesData.length);
      document.getElementById('stat-docs').textContent = String(totalDocs);
      document.getElementById('stat-last-sync').textContent = fmtTime(latestSync);

      renderActivity();

      if (bridgesData.length === 0) {
        container.innerHTML =
          '<div class="empty-state">' +
            '<h3>No bridges configured</h3>' +
            '<p>Connect a GitHub repository to generate native Google Docs in Drive and keep them synced on every push.</p>' +
            '<button class="btn" id="empty-create-btn" type="button">+ Create your first bridge</button>' +
          '</div>';
        document.getElementById('empty-create-btn').onclick = openModal;
        return;
      }

      container.innerHTML = bridgesData.map(function (b) {
        var folderLink = b.drive_folder_id
          ? '<a class="btn secondary sm" href="https://drive.google.com/drive/folders/' + encodeURIComponent(b.drive_folder_id) + '" target="_blank" rel="noreferrer">Open Drive</a>'
          : '';
        var errHtml = b.last_error ? '<div class="bridge-error">' + esc(b.last_error) + '</div>' : '';
        var shaBadge = b.last_synced_sha ? '<span>Last commit <code>' + esc(String(b.last_synced_sha).slice(0, 7)) + '</code></span>' : '';

        var docs = b.docs || [];
        var docsHtml = docs.length === 0
          ? '<p class="muted" style="margin: 0;">No synced Google Docs yet. Click Sync now to generate them.</p>'
          : '<table class="docs-table">' +
              '<thead><tr><th>Google Doc</th><th class="col-num">Files</th><th class="col-num">Size / 1.02M limit</th><th class="col-num">Updated</th><th></th></tr></thead>' +
              '<tbody>' +
                docs.map(function (d) {
                  var chars = Number(d.char_count || 0);
                  var pct = Math.min(100, Math.round((chars / 1020000) * 100));
                  var fillWidth = chars > 0 ? Math.max(pct, 3) : 0;
                  var capTone = pct >= 90 ? ' err' : pct >= 75 ? ' warn' : '';
                  var docUrl = 'https://docs.google.com/document/d/' + encodeURIComponent(d.external_doc_id) + '/edit';
                  return '<tr>' +
                    '<td><a class="link" style="font-weight:500;" href="' + docUrl + '" target="_blank" rel="noreferrer">' + esc(d.title) + '</a></td>' +
                    '<td class="mono col-num">' + esc(d.file_count) + '</td>' +
                    '<td class="mono col-num"><span class="cap-wrap" title="' + esc(pct + '% of 1.02M Google Docs character limit') + '"><span>' + esc(fmtChars(chars)) + '</span><span class="cap-bar"><span class="cap-fill' + capTone + '" style="width:' + fillWidth + '%;"></span></span></span></td>' +
                    '<td class="muted col-num">' + esc(fmtTime(d.last_synced_at)) + '</td>' +
                    '<td style="text-align:right;"><a class="btn ghost sm" href="' + docUrl + '" target="_blank" rel="noreferrer">Open</a></td>' +
                  '</tr>';
                }).join('') +
              '</tbody>' +
            '</table>';

        return '<div class="bridge-section">' +
          '<div class="bridge-head">' +
            '<div>' +
              '<div class="row" style="gap:8px;">' +
                '<span class="bridge-title">' + esc(b.repo_owner + '/' + b.repo_name) + '</span>' +
                '<code>' + esc(b.branch) + '</code>' +
                statusBadgeHtml(b.last_status) +
              '</div>' +
              '<div class="bridge-meta">' +
                '<span>Manifest: <code>' + esc(b.manifest_path) + '</code></span>' +
                (b.drive_folder_name ? '<span>Folder: <code>' + esc(b.drive_folder_name) + '</code></span>' : '') +
                shaBadge +
                '<span class="num">Synced ' + esc(fmtTime(b.last_synced_at)) + '</span>' +
              '</div>' +
            '</div>' +
            '<div class="bridge-actions">' +
              folderLink +
              '<button class="btn secondary sm" data-sync="' + esc(b.id) + '" type="button">Sync now</button>' +
              '<button class="btn danger sm" data-del="' + esc(b.id) + '" type="button">Delete</button>' +
            '</div>' +
          '</div>' +
          errHtml +
          docsHtml +
        '</div>';
      }).join('');

      container.querySelectorAll('[data-sync]').forEach(function (btn) {
        btn.onclick = async function () {
          var id = btn.getAttribute('data-sync');
          btn.disabled = true;
          btn.textContent = 'Syncing…';
          try {
            var summary = await runBridgeSync(id, function (left) {
              btn.textContent = 'Syncing (' + left + ' left)…';
            });
            showToast('Sync complete (' + summary.totalSynced + ' updated, ' + summary.totalSkipped + ' unchanged).', 'ok');
          } catch (err) {
            showToast(err.message, 'err');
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
          if (!confirm('Remove this bridge? Existing Google Docs in Drive will remain intact.')) return;
          await fetch('/api/bridges/' + encodeURIComponent(id), { method: 'DELETE' });
          await loadBridges();
          showToast('Bridge removed.', 'warn');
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
      if (!item) { showToast('Select an installed repository first.', 'err'); return; }

      var btn = document.getElementById('create-btn');
      var branch = document.getElementById('branch-input').value;
      isCreatingBridge = true;
      btn.disabled = true;
      btn.textContent = 'Creating bridge…';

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
        btn.textContent = 'Syncing docs…';
        showToast('Bridge created. Syncing Google Docs…', 'ok');

        var summary = await runBridgeSync(data.bridge.id, function (left) {
          btn.textContent = 'Syncing (' + left + ' left)…';
        });

        isCreatingBridge = false;
        closeModal();
        await loadBridges();
        showToast('Synced ' + summary.totalSynced + ' Google Docs. Pushes to ' + branch + ' now sync automatically.', 'ok');
      } catch (err) {
        showToast(err.message, 'err');
      } finally {
        isCreatingBridge = false;
        btn.disabled = false;
        btn.textContent = 'Create & sync bridge';
      }
    };

    document.getElementById('logout-btn').onclick = async function () {
      await fetch('/api/auth/logout', { method: 'POST' });
      window.location.href = '/';
    };

    (async function () {
      var params = new URLSearchParams(window.location.search);
      if (params.get('google') === 'connected') showToast('Google Drive connected.', 'ok');
      if (params.get('installation_id')) showToast('GitHub App installed. Select a repository to bridge.', 'ok');
      if (params.get('error')) showToast('Auth error: ' + params.get('error'), 'err');
      await loadMe();
      await Promise.all([loadRepos(), loadBridges()]);
    })();
  </script>
</body>
</html>`;

  return new Response(html, {
    status: 200,
    headers: { 'Content-Type': 'text/html; charset=utf-8' },
  });
}
