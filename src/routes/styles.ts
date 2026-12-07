export const GOOGLE_FONTS_LINK =
  '<link rel="preconnect" href="https://fonts.googleapis.com" />' +
  '<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />' +
  '<link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=JetBrains+Mono:wght@400;500;600&display=swap" rel="stylesheet" />';

export const THEME_INIT_SCRIPT = `(function(){try{if(localStorage.getItem('docbridge-theme')==='light'){document.documentElement.dataset.theme='light';}}catch(e){}})();`;

export const THEME_TOGGLE_SCRIPT = `(function(){
  function updateThemeButtons(){
    var isLight = document.documentElement.dataset.theme === 'light';
    document.querySelectorAll('[data-theme-toggle]').forEach(function(btn){
      btn.setAttribute('aria-label', isLight ? 'Switch to dark mode' : 'Switch to light mode');
      btn.setAttribute('title', isLight ? 'Switch to dark mode' : 'Switch to light mode');
      var label = btn.querySelector('[data-theme-label]');
      if (label) label.textContent = isLight ? 'Dark' : 'Light';
    });
  }
  window.__toggleTheme = function(){
    var isLight = document.documentElement.dataset.theme === 'light';
    if (isLight) {
      delete document.documentElement.dataset.theme;
      try { localStorage.setItem('docbridge-theme', 'dark'); } catch(e) {}
    } else {
      document.documentElement.dataset.theme = 'light';
      try { localStorage.setItem('docbridge-theme', 'light'); } catch(e) {}
    }
    updateThemeButtons();
  };
  document.querySelectorAll('[data-theme-toggle]').forEach(function(btn){
    btn.addEventListener('click', window.__toggleTheme);
  });
  updateThemeButtons();
})();`;

export const THEME_TOGGLE_ICON = `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41"/></svg>`;

