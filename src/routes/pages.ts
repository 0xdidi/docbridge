import { LOGO_MARK_SVG } from '../lib/icon.ts';
import { readSessionUserId } from '../lib/session.ts';
import type { Env } from '../types.ts';
import {
  BASE_STYLES,
  GOOGLE_FONTS_LINK,
  THEME_INIT_SCRIPT,
  THEME_TOGGLE_ICON,
  THEME_TOGGLE_SCRIPT,
} from './styles.ts';

export { handleDashboardPage } from './dashboard.ts';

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
  ${GOOGLE_FONTS_LINK}
  <script>${THEME_INIT_SCRIPT}</script>
  <style>${BASE_STYLES}</style>
</head>
<body>
  <div class="site-wrap">
    <header class="site-header">
      <a class="brand" href="/">${LOGO_MARK_SVG}<span>DocBridge</span></a>
      <nav class="site-nav" aria-label="Primary">
        <a href="${GUIDE_PATH}">Guide</a>
        <a href="https://github.com/0xdidi/docbridge" target="_blank" rel="noreferrer">GitHub</a>
        <a href="/privacy">Privacy</a>
      </nav>
      <div class="nav-actions">
        <button class="icon-btn" type="button" data-theme-toggle aria-label="Switch theme">${THEME_TOGGLE_ICON}</button>
        <a class="btn sm secondary" href="/app">Dashboard</a>
      </div>
    </header>
    ${content}
    <footer class="site-footer">
      <span>DocBridge — MIT Open Source</span>
      <div class="footer-links">
        <a href="${GUIDE_PATH}">Setup Guide</a>
        <a href="/privacy">Privacy Policy</a>
        <a href="/terms">Terms of Service</a>
        <a href="https://github.com/0xdidi/docbridge" target="_blank" rel="noreferrer">Source on GitHub</a>
      </div>
    </footer>
  </div>
  <script>${THEME_TOGGLE_SCRIPT}</script>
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
    <section class="hero">
      <div class="eyebrow"><span class="dot ok"></span><span>Open source · MIT · Zero config</span></div>
      <h1>GitHub Markdown to native Google Docs, on every push.</h1>
      <p class="lead">
        DocBridge mirrors Markdown documentation from GitHub into native Google Docs inside Google
        Drive — updating each Doc in place via <code>documents.batchUpdate</code> so NotebookLM
        and Gemini Drive links never break.
      </p>
      <div class="row" style="margin-top: 24px;">
        <a class="btn" href="${ctaHref}">${ctaLabel}</a>
        <a class="btn secondary" href="${GUIDE_PATH}">Read setup guide</a>
        <a class="btn ghost" href="https://github.com/0xdidi/docbridge" target="_blank" rel="noreferrer">View on GitHub &rarr;</a>
      </div>
    </section>

    <div class="preview-frame" aria-label="How DocBridge syncs repositories to Google Docs">
      <div class="preview-bar">
        <span class="mono muted">0xdidi/noteboxd &middot; main</span>
        <span class="badge ok"><span class="dot ok"></span><span>Auto-sync on push</span></span>
      </div>
      <div class="preview-grid">
        <div class="preview-pane">
          <div class="pane-label">GitHub Repository</div>
          <div class="tree-row"><span>README.md</span><span class="muted">1.8 KB</span></div>
          <div class="tree-row active"><span>docs/architecture.md</span><span class="badge">push</span></div>
          <div class="tree-row"><span>docs/api.md</span><span class="muted">6.4 KB</span></div>
          <div class="tree-row"><span>.docbridge.json</span><span class="muted">optional</span></div>
        </div>
        <div class="preview-pane">
          <div class="pane-label">Google Drive &middot; Updated in place</div>
          <div class="doc-row">
            <div>
              <div class="doc-title">01 - Architecture</div>
              <div class="muted" style="font-size:12px;">2 docs bundled &middot; clean page breaks &middot; NotebookLM ready</div>
            </div>
            <span class="badge ok"><span class="dot ok"></span><span>Synced</span></span>
          </div>
          <div class="doc-row">
            <div>
              <div class="doc-title">02 - API Reference</div>
              <div class="muted" style="font-size:12px;">1 doc bundled &middot; drive.file scope only</div>
            </div>
            <span class="badge ok"><span class="dot ok"></span><span>Synced</span></span>
          </div>
        </div>
      </div>
    </div>

    <div class="bento-grid">
      <div class="bento-card">
        <div class="step-num">01 / ZERO CONFIG</div>
        <h3>Works without setup</h3>
        <p>Omit <code>.docbridge.json</code> to auto-group Markdown files by top-level folder, or add globs when you want custom bundles.</p>
      </div>
      <div class="bento-card">
        <div class="step-num">02 / LEAST PRIVILEGE</div>
        <h3>Minimal Drive scope</h3>
        <p>Uses Google’s <code>drive.file</code> scope only — DocBridge never reads or touches existing files in your Google Drive.</p>
      </div>
      <div class="bento-card">
        <div class="step-num">03 / IN-PLACE SYNC</div>
        <h3>Stable Doc IDs</h3>
        <p>Rewrites Docs in place with page-broken document delimiters so bookmarks and NotebookLM citations survive every commit.</p>
      </div>
    </div>

    <section class="card" style="margin-bottom: 24px;">
      <div class="row between" style="margin-bottom: 8px;">
        <h2 style="margin: 0; font-size: 17px;">Configuration options</h2>
        <span class="muted mono" style="font-size: 12px;">.docbridge.json</span>
      </div>
      <p class="muted" style="margin-bottom: 14px;">Start with zero config, or commit a manifest to filter paths and control how files bundle into Google Docs.</p>

      <div class="tabs" role="tablist" aria-label="Configuration modes">
        <button class="tab-btn active" type="button" data-tab="zero">Zero config</button>
        <button class="tab-btn" type="button" data-tab="minimal">Minimal config</button>
        <button class="tab-btn" type="button" data-tab="groups">Custom groups</button>
      </div>

      <div class="tab-panel active" id="tab-zero">
        <p class="muted" style="margin-bottom: 10px;">No file needed. When <code>.docbridge.json</code> is absent, DocBridge discovers all <code>**/*.md</code> and <code>**/*.mdx</code> files (skipping <code>node_modules</code>, <code>.git</code>, <code>dist</code>, <code>build</code>) and creates one Google Doc per top-level directory.</p>
        <pre style="margin-bottom: 0;">Root Docs   &larr; README.md, CHANGELOG.md
