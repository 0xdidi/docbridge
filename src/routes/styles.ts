export const GOOGLE_FONTS_LINK =
  '<link rel="preconnect" href="https://fonts.googleapis.com" />' +
  '<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />' +
  '<link href="https://fonts.googleapis.com/css2?family=Geist:wght@400;500;600&family=Geist+Mono:wght@400;500&display=swap" rel="stylesheet" />';

export const THEME_INIT_SCRIPT = `(function(){try{var d=document.documentElement;if(localStorage.getItem('docbridge-theme')==='light'){d.classList.remove('dark');d.dataset.theme='light';}else{d.classList.add('dark');}}catch(e){}})();`;

export const THEME_TOGGLE_SCRIPT = `(function(){
  function updateThemeButtons(){
    var isLight = document.documentElement.dataset.theme === 'light';
    document.querySelectorAll('[data-theme-toggle]').forEach(function(btn){
      btn.setAttribute('aria-label', isLight ? 'Switch to dark mode' : 'Switch to light mode');
      btn.setAttribute('title', isLight ? 'Switch to dark mode' : 'Switch to light mode');
    });
  }
  window.__toggleTheme = function(){
    var d = document.documentElement;
    var isLight = d.dataset.theme === 'light';
    if (isLight) {
      delete d.dataset.theme;
      d.classList.add('dark');
      try { localStorage.setItem('docbridge-theme', 'dark'); } catch(e) {}
    } else {
      d.dataset.theme = 'light';
      d.classList.remove('dark');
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
:root, .dark {
  color-scheme: dark;
  --bg: #08090a;
  --surface: #0f1012;
  --surface-2: #15171a;
  --surface-hover: #1c1e22;
  --border: rgba(255, 255, 255, 0.09);
  --border-strong: rgba(255, 255, 255, 0.17);
  --ink: #f7f8f8;
  --ink-2: #d0d3d8;
  --muted: #8e939c;
  --subtle: #666b74;
  --primary-bg: #f7f8f8;
  --primary-ink: #08090a;
  --primary-hover: #e2e5e9;
  --accent: #5e6ad2;
  --accent-soft: rgba(94, 106, 210, 0.16);
  --ok: #4ade80;
  --ok-bg: rgba(34, 197, 94, 0.12);
  --ok-border: rgba(34, 197, 94, 0.25);
  --err: #f87171;
  --err-bg: rgba(239, 68, 68, 0.12);
  --err-border: rgba(239, 68, 68, 0.25);
  --warn: #fbbf24;
  --warn-bg: rgba(251, 191, 36, 0.12);
  --warn-border: rgba(251, 191, 36, 0.25);
  --code-bg: #0b0c0e;
  --scrim: rgba(0, 0, 0, 0.72);
  --container-site: 1000px;
  --container-app: 1120px;
  --radius-sm: 6px;
  --radius-md: 8px;
  --radius-lg: 12px;
  --radius-pill: 9999px;
  --dur: 140ms;
  --ease: cubic-bezier(0.25, 0.46, 0.45, 0.94);
  --font-sans: "Geist", -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
  --font-mono: "Geist Mono", ui-monospace, SFMono-Regular, Menlo, monospace;
}

[data-theme="light"] {
  color-scheme: light;
  --bg: #f7f7f8;
  --surface: #fcfcfd;
  --surface-2: #f3f3f5;
  --surface-hover: #eaecef;
  --border: rgba(9, 9, 11, 0.10);
  --border-strong: rgba(9, 9, 11, 0.20);
  --ink: #09090b;
  --ink-2: #27272a;
  --muted: #52525b;
  --subtle: #71717a;
  --primary-bg: #09090b;
  --primary-ink: #fcfcfd;
  --primary-hover: #27272a;
  --accent: #3b5bdb;
  --accent-soft: rgba(59, 91, 219, 0.10);
  --ok: #15803d;
  --ok-bg: #ecfdf3;
  --ok-border: #bbf7d0;
  --err: #b91c1c;
  --err-bg: #fef2f2;
  --err-border: #fecaca;
  --warn: #a16207;
  --warn-bg: #fefce8;
  --warn-border: #fef08a;
  --code-bg: #f1f2f4;
  --scrim: rgba(9, 9, 11, 0.45);
}

* { box-sizing: border-box; }
html, body {
  margin: 0;
  padding: 0;
  overflow-x: clip;
}
body {
  font-family: var(--font-sans);
  background: var(--bg);
  color: var(--ink);
  font-size: 14px;
  line-height: 1.55;
  -webkit-font-smoothing: antialiased;
}

a {
  color: var(--ink);
  text-decoration: none;
  border-radius: var(--radius-sm);
  transition: color var(--dur) var(--ease);
}
a:hover { text-decoration: underline; }
a:focus-visible,
button:focus-visible,
input:focus-visible,
select:focus-visible {
  outline: 2px solid var(--accent);
  outline-offset: 2px;
}
a:active { opacity: 0.8; }

.link { color: var(--accent); }
.mono, code, pre { font-family: var(--font-mono); }
.num, .tabular-nums { font-variant-numeric: tabular-nums; }
code {
  font-size: 0.87em;
  background: var(--surface-2);
  border: 1px solid var(--border);
  border-radius: var(--radius-sm);
  padding: 1px 5px;
  color: var(--ink);
}
pre {
  background: var(--code-bg);
  color: var(--ink-2);
  border: 1px solid var(--border);
  border-radius: var(--radius-md);
  padding: 16px;
  overflow-x: auto;
  font-size: 12.5px;
  line-height: 1.6;
  margin: 0 0 18px;
}

/* Site Chrome (Landing, Guide, Legal) */
.site-wrap {
  max-width: var(--container-site);
  margin: 0 auto;
  padding: 24px 20px 64px;
}
.site-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  margin-bottom: 52px;
}
.brand {
  display: inline-flex;
  align-items: center;
  gap: 10px;
  font-weight: 600;
  font-size: 15px;
  color: var(--ink);
  letter-spacing: -0.02em;
  white-space: nowrap;
}
.brand:hover { text-decoration: none; opacity: 0.9; }
.nav-actions { display: flex; align-items: center; gap: 14px; }
.site-nav { display: flex; align-items: center; gap: 18px; font-size: 13.5px; }
.site-nav a { color: var(--muted); white-space: nowrap; }
.site-nav a:hover { color: var(--ink); text-decoration: none; }

h1 {
  font-size: clamp(2rem, 4.2vw, 3.1rem);
  line-height: 1.08;
  letter-spacing: -0.035em;
  margin: 0 0 14px;
  font-weight: 600;
  overflow-wrap: anywhere;
  min-width: 0;
}
h2 {
  font-size: clamp(1.25rem, 2vw, 1.5rem);
  line-height: 1.25;
  letter-spacing: -0.025em;
  margin: 36px 0 12px;
  font-weight: 600;
}
h3 { font-size: 15px; line-height: 1.35; letter-spacing: -0.015em; margin: 16px 0 6px; font-weight: 600; }
p { margin: 0 0 14px; color: var(--muted); }
.lead { font-size: 15.5px; line-height: 1.6; color: var(--ink-2); }
.muted { color: var(--muted); font-size: 13px; }
.row { display: flex; gap: 10px; flex-wrap: wrap; align-items: center; }
.between { justify-content: space-between; }

.dot { width: 6px; height: 6px; border-radius: var(--radius-pill); background: var(--muted); display: inline-block; flex-shrink: 0; }
.dot.ok { background: var(--ok); }
.dot.err { background: var(--err); }
.dot.warn { background: var(--warn); }

.btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 7px;
  min-height: 36px;
  background: var(--primary-bg);
  color: var(--primary-ink);
  border: 1px solid transparent;
  border-radius: var(--radius-sm);
  padding: 7px 14px;
  font-size: 13px;
  font-weight: 500;
  font-family: inherit;
  cursor: pointer;
  white-space: nowrap;
  transition: background-color var(--dur) var(--ease), border-color var(--dur) var(--ease), transform var(--dur) var(--ease);
}
.btn:hover { background: var(--primary-hover); text-decoration: none; }
.btn:active { transform: translateY(1px); }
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
.btn.sm { min-height: 32px; padding: 5px 11px; font-size: 12.5px; }
.btn:disabled { opacity: 0.45; cursor: not-allowed; transform: none; }

.icon-btn {
  width: 32px;
  height: 32px;
  padding: 0;
  border-radius: var(--radius-sm);
  background: transparent;
  border: 1px solid var(--border);
  color: var(--muted);
  display: inline-flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  white-space: nowrap;
  transition: background-color var(--dur) var(--ease), color var(--dur) var(--ease), transform var(--dur) var(--ease);
}
.icon-btn:hover { background: var(--surface-hover); color: var(--ink); }
.icon-btn:active { transform: translateY(1px); }

.card {
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: var(--radius-md);
  padding: 20px;
  margin-bottom: 16px;
}

.badge {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 2px 8px;
  border-radius: var(--radius-pill);
  font-size: 12px;
  font-weight: 500;
  font-variant-numeric: tabular-nums;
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
  min-height: 36px;
  padding: 7px 10px;
  border: 1px solid var(--border);
  border-radius: var(--radius-sm);
  font-size: 13.5px;
  font-family: inherit;
  background: var(--surface-2);
  color: var(--ink);
  transition: border-color var(--dur) var(--ease);
}
input:focus, select:focus { border-color: var(--border-strong); }

.grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(230px, 1fr)); gap: 14px; }
ul, ol { padding-left: 20px; color: var(--muted); }
li { margin-bottom: 7px; }

/* Landing Showcase */
.hero-grid {
  display: grid;
  grid-template-columns: minmax(0, 1.18fr) minmax(0, 0.82fr);
  gap: 32px;
  align-items: end;
  padding-bottom: 40px;
}
.hero-title { margin: 0; }
.hero-aside { display: flex; flex-direction: column; gap: 18px; }
.hero-aside p { margin: 0; }

.ledger {
  border-top: 1px solid var(--border-strong);
  border-bottom: 1px solid var(--border-strong);
  margin-bottom: 44px;
}
.ledger-row {
  display: grid;
  grid-template-columns: 168px minmax(0, 1fr) auto;
  gap: 16px;
  align-items: center;
  padding: 13px 0;
  border-top: 1px solid var(--border);
  font-size: 13.5px;
}
.ledger-row:first-child { border-top: 0; }
.ledger-key {
  font-family: var(--font-mono);
  font-size: 12px;
  color: var(--subtle);
}
.ledger-val { color: var(--ink-2); min-width: 0; }

.spec-list { margin-bottom: 44px; border-top: 1px solid var(--border); }
.spec-row {
  display: grid;
  grid-template-columns: 220px minmax(0, 1fr);
  gap: 18px;
  padding: 20px 0;
  border-bottom: 1px solid var(--border);
}
.spec-title { font-size: 14.5px; font-weight: 600; color: var(--ink); margin: 0; }
.spec-desc { margin: 0; font-size: 13.5px; color: var(--muted); }

.section-ruled {
  padding-top: 28px;
  border-top: 1px solid var(--border);
  margin-bottom: 40px;
}
.tabs {
  display: inline-flex;
  gap: 4px;
  padding: 3px;
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: var(--radius-md);
  margin-bottom: 14px;
}
.tab-btn {
  background: transparent;
  border: 1px solid transparent;
  color: var(--muted);
  font-family: inherit;
  font-size: 12.5px;
  font-weight: 500;
  padding: 6px 12px;
  border-radius: var(--radius-sm);
  cursor: pointer;
  white-space: nowrap;
  transition: background-color var(--dur) var(--ease), color var(--dur) var(--ease), transform var(--dur) var(--ease);
}
.tab-btn:hover { color: var(--ink); }
.tab-btn:active { transform: translateY(1px); }
.tab-btn.active { background: var(--surface-2); color: var(--ink); border-color: var(--border); }
.tab-panel { display: none; }
.tab-panel.active { display: block; }

.cta-strip {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 18px;
  flex-wrap: wrap;
  padding: 22px 24px;
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: var(--radius-md);
}

/* Article / Guide & Legal */
.meta-line { color: var(--subtle); font-size: 12.5px; font-family: var(--font-mono); margin-bottom: 12px; }
.toc {
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: var(--radius-md);
  padding: 16px 20px;
  margin: 22px 0 30px;
}
.toc strong { display: block; font-size: 11.5px; font-family: var(--font-mono); text-transform: uppercase; letter-spacing: 0.06em; color: var(--subtle); margin-bottom: 10px; }
.toc ul { margin: 0; list-style: none; padding-left: 0; display: grid; gap: 6px; }
.toc li { margin: 0; }
.toc a { color: var(--ink-2); font-size: 13.5px; }
.toc a:hover { color: var(--accent); }
.callout {
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: var(--radius-md);
  padding: 14px 16px;
  margin: 18px 0;
}
.callout p { margin: 0; color: var(--ink-2); }
article { max-width: 760px; }
article h2 { margin-top: 38px; padding-top: 16px; border-top: 1px solid var(--border); }
article p, article li { color: var(--ink-2); }
article a { color: var(--accent); }
.table-wrap { overflow-x: auto; margin: 14px 0 20px; border: 1px solid var(--border); border-radius: var(--radius-md); }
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
  margin-top: 56px;
  padding-top: 20px;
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
.site-footer a { color: var(--muted); white-space: nowrap; }
.site-footer a:hover { color: var(--ink); }

@media (pointer: coarse) {
  .btn, .icon-btn, .tab-btn, .nav-item { min-height: 44px; }
}

@media (max-width: 780px) {
  .site-header { margin-bottom: 32px; }
  .site-nav { display: none; }
  .hero-grid { grid-template-columns: 1fr; gap: 18px; padding-bottom: 28px; }
  .ledger-row { grid-template-columns: 1fr; gap: 6px; }
  .spec-row { grid-template-columns: 1fr; gap: 6px; }
}

@media (prefers-reduced-motion: reduce) {
  *, *::before, *::after {
    transition-duration: 0.01ms !important;
    animation-duration: 0.01ms !important;
    transform: none !important;
  }
}
`;