export const BASE_STYLES = `
:root {
  color-scheme: dark;
  --bg: #09090b;
  --surface: #111113;
  --surface-2: #161619;
  --surface-hover: #1d1d21;
  --border: #222226;
  --border-strong: #323238;
  --ink: #f4f4f5;
  --ink-2: #d4d4d8;
  --muted: #8b8b94;
  --subtle: #63636c;
  --primary-bg: #f4f4f5;
  --primary-ink: #09090b;
  --primary-hover: #e4e4e7;
  --accent: #3b82f6;
  --accent-soft: rgba(59, 130, 246, 0.14);
  --ok: #4ade80;
  --ok-bg: rgba(34, 197, 94, 0.12);
  --ok-border: rgba(34, 197, 94, 0.25);
  --err: #f87171;
  --err-bg: rgba(239, 68, 68, 0.12);
  --err-border: rgba(239, 68, 68, 0.25);
  --warn: #fbbf24;
  --warn-bg: rgba(251, 191, 36, 0.12);
  --warn-border: rgba(251, 191, 36, 0.25);
  --code-bg: #0c0c0e;
  --font-sans: "Inter", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
  --font-mono: "JetBrains Mono", ui-monospace, SFMono-Regular, Menlo, monospace;
}

[data-theme="light"] {
  color-scheme: light;
  --bg: #f8f8fa;
  --surface: #ffffff;
  --surface-2: #fafafa;
  --surface-hover: #f2f2f5;
  --border: #e4e4e7;
  --border-strong: #d4d4d8;
  --ink: #09090b;
  --ink-2: #27272a;
  --muted: #52525b;
  --subtle: #71717a;
  --primary-bg: #09090b;
  --primary-ink: #fafafa;
  --primary-hover: #27272a;
  --accent: #0062ff;
  --accent-soft: rgba(0, 98, 255, 0.10);
  --ok: #15803d;
  --ok-bg: #ecfdf3;
  --ok-border: #bbf7d0;
  --err: #b91c1c;
  --err-bg: #fef2f2;
  --err-border: #fecaca;
  --warn: #a16207;
  --warn-bg: #fefce8;
  --warn-border: #fef08a;
  --code-bg: #f4f4f6;
}

* { box-sizing: border-box; }
html, body { margin: 0; padding: 0; }
body {
  font-family: var(--font-sans);
  background: var(--bg);
  color: var(--ink);
  font-size: 14px;
  line-height: 1.6;
  -webkit-font-smoothing: antialiased;
}
a { color: var(--ink); text-decoration: none; }
a:hover { text-decoration: underline; }
.link { color: var(--accent); }
.mono, code, pre { font-family: var(--font-mono); }
.num { font-variant-numeric: tabular-nums; }
code {
  font-size: 0.87em;
  background: var(--surface-2);
  border: 1px solid var(--border);
  border-radius: 5px;
  padding: 1px 5px;
  color: var(--ink);
}
pre {
  background: var(--code-bg);
  color: var(--ink-2);
  border: 1px solid var(--border);
  border-radius: 10px;
  padding: 16px;
  overflow-x: auto;
  font-size: 12.5px;
  line-height: 1.6;
  margin: 0 0 18px;
}

/* Site Chrome (Landing, Guide, Legal) */
.site-wrap { max-width: 1020px; margin: 0 auto; padding: 24px 20px 72px; }
.site-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  padding-bottom: 20px;
  border-bottom: 1px solid var(--border);
  margin-bottom: 44px;
}
.brand {
  display: inline-flex;
  align-items: center;
  gap: 10px;
  font-weight: 600;
  font-size: 15px;
  color: var(--ink);
  letter-spacing: -0.02em;
}
.brand:hover { text-decoration: none; opacity: 0.9; }
.site-nav { display: flex; align-items: center; gap: 18px; font-size: 13.5px; }
.site-nav a { color: var(--muted); transition: color 0.15s ease; }
.site-nav a:hover { color: var(--ink); text-decoration: none; }
.nav-actions { display: flex; align-items: center; gap: 8px; }

h1 { font-size: 38px; line-height: 1.12; letter-spacing: -0.035em; margin: 0 0 14px; font-weight: 600; }
h2 { font-size: 21px; line-height: 1.28; letter-spacing: -0.025em; margin: 36px 0 12px; font-weight: 600; }
h3 { font-size: 15px; line-height: 1.35; letter-spacing: -0.015em; margin: 16px 0 6px; font-weight: 600; }
p { margin: 0 0 14px; color: var(--muted); }
.lead { font-size: 16px; line-height: 1.6; color: var(--muted); max-width: 640px; }
.muted { color: var(--muted); font-size: 13px; }
.row { display: flex; gap: 10px; flex-wrap: wrap; align-items: center; }
.between { justify-content: space-between; }

.eyebrow {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  padding: 4px 10px;
  border-radius: 999px;
  border: 1px solid var(--border);
  background: var(--surface);
  color: var(--muted);
  font-size: 12px;
  font-family: var(--font-mono);
  margin-bottom: 18px;
}
.dot { width: 6px; height: 6px; border-radius: 50%; background: var(--muted); display: inline-block; flex-shrink: 0; }
.dot.ok { background: var(--ok); }
.dot.err { background: var(--err); }
.dot.warn { background: var(--warn); }

.btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 7px;
  background: var(--primary-bg);
  color: var(--primary-ink);
  border: 1px solid transparent;
  border-radius: 999px;
  padding: 8px 16px;
  font-size: 13px;
  font-weight: 500;
  font-family: inherit;
  cursor: pointer;
  white-space: nowrap;
  transition: background 0.15s ease, border-color 0.15s ease, opacity 0.15s ease;
}
.btn:hover { background: var(--primary-hover); text-decoration: none; }
.btn.secondary {
  background: var(--surface-2);
  color: var(--ink);
  border-color: var(--border);
}
.btn.secondary:hover { background: var(--surface-hover); border-color: var(--border-strong); }
.btn.ghost {
  background: transparent;
  color: var(--muted);
  border-color: transparent;
  padding: 6px 10px;
}
.btn.ghost:hover { background: var(--surface-hover); color: var(--ink); }
.btn.danger {
  background: transparent;
  color: var(--err);
  border-color: var(--border);
}
.btn.danger:hover { background: var(--err-bg); border-color: var(--err-border); }
.btn.sm { padding: 6px 12px; font-size: 12.5px; }
.btn:disabled { opacity: 0.45; cursor: not-allowed; }
.icon-btn {
  width: 32px;
  height: 32px;
  padding: 0;
  border-radius: 8px;
  background: transparent;
  border: 1px solid var(--border);
  color: var(--muted);
  display: inline-flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  transition: background 0.15s ease, color 0.15s ease;
}
.icon-btn:hover { background: var(--surface-hover); color: var(--ink); }

.card {
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: 12px;
  padding: 20px;
  margin-bottom: 16px;
}

.badge {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 3px 9px;
  border-radius: 999px;
  font-size: 12px;
  font-weight: 500;
  background: var(--surface-2);
  border: 1px solid var(--border);
  color: var(--muted);
  white-space: nowrap;
}
.badge.ok { background: var(--ok-bg); border-color: var(--ok-border); color: var(--ok); }
.badge.err { background: var(--err-bg); border-color: var(--err-border); color: var(--err); }
.badge.warn { background: var(--warn-bg); border-color: var(--warn-border); color: var(--warn); }

label { display: block; font-size: 12.5px; font-weight: 500; color: var(--ink-2); margin-bottom: 6px; }
input, select {
  width: 100%;
  padding: 8px 11px;
  border: 1px solid var(--border);
  border-radius: 8px;
  font-size: 13.5px;
  font-family: inherit;
  background: var(--surface-2);
  color: var(--ink);
  outline: none;
  transition: border-color 0.15s ease;
}
input:focus, select:focus { border-color: var(--border-strong); }

.grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(230px, 1fr)); gap: 14px; }
ul, ol { padding-left: 20px; color: var(--muted); }
li { margin-bottom: 7px; }

/* Landing Showcase */
.hero { padding: 12px 0 36px; max-width: 740px; }
.preview-frame {
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: 14px;
  overflow: hidden;
  margin: 12px 0 42px;
}
.preview-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 11px 16px;
  border-bottom: 1px solid var(--border);
  background: var(--surface-2);
  font-size: 12px;
}
.preview-grid {
  display: grid;
  grid-template-columns: 1fr 1.15fr;
}
.preview-pane { padding: 18px 20px; }
.preview-pane + .preview-pane { border-left: 1px solid var(--border); }
.pane-label {
  font-size: 11px;
  font-family: var(--font-mono);
  text-transform: uppercase;
  letter-spacing: 0.06em;
  color: var(--subtle);
  margin-bottom: 12px;
}
.tree-row, .doc-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding: 8px 10px;
  border-radius: 8px;
  font-size: 12.5px;
}
.tree-row { color: var(--ink-2); font-family: var(--font-mono); }
.tree-row.active { background: var(--surface-2); border: 1px solid var(--border); }
.doc-row {
  background: var(--surface-2);
  border: 1px solid var(--border);
  margin-bottom: 8px;
}
.doc-row:last-child { margin-bottom: 0; }
.doc-title { font-weight: 500; color: var(--ink); font-size: 13px; }

.bento-grid {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 14px;
  margin-bottom: 42px;
}
.bento-card {
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: 12px;
  padding: 20px;
}
.step-num {
  font-family: var(--font-mono);
  font-size: 11.5px;
  color: var(--subtle);
  margin-bottom: 10px;
}
.bento-card h3 { margin: 0 0 8px; font-size: 15px; }
.bento-card p { margin: 0; font-size: 13.5px; }

.tabs { display: inline-flex; gap: 4px; padding: 3px; background: var(--surface-2); border: 1px solid var(--border); border-radius: 9px; margin-bottom: 14px; }
.tab-btn {
  background: transparent;
  border: 0;
  color: var(--muted);
  font-family: inherit;
  font-size: 12.5px;
  font-weight: 500;
  padding: 6px 12px;
  border-radius: 6px;
  cursor: pointer;
}
.tab-btn.active { background: var(--surface); color: var(--ink); border: 1px solid var(--border); }
.tab-panel { display: none; }
.tab-panel.active { display: block; }

/* Article / Guide & Legal */
.meta-line { color: var(--subtle); font-size: 12.5px; font-family: var(--font-mono); margin-bottom: 12px; }
.toc {
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: 12px;
  padding: 16px 20px;
  margin: 22px 0 30px;
}
.toc strong { display: block; font-size: 11.5px; font-family: var(--font-mono); text-transform: uppercase; letter-spacing: 0.06em; color: var(--subtle); margin-bottom: 10px; }
.toc ul { margin: 0; list-style: none; padding-left: 0; display: grid; gap: 6px; }
.toc li { margin: 0; }
.toc a { color: var(--ink-2); font-size: 13.5px; }
.toc a:hover { color: var(--accent); }
.callout {
  background: var(--surface-2);
  border-left: 3px solid var(--accent);
  padding: 14px 16px;
  border-radius: 0 10px 10px 0;
  margin: 18px 0;
}
.callout p { margin: 0; color: var(--ink-2); }
article { max-width: 760px; }
article h2 { margin-top: 38px; padding-top: 16px; border-top: 1px solid var(--border); }
article p, article li { color: var(--ink-2); }
article a { color: var(--accent); }
.table-wrap { overflow-x: auto; margin: 14px 0 20px; border: 1px solid var(--border); border-radius: 10px; }
table { width: 100%; border-collapse: collapse; background: var(--surface); font-size: 13.5px; }
th, td { text-align: left; padding: 10px 14px; border-bottom: 1px solid var(--border); vertical-align: top; }
tr:last-child td { border-bottom: 0; }
th { background: var(--surface-2); font-weight: 500; font-size: 12px; color: var(--muted); }
.faq-item { border-bottom: 1px solid var(--border); padding: 16px 0; }
.faq-item:first-child { padding-top: 2px; }
.faq-item:last-child { border-bottom: 0; padding-bottom: 2px; }
.faq-item h3 { margin: 0 0 6px; }
.faq-item p { margin: 0; }

.site-footer {
  margin-top: 64px;
  padding-top: 22px;
  border-top: 1px solid var(--border);
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 16px;
  flex-wrap: wrap;
  font-size: 12.5px;
  color: var(--subtle);
}
.footer-links { display: flex; gap: 18px; flex-wrap: wrap; }
.site-footer a { color: var(--muted); }
.site-footer a:hover { color: var(--ink); }

@media (max-width: 780px) {
  h1 { font-size: 30px; }
  .preview-grid { grid-template-columns: 1fr; }
  .preview-pane + .preview-pane { border-left: 0; border-top: 1px solid var(--border); }
  .bento-grid { grid-template-columns: 1fr; }
  .site-nav { display: none; }
}
`;