docs        &larr; docs/**/*.md
guides      &larr; guides/**/*.md</pre>
      </div>

      <div class="tab-panel" id="tab-minimal">
        <p class="muted" style="margin-bottom: 10px;">Filter paths or combine everything into one Google Doc using <code>"groupBy": "single"</code> without defining <code>groups</code>:</p>
        <pre style="margin-bottom: 0;">{
  "version": 1,
  "folderName": "My Project Docs",
  "include": ["README.md", "docs/**/*.md"],
  "exclude": ["docs/archive/**"],
  "groupBy": "folder"
}</pre>
      </div>

      <div class="tab-panel" id="tab-groups">
        <p class="muted" style="margin-bottom: 10px;">Define focused bundles mapped to named Google Docs to stay clear of NotebookLM and Google Docs size limits:</p>
        <pre style="margin-bottom: 0;">{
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
      </div>
    </section>

    <div class="card row between" style="margin-bottom: 0;">
      <div>
        <h3 style="margin: 0 0 4px;">Start syncing in under 5 minutes</h3>
        <p class="muted" style="margin: 0;">Connect GitHub and Google Drive once, then attach the Docs to NotebookLM or Gemini.</p>
      </div>
      <div class="row">
        <a class="btn secondary sm" href="${GUIDE_PATH}">Setup guide</a>
        <a class="btn sm" href="${ctaHref}">${ctaLabel}</a>
      </div>
    </div>
  `;

  const script = `
    document.querySelectorAll('.tab-btn[data-tab]').forEach(function(btn) {
      btn.addEventListener('click', function() {
        var id = btn.getAttribute('data-tab');
        document.querySelectorAll('.tab-btn[data-tab]').forEach(function(b) {
          b.classList.toggle('active', b === btn);
        });
        document.querySelectorAll('.tab-panel').forEach(function(p) {
          p.classList.toggle('active', p.id === 'tab-' + id);
        });
      });
    });
  `;

  const description =
    'Sync GitHub Markdown documentation to native Google Docs in Google Drive automatically on every push. Keep NotebookLM and Gemini sources up to date without breaking links.';

  return htmlResponse(
    layout('DocBridge — Sync GitHub Docs to Google Docs', body, {
      script,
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

export function handlePrivacyPage(env?: Env): Response {
  const baseUrl = normalizeAppUrl(env?.APP_URL);
  const body = `
    <article>
      <p class="meta-line">Legal &middot; Updated December 7, 2026</p>
      <h1>Privacy Policy</h1>

      <div class="card" style="margin-top: 22px;">
        <h2 style="margin-top: 0; border-top: 0; padding-top: 0;">1. Data We Access</h2>
        <ul>
          <li><strong>GitHub account &amp; repositories:</strong> Your GitHub user ID, username, avatar URL, and read-only repository file contents for repositories you explicitly authorize via the DocBridge GitHub App.</li>
          <li><strong>Google Drive &amp; Docs:</strong> Only the minimal <code>https://www.googleapis.com/auth/drive.file</code> scope alongside your Google email address. DocBridge can only access folders and Google Docs that DocBridge itself creates. It cannot read or modify unrelated files in your Google Drive.</li>
        </ul>

        <h2>2. How Data Is Stored</h2>
        <ul>
          <li>OAuth tokens and refresh tokens are encrypted at rest using AES-256-GCM before storage in Cloudflare D1.</li>
          <li>Document contents are streamed transiently during sync jobs to update your Google Docs and are not retained in DocBridge databases beyond metadata (titles, file counts, character counts, and SHA-256 content hashes).</li>
        </ul>

        <h2>3. Data Sharing &amp; Limited Use</h2>
        <p>
          DocBridge does not sell, rent, or transfer user data or Google Workspace data to third parties,
          nor use it for advertising or model training. Data is transferred solely to the Google Drive
          and Google Docs APIs to perform the synchronization you configured.
        </p>

        <h2>4. Deletion</h2>
        <p style="margin-bottom: 0;">
          Disconnecting Google Drive or deleting a bridge immediately deletes the stored OAuth tokens
          or bridge metadata from DocBridge. Existing Google Docs remain safely in your Drive.
        </p>
      </div>
    </article>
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
    <article>
      <p class="meta-line">Legal &middot; Updated December 7, 2026</p>
      <h1>Terms of Service</h1>

      <div class="card" style="margin-top: 22px;">
        <h2 style="margin-top: 0; border-top: 0; padding-top: 0;">1. Service Description</h2>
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

        <h2>3. Availability &amp; Warranty</h2>
        <p style="margin-bottom: 0;">
          The hosted service at <code>docbridge.greatanthony.com</code> is provided "as is" without
          warranties of any kind. Source code is publicly available under the MIT License for self-hosting.
        </p>
      </div>
    </article>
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