export const DASHBOARD_STYLES = `
.app-shell {
  display: grid;
  grid-template-columns: 236px minmax(0, 1fr);
  min-height: 100dvh;
  padding-inline-end: 10px;
  background: var(--bg);
}
.sidebar {
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  padding: 18px 14px;
  position: sticky;
  top: 0;
  height: 100dvh;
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
  min-height: 34px;
  padding: 6px 10px;
  border-radius: var(--radius-sm);
  border: 1px solid transparent;
  background: transparent;
  color: var(--muted);
  font-family: inherit;
  font-size: 13.5px;
  font-weight: 500;
  cursor: pointer;
  text-align: left;
  white-space: nowrap;
  transition: background-color var(--dur) var(--ease), color var(--dur) var(--ease), transform var(--dur) var(--ease);
}
.nav-item-main { display: inline-flex; align-items: center; gap: 9px; }
.nav-item:hover { background: var(--surface-hover); color: var(--ink); }
.nav-item:active { transform: translateY(1px); }
.nav-item.active { background: var(--surface-2); color: var(--ink); border-color: var(--border); }
.nav-count {
  font-family: var(--font-mono);
  font-size: 11px;
  color: var(--subtle);
  font-variant-numeric: tabular-nums;
}

.sidebar-bottom { display: flex; flex-direction: column; gap: 12px; padding-top: 12px; border-top: 1px solid var(--border); }
.conn-strip { display: flex; flex-direction: column; gap: 6px; padding: 0 6px; }
.conn-pill { display: flex; align-items: center; justify-content: space-between; font-size: 12px; color: var(--muted); }
.user-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 8px;
  border-radius: var(--radius-md);
  background: var(--surface);
  border: 1px solid var(--border);
}
.user-info { display: flex; align-items: center; gap: 8px; min-width: 0; }
.avatar {
  width: 24px;
  height: 24px;
  border-radius: var(--radius-pill);
  border: 1px solid var(--border);
  object-fit: cover;
  flex-shrink: 0;
  background: var(--surface-2);
}
.avatar-fallback {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  font-size: 11px;
  font-weight: 600;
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
  max-width: var(--container-app);
  width: 100%;
  margin: 10px auto;
  padding: 0;
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: var(--radius-lg);
  display: flex;
  flex-direction: column;
  min-width: 0;
}
.topbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  padding: 18px 28px;
  border-bottom: 1px solid var(--border);
}
.topbar h1 { font-size: 18px; line-height: 1.25; margin: 0 0 2px; font-weight: 600; letter-spacing: -0.02em; }
.topbar p { margin: 0; font-size: 12.5px; color: var(--muted); }
.workspace {
  padding: 24px 28px 48px;
  max-width: var(--container-app);
  width: 100%;
  margin: 0 auto;
}

.metrics-strip {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  border: 1px solid var(--border);
  border-radius: var(--radius-md);
  background: var(--surface-2);
  margin-bottom: 24px;
}
.metric-cell { padding: 14px 18px; border-left: 1px solid var(--border); }
.metric-cell:first-child { border-left: 0; }
.stat-label { font-size: 12px; color: var(--muted); margin-bottom: 6px; }
.stat-val { font-size: 22px; font-weight: 600; letter-spacing: -0.02em; color: var(--ink); font-variant-numeric: tabular-nums; }
.stat-val.sm { font-size: 16px; padding-top: 4px; }

.setup-banner {
  background: var(--surface-2);
  border: 1px solid var(--border-strong);
  border-radius: var(--radius-md);
  padding: 16px 18px;
  margin-bottom: 22px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  flex-wrap: wrap;
}

.bridge-section {
  border-top: 1px solid var(--border);
  padding: 20px 0 8px;
  margin-bottom: 18px;
}
.bridge-section:first-child { border-top: 0; padding-top: 4px; }
.bridge-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 14px;
  margin-bottom: 14px;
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
  margin: 0 0 12px;
  padding: 10px 12px;
  border-radius: var(--radius-sm);
  background: var(--err-bg);
  border: 1px solid var(--err-border);
  color: var(--err);
  font-size: 12.5px;
}
.docs-table {
  width: 100%;
  border-collapse: collapse;
  font-size: 13px;
  background: var(--surface-2);
  border: 1px solid var(--border);
  border-radius: var(--radius-md);
  overflow: hidden;
}
.docs-table th {
  background: var(--surface);
  border-bottom: 1px solid var(--border);
  font-size: 11px;
  font-family: var(--font-mono);
  text-transform: uppercase;
  letter-spacing: 0.05em;
  padding: 9px 14px;
  color: var(--subtle);
}
.docs-table td { padding: 10px 14px; border-bottom: 1px solid var(--border); vertical-align: middle; }
.docs-table tr:last-child td { border-bottom: 0; }
.docs-table tr:hover td { background: var(--surface-hover); }
.col-num { text-align: right; font-variant-numeric: tabular-nums; }
.cap-wrap { display: inline-flex; align-items: center; justify-content: flex-end; gap: 8px; }
.cap-bar { display: inline-block; width: 52px; height: 4px; border-radius: var(--radius-pill); background: var(--border); overflow: hidden; }
.cap-fill { display: block; height: 100%; background: var(--accent); border-radius: var(--radius-pill); }
.cap-fill.warn { background: var(--warn); }
.cap-fill.err { background: var(--err); }

.empty-state {
  background: var(--surface-2);
  border: 1px dashed var(--border-strong);
  border-radius: var(--radius-md);
  padding: 34px 24px;
  text-align: center;
}
.empty-state h3 { margin: 0 0 6px; font-size: 15px; }
.empty-state p { max-width: 420px; margin: 0 auto 16px; font-size: 13px; }

.view-panel { display: none; }
.view-panel.active { display: block; }

.modal-backdrop {
  position: fixed;
  inset: 0;
  background: var(--scrim);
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
  border-radius: var(--radius-lg);
  padding: 22px;
}
.modal-head { display: flex; align-items: center; justify-content: space-between; margin-bottom: 16px; }
.modal-head h2 { margin: 0; font-size: 16px; }
.form-grid { display: grid; gap: 14px; }
.form-row-2 { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px; }
.modal-foot { display: flex; justify-content: flex-end; gap: 8px; margin-top: 18px; padding-top: 14px; border-top: 1px solid var(--border); }

.toast {
  position: fixed;
  right: 20px;
  bottom: 20px;
  z-index: 60;
  background: var(--surface);
  border: 1px solid var(--border-strong);
  border-radius: var(--radius-md);
  padding: 10px 14px;
  display: none;
  align-items: center;
  gap: 10px;
  max-width: 400px;
  font-size: 13px;
  color: var(--ink);
}
.toast.show { display: flex; }

@media (max-width: 860px) {
  .app-shell { grid-template-columns: 1fr; padding-inline-end: 0; }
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
  .app-main { margin: 0; border-radius: 0; border-left: 0; border-right: 0; min-height: calc(100dvh - 120px); }
  .topbar { padding: 16px 18px; }
  .workspace { padding: 18px; }
  .metrics-strip { grid-template-columns: 1fr; }
  .metric-cell { border-left: 0; border-top: 1px solid var(--border); }
  .metric-cell:first-child { border-top: 0; }
  .form-row-2 { grid-template-columns: 1fr; }
}
`;
