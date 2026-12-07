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
<html lang="en" class="dark">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />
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
      <div class="nav-actions">
        <nav class="site-nav" aria-label="Primary">
          <a href="${GUIDE_PATH}">Guide</a>
          <a href="https://github.com/0xdidi/docbridge" target="_blank" rel="noreferrer">GitHub</a>
        </nav>
        <button class="icon-btn" type="button" data-theme-toggle aria-label="Switch theme">${THEME_TOGGLE_ICON}</button>
        <a class="btn sm secondary" href="/app">Dashboard</a>
      </div>
    </header>
    ${content}
    <footer class="site-footer">
      <span>DocBridge — MIT Open Source</span>
      <div class="footer-links">
        <a href="${GUIDE_PATH}">Setup guide</a>
        <a href="/privacy">Privacy</a>
        <a href="/terms">Terms</a>
        <a href="https://github.com/0xdidi/docbridge" target="_blank" rel="noreferrer">GitHub</a>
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
    <section class="hero-grid">
      <h1 class="hero-title">GitHub Markdown to native Google Docs, on every push.</h1>
      <div class="hero-aside">
        <p class="lead">
          DocBridge turns Markdown files across a repository into native Google Docs inside Google
          Drive, rewriting each Doc in place via <code>documents.batchUpdate</code> so NotebookLM
          and Gemini links stay attached.
        </p>
        <div class="row">
          <a class="btn" href="${ctaHref}">${ctaLabel}</a>
          <a class="btn secondary" href="${GUIDE_PATH}">Read guide</a>
          <a class="btn ghost" href="https://github.com/0xdidi/docbridge" target="_blank" rel="noreferrer">Source &rarr;</a>
        </div>
      </div>
    </section>

    <div class="ledger" aria-label="Sync architecture summary">
      <div class="ledger-row">
        <span class="ledger-key">Source</span>
        <span class="ledger-val">Reads <code>**/*.md</code> and <code>**/*.mdx</code> from authorized repositories (zero config by default, or filtered with <code>.docbridge.json</code>).</span>
        <span class="badge">Read-only</span>
      </div>
      <div class="ledger-row">
        <span class="ledger-key">Trigger</span>
        <span class="ledger-val">Runs an initial sync when bridged, then listens for GitHub <code>push</code> webhooks and skips unchanged groups by SHA-256 hash.</span>
        <span class="badge ok"><span class="dot ok"></span><span>Auto-sync</span></span>
      </div>
      <div class="ledger-row">
        <span class="ledger-key">Google Drive</span>
        <span class="ledger-val">Creates native Google Docs inside one folder using only <code>drive.file</code> scope — unrelated Drive files stay inaccessible.</span>
        <span class="badge">drive.file</span>
      </div>
      <div class="ledger-row">
        <span class="ledger-key">Combined docs</span>
        <span class="ledger-val">Splits bundled files with explicit begin/end markers, native page breaks, a numbered table of contents, and shifted inner headings.</span>
        <span class="badge ok"><span class="dot ok"></span><span>Stable IDs</span></span>
      </div>
    </div>

    <section class="spec-list" aria-label="Core behavior">
      <div class="spec-row">
        <h2 class="spec-title">Zero config or explicit groups</h2>
        <p class="spec-desc">Omit <code>.docbridge.json</code> to bundle docs automatically by top-level directory, or commit a short manifest to filter globs, merge everything into one Doc, or define named groups under Google Docs’ 1.02M-character limit.</p>
      </div>
      <div class="spec-row">
        <h2 class="spec-title">Least-privilege Drive access</h2>
        <p class="spec-desc">DocBridge requests only Google’s <code>drive.file</code> permission. It can inspect and edit only the Drive folder and Google Docs it created, with OAuth tokens encrypted at rest via AES-256-GCM.</p>
      </div>
      <div class="spec-row">
        <h2 class="spec-title">Built for NotebookLM &amp; Gemini</h2>
        <p class="spec-desc">Attach the generated Google Docs to NotebookLM or Gemini once. Because every push edits those same Document IDs in place, you never need to re-upload files or rebuild citations.</p>
      </div>
    </section>

    <section class="section-ruled">
      <div class="row between" style="margin-bottom: 10px;">
        <h2 style="margin: 0;">Optional configuration</h2>
        <span class="muted mono" style="font-size: 12px;">.docbridge.json</span>
      </div>
      <p class="muted" style="margin-bottom: 14px;">Start with no config file, filter paths with <code>include</code>/<code>exclude</code>, or specify custom groups.</p>

      <div class="tabs" role="tablist" aria-label="Configuration modes">
        <button class="tab-btn active" type="button" data-tab="zero">Zero config</button>
        <button class="tab-btn" type="button" data-tab="minimal">Minimal config</button>
        <button class="tab-btn" type="button" data-tab="groups">Custom groups</button>
        <button class="tab-btn" type="button" data-tab="individual">Individual docs</button>
      </div>

      <div class="tab-panel active" id="tab-zero">
        <p class="muted" style="margin-bottom: 10px;">When <code>.docbridge.json</code> is absent, DocBridge skips build and dependency folders (<code>node_modules</code>, <code>.git</code>, <code>dist</code>, <code>build</code>) and creates one Google Doc per top-level directory:</p>
        <pre style="margin-bottom: 0;">Root Docs   &larr; README.md, CHANGELOG.md
docs        &larr; docs/**/*.md
guides      &larr; guides/**/*.md</pre>
      </div>

      <div class="tab-panel" id="tab-minimal">
        <p class="muted" style="margin-bottom: 10px;">Filter paths or combine every matched file into one Doc via <code>"groupBy": "single"</code> without a <code>groups</code> array:</p>
        <pre style="margin-bottom: 0;">{
  "version": 1,
  "folderName": "My Project Docs",
  "include": ["README.md", "docs/**/*.md"],
  "exclude": ["docs/archive/**"],
  "groupBy": "folder"
}</pre>
      </div>

      <div class="tab-panel" id="tab-groups">
        <p class="muted" style="margin-bottom: 10px;">Map exact glob patterns to named Google Docs when organizing larger repositories:</p>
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

      <div class="tab-panel" id="tab-individual">
        <p class="muted" style="margin-bottom: 10px;">Combining by folder is the default. Set <code>"combine": false</code> (or <code>"groupBy": "file"</code>) to upload each Markdown file as its own separate Google Doc:</p>
        <pre style="margin-bottom: 0;">{
  "version": 1,
  "folderName": "My Project Docs",
  "combine": false,
  "exclude": ["docs/archive/**"]
}</pre>
      </div>
    </section>

    <div class="cta-strip">
      <div>
        <h3 style="margin: 0 0 4px;">Connect a repository</h3>
        <p class="muted" style="margin: 0;">Open-source MIT Worker on Cloudflare, or self-host from GitHub.</p>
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
          The hosted service at <code>docbridge.greatanthony.com</code> is provided “as is” without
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