export const DASHBOARD_STYLES = `
.app-shell {
  display: grid;
  grid-template-columns: 238px 1fr;
  min-height: 100vh;
  background: var(--bg);
}
.sidebar {
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  padding: 18px 14px;
  position: sticky;
  top: 0;
  height: 100vh;
}
.sidebar-top { display: flex; flex-direction: column; gap: 20px; }
.sidebar-brand { padding: 4px 8px; }
.side-nav { display: flex; flex-direction: column; gap: 2px; }
.nav-item {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  width: 100%;
  padding: 8px 10px;
  border-radius: 8px;
  border: 0;
  background: transparent;
  color: var(--muted);
  font-family: inherit;
  font-size: 13.5px;
  font-weight: 500;
  cursor: pointer;
  text-align: left;
  transition: background 0.12s ease, color 0.12s ease;
}
.nav-item-main { display: inline-flex; align-items: center; gap: 9px; }
.nav-item:hover { background: var(--surface-hover); color: var(--ink); }
.nav-item.active { background: var(--surface-2); color: var(--ink); border: 1px solid var(--border); padding: 7px 9px; }
.nav-count {
  font-family: var(--font-mono);
  font-size: 11px;
  color: var(--subtle);
  font-variant-numeric: tabular-nums;
}

.sidebar-bottom { display: flex; flex-direction: column; gap: 12px; padding-top: 12px; border-top: 1px solid var(--border); }
.conn-strip { display: flex; flex-direction: column; gap: 6px; padding: 0 6px; }
.conn-pill { display: flex; align-items: center; justify-content: space-between; font-size: 12px; color: var(--muted); }
.user-card {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 8px;
  border-radius: 10px;
  background: var(--surface);
  border: 1px solid var(--border);
}
.user-info { display: flex; align-items: center; gap: 8px; min-width: 0; }
.avatar {
  width: 24px;
  height: 24px;
  border-radius: 999px;
  border: 1px solid var(--border);
  object-fit: cover;
  flex-shrink: 0;
  background: var(--surface-2);
}
.user-login {
  font-size: 12.5px;
  font-weight: 500;
  color: var(--ink);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.app-main {
  margin: 10px 10px 10px 0;
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: 16px;
  display: flex;
  flex-direction: column;
  min-width: 0;
}
.topbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  padding: 20px 28px;
  border-bottom: 1px solid var(--border);
}
.topbar h1 { font-size: 18px; margin: 0 0 2px; font-weight: 600; letter-spacing: -0.02em; }
.topbar p { margin: 0; font-size: 12.5px; color: var(--muted); }
.workspace { padding: 24px 28px 40px; max-width: 1020px; width: 100%; }

.stats-row {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 12px;
  margin-bottom: 22px;
}
.stat-card {
  background: var(--surface-2);
  border: 1px solid var(--border);
  border-radius: 10px;
  padding: 14px 16px;
}
.stat-label { font-size: 12px; color: var(--muted); margin-bottom: 6px; }
.stat-val { font-size: 22px; font-weight: 600; letter-spacing: -0.02em; color: var(--ink); font-variant-numeric: tabular-nums; }

.setup-banner {
  background: var(--surface-2);
  border: 1px solid var(--border-strong);
  border-radius: 12px;
  padding: 18px 20px;
  margin-bottom: 20px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  flex-wrap: wrap;
}

.bridge-card {
  background: var(--surface-2);
  border: 1px solid var(--border);
  border-radius: 12px;
  overflow: hidden;
  margin-bottom: 16px;
}
.bridge-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 14px;
  padding: 16px 18px;
  border-bottom: 1px solid var(--border);
  flex-wrap: wrap;
}
.bridge-title { font-size: 15px; font-weight: 600; color: var(--ink); letter-spacing: -0.015em; }
.bridge-meta {
  display: flex;
  flex-wrap: wrap;
  gap: 8px 14px;
  margin-top: 6px;
  font-size: 12px;
  color: var(--muted);
}
.bridge-actions { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
.bridge-error {
  margin: 12px 18px 0;
  padding: 10px 12px;
  border-radius: 8px;
  background: var(--err-bg);
  border: 1px solid var(--err-border);
  color: var(--err);
  font-size: 12.5px;
}
.docs-table { width: 100%; border-collapse: collapse; font-size: 13px; background: transparent; }
.docs-table th {
  background: transparent;
  border-bottom: 1px solid var(--border);
  font-size: 11.5px;
  font-family: var(--font-mono);
  text-transform: uppercase;
  letter-spacing: 0.04em;
  padding: 9px 18px;
  color: var(--subtle);
}
.docs-table td { padding: 10px 18px; border-bottom: 1px solid var(--border); vertical-align: middle; }
.docs-table tr:last-child td { border-bottom: 0; }
.docs-table tr:hover td { background: var(--surface-hover); }
.cap-wrap { display: inline-flex; align-items: center; gap: 8px; }
.cap-bar { width: 52px; height: 4px; border-radius: 999px; background: var(--border); overflow: hidden; }
.cap-fill { height: 100%; background: var(--accent); border-radius: 999px; }

.empty-state {
  background: var(--surface-2);
  border: 1px dashed var(--border-strong);
  border-radius: 12px;
  padding: 36px 24px;
  text-align: center;
}
.empty-state h3 { margin: 0 0 6px; font-size: 15px; }
.empty-state p { max-width: 420px; margin: 0 auto 16px; font-size: 13px; }

.view-panel { display: none; }
.view-panel.active { display: block; }

.modal-backdrop {
  position: fixed;
  inset: 0;
  background: rgba(0, 0, 0, 0.62);
  backdrop-filter: blur(4px);
  display: none;
  align-items: center;
  justify-content: center;
  padding: 20px;
  z-index: 50;
}
.modal-backdrop.open { display: flex; }
.modal-card {
  width: 100%;
  max-width: 520px;
  background: var(--surface);
  border: 1px solid var(--border-strong);
  border-radius: 14px;
  padding: 22px;
}
.modal-head { display: flex; align-items: center; justify-content: space-between; margin-bottom: 16px; }
.modal-head h2 { margin: 0; font-size: 16px; }
.form-grid { display: grid; gap: 14px; }
.form-row-2 { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; }
.modal-foot { display: flex; justify-content: flex-end; gap: 8px; margin-top: 18px; padding-top: 14px; border-top: 1px solid var(--border); }

.toast {
  position: fixed;
  right: 20px;
  bottom: 20px;
  z-index: 60;
  background: var(--surface);
  border: 1px solid var(--border-strong);
  border-radius: 10px;
  padding: 11px 14px;
  display: none;
  align-items: center;
  gap: 10px;
  max-width: 400px;
  font-size: 13px;
  color: var(--ink);
}
.toast.show { display: flex; }

@media (max-width: 860px) {
  .app-shell { grid-template-columns: 1fr; }
  .sidebar {
    position: static;
    height: auto;
    padding: 14px 16px 8px;
    gap: 12px;
  }
  .sidebar-top { flex-direction: row; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 10px; }
  .side-nav { flex-direction: row; overflow-x: auto; gap: 4px; width: 100%; }
  .nav-item { width: auto; }
  .sidebar-bottom { flex-direction: row; align-items: center; justify-content: space-between; border-top: 0; padding-top: 0; }
  .conn-strip { display: none; }
  .app-main { margin: 0; border-radius: 0; border-left: 0; border-right: 0; min-height: calc(100vh - 120px); }
  .topbar { padding: 16px 18px; }
  .workspace { padding: 18px; }
  .stats-row { grid-template-columns: 1fr; }
  .form-row-2 { grid-template-columns: 1fr; }
}
`;
