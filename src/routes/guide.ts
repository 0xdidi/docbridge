import type { Env } from '../types.ts';
import { GUIDE_PATH, htmlResponse, layout, normalizeAppUrl } from './pages.ts';

export { GUIDE_PATH };
export const GUIDE_PUBLISHED = '2026-12-07';

export function handleRobotsTxt(env: Env): Response {
  const baseUrl = normalizeAppUrl(env.APP_URL);
  const body = `User-agent: *
Allow: /
Disallow: /api/
Disallow: /app

Sitemap: ${baseUrl}/sitemap.xml
`;
  return new Response(body, {
    status: 200,
    headers: {
      'Content-Type': 'text/plain; charset=utf-8',
      'Cache-Control': 'public, max-age=86400',
    },
  });
}

export function handleSitemapXml(env: Env): Response {
  const baseUrl = normalizeAppUrl(env.APP_URL);
  const urls = [
    { loc: `${baseUrl}/`, lastmod: GUIDE_PUBLISHED, changefreq: 'weekly', priority: '1.0' },
    { loc: `${baseUrl}${GUIDE_PATH}`, lastmod: GUIDE_PUBLISHED, changefreq: 'monthly', priority: '0.9' },
    { loc: `${baseUrl}/privacy`, lastmod: GUIDE_PUBLISHED, changefreq: 'yearly', priority: '0.3' },
    { loc: `${baseUrl}/terms`, lastmod: GUIDE_PUBLISHED, changefreq: 'yearly', priority: '0.3' },
  ];

  const entries = urls
    .map(
      (entry) => `  <url>
    <loc>${entry.loc}</loc>
    <lastmod>${entry.lastmod}</lastmod>
    <changefreq>${entry.changefreq}</changefreq>
    <priority>${entry.priority}</priority>
  </url>`,
    )
    .join('\n');

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${entries}
</urlset>
`;

  return new Response(xml, {
    status: 200,
    headers: {
      'Content-Type': 'application/xml; charset=utf-8',
      'Cache-Control': 'public, max-age=3600',
    },
  });
}

const FAQS = [
  {
    question: 'Does DocBridge sync automatically after the first setup?',
    answer:
      'Yes. When you create a bridge, DocBridge runs an initial sync right away to create your Google Drive folder and Google Docs. After that, every git push to the tracked branch triggers a GitHub webhook that updates any changed docs in place.',
  },
  {
    question: 'Can I sync a private GitHub repository to Google Drive and NotebookLM?',
    answer:
      'Yes. The DocBridge GitHub App asks only for read-only Contents and Metadata permission on the repositories you select, whether public or private. Only the generated native Google Docs land in your own Google Drive.',
  },
  {
    question: 'Why does DocBridge create native Google Docs instead of uploading .md files to Google Drive?',
    answer:
      'NotebookLM and Gemini read Google Docs directly from Google Drive and let you keep the same attached source as the document changes. Uploading raw Markdown files or deleting and recreating files generates new file IDs and breaks Drive links and notebook citations.',
  },
  {
    question: 'Do I need a .docbridge.json file to get started?',
    answer:
      'No. Zero-config mode is the default. If .docbridge.json is absent, DocBridge scans Markdown files across the branch (ignoring node_modules, .git, .github, dist, build, and similar output folders) and creates one Google Doc per top-level directory.',
  },
  {
    question: 'Can DocBridge read other files in my Google Drive?',
    answer:
      'No. DocBridge uses only Google’s drive.file OAuth scope, which restricts API access strictly to the Drive folder and Google Docs created by DocBridge itself.',
  },
  {
    question: 'Can I self-host DocBridge on my own Cloudflare account?',
    answer:
      'Yes. DocBridge is MIT-licensed open source and runs on Cloudflare Workers and D1 (within the Workers Free tier). You can deploy it directly from github.com/0xdidi/docbridge.',
  },
];

export function handleGuidePage(env: Env): Response {
  const baseUrl = normalizeAppUrl(env.APP_URL);
  const canonicalUrl = `${baseUrl}${GUIDE_PATH}`;
  const title =
    'How to Sync GitHub Docs to Google Docs, Google Drive, and NotebookLM (Gemini) — DocBridge';
  const description =
    'Step-by-step guide to syncing GitHub Markdown docs to native Google Docs in Google Drive and keeping NotebookLM and Gemini notebooks updated automatically on every push.';

  const howToSteps = [
    {
      name: 'Sign in with GitHub',
      text: 'Open DocBridge and sign in with your GitHub account.',
      url: `${canonicalUrl}#step-1-sign-in`,
    },
    {
      name: 'Authorize repositories with the DocBridge GitHub App',
      text: 'Install the DocBridge GitHub App on the public or private repositories whose Markdown files you want to sync.',
      url: `${canonicalUrl}#step-2-github-app`,
    },
    {
      name: 'Connect Google Drive with drive.file scope',
      text: 'Authorize Google Drive access using the minimal drive.file permission so DocBridge can manage only the folder and Docs it creates.',
      url: `${canonicalUrl}#step-3-google-drive`,
    },
    {
      name: 'Create a bridge for your repository and branch',
      text: 'Select a repository, choose the branch, and click Create bridge. Initial sync runs automatically and creates your Google Drive folder and native Google Docs.',
      url: `${canonicalUrl}#step-4-create-bridge`,
    },
    {
      name: 'Attach the Google Docs to NotebookLM or Gemini',
      text: 'In NotebookLM or Gemini, choose Add sources from Google Drive and select the synced Google Docs. Future pushes update those same Doc IDs in place.',
      url: `${canonicalUrl}#notebooklm-gemini`,
    },
  ];

  const jsonLd: Record<string, unknown>[] = [
    {
      '@context': 'https://schema.org',
      '@type': 'TechArticle',
      headline: 'How to Sync GitHub Docs to Google Docs, Google Drive, and NotebookLM (Gemini)',
      description,
      datePublished: `${GUIDE_PUBLISHED}T00:00:00Z`,
      dateModified: `${GUIDE_PUBLISHED}T00:00:00Z`,
      author: {
        '@type': 'Person',
        name: 'Great Anthony',
        url: 'https://github.com/0xdidi',
      },
      publisher: {
        '@type': 'Organization',
        name: 'DocBridge',
        url: baseUrl,
        logo: {
          '@type': 'ImageObject',
          url: `${baseUrl}/icon.png`,
        },
      },
      mainEntityOfPage: canonicalUrl,
      image: `${baseUrl}/icon.png`,
      keywords: [
        'sync github docs to google docs',
        'sync github docs to google drive',
        'sync github docs to notebooklm',
        'sync github docs to gemini',
        'markdown to google docs',
      ],
    },
    {
      '@context': 'https://schema.org',
      '@type': 'HowTo',
      name: 'How to sync GitHub docs to Google Docs, Google Drive, and NotebookLM',
      description,
      totalTime: 'PT5M',
      step: howToSteps.map((step, index) => ({
        '@type': 'HowToStep',
        position: index + 1,
        name: step.name,
        text: step.text,
        url: step.url,
      })),
    },
    {
      '@context': 'https://schema.org',
      '@type': 'FAQPage',
      mainEntity: FAQS.map((faq) => ({
        '@type': 'Question',
        name: faq.question,
        acceptedAnswer: {
          '@type': 'Answer',
          text: faq.answer,
        },
      })),
    },
  ];

  const faqHtml = FAQS.map(
    (faq) => `
      <div class="faq-item">
        <h3>${faq.question}</h3>
        <p>${faq.answer}</p>
      </div>`,
  ).join('\n');

  const content = `
    <article>
      <p class="meta-line">Guide · Updated December 7, 2026 · 5 min setup</p>
      <h1>How to sync GitHub docs to Google Docs, Google Drive, and NotebookLM (Gemini)</h1>
      <p class="lead">
        Most workflows that copy Markdown files from GitHub into Google Drive break as soon as a
        repository changes: you either re-upload raw <code>.md</code> files by hand or overwrite
        files and lose your Google Doc IDs. DocBridge converts repository Markdown into native
        Google Docs inside a dedicated Google Drive folder and updates those exact Docs in place
        on every <code>git push</code>, so NotebookLM and Gemini sources stay connected.
      </p>

      <div class="row" style="margin: 20px 0 24px;">
        <a class="btn" href="/app">Connect a repository</a>
        <a class="btn secondary" href="https://github.com/0xdidi/docbridge" target="_blank" rel="noreferrer">View source on GitHub</a>
      </div>

      <nav class="toc" aria-label="On this page">
        <strong>In this guide</strong>
        <ul>
          <li><a href="#why-native-google-docs">1. Why native Google Docs matter for Drive and NotebookLM</a></li>
          <li><a href="#sync-github-to-google-docs-drive">2. Syncing GitHub docs to Google Drive and Google Docs</a></li>
          <li><a href="#notebooklm-gemini">3. Syncing GitHub docs to NotebookLM and Gemini</a></li>
          <li><a href="#config-modes">4. Zero-config, minimal config, or custom groups</a></li>
          <li><a href="#security-self-hosting">5. Permissions, privacy, and self-hosting</a></li>
          <li><a href="#faq">6. Frequently asked questions</a></li>
        </ul>
      </nav>

      <h2 id="why-native-google-docs">1. Why native Google Docs matter for Google Drive and NotebookLM</h2>
      <p>
        If your goal is simply mirroring Markdown files into Google Drive, uploading raw
        <code>.md</code> blobs gets you halfway there — until you try to read them on mobile, share
        formatted docs with teammates, or attach them as live sources in NotebookLM or Gemini.
      </p>
      <ul>
        <li>
          <strong>NotebookLM Google Drive sync expects native Google formats.</strong> Native Google
          Docs are indexed directly from Google Drive and preserve their document ID across edits.
        </li>
        <li>
          <strong>In-place updates keep links and notebooks intact.</strong> Instead of deleting and
          re-creating files, DocBridge rewrites the contents of the existing Google Doc via the Google
          Docs API (<code>documents.batchUpdate</code>). Bookmarks, Drive sharing permissions, and
          NotebookLM attachments stay pinned to the same document URL.
        </li>
        <li>
          <strong>Bundling respects document limits.</strong> Grouping docs by folder keeps sources
          focused so you avoid hitting NotebookLM’s source count limit and Google Docs’
          1.02-million-character ceiling.
        </li>
      </ul>

      <h2 id="sync-github-to-google-docs-drive">2. Step-by-step: Syncing GitHub docs to Google Drive and Google Docs</h2>
      <p>You can connect any repository in under five minutes with no CI workflow or config file required.</p>

      <ol>
        <li id="step-1-sign-in">
          <strong>Sign in with GitHub.</strong> Visit <a href="/app">docbridge.greatanthony.com</a>
          and click <strong>Sign in with GitHub</strong>.
        </li>
        <li id="step-2-github-app">
          <strong>Install the DocBridge GitHub App.</strong> From the dashboard, click
          <strong>Install / manage GitHub App</strong> and grant read-only Contents &amp; Metadata
          access to the repositories you want synced (public or private).
        </li>
        <li id="step-3-google-drive">
          <strong>Connect Google Drive.</strong> Click <strong>Connect Google Drive</strong>.
          DocBridge requests only Google’s <code>https://www.googleapis.com/auth/drive.file</code>
          scope, which allows creating and editing only the folder and Google Docs created by DocBridge.
        </li>
        <li id="step-4-create-bridge">
          <strong>Create a bridge.</strong> Choose your repository and branch (for example,
          <code>main</code>), optionally specify a Drive folder name, and submit. DocBridge runs the
          initial sync immediately, creates the Drive folder, and generates one native Google Doc per
          documentation group.
        </li>
        <li id="step-5-auto-sync">
          <strong>Push commits normally.</strong> Every push to the configured branch sends a
          GitHub webhook to DocBridge. DocBridge hashes each bundle with SHA-256, skips unchanged
          groups, and updates modified Google Docs in place via <code>documents.batchUpdate</code>.
        </li>
      </ol>

      <div class="callout">
        <p>
          <strong>Tip:</strong> Want to trigger a manual refresh after changing a manifest? Click
          <strong>Sync now</strong> next to any bridge in your <a href="/app">Dashboard</a>.
        </p>
      </div>

      <h2 id="notebooklm-gemini">3. Step-by-step: Syncing GitHub docs to NotebookLM and Gemini</h2>
      <p>
        Once your repository’s Google Docs exist in Google Drive, attaching them to NotebookLM or a
        Gemini Gem takes two clicks:
      </p>
      <ol>
        <li>Open <a href="https://notebooklm.google.com" target="_blank" rel="noreferrer">NotebookLM</a> (or Gemini with the Google Drive extension enabled) and open your notebook.</li>
        <li>Click <strong>Add sources</strong> &rarr; <strong>Google Drive</strong>, then open the folder DocBridge created (named after your repo or your manifest’s <code>folderName</code>).</li>
        <li>Select the native Google Docs you want in your notebook and click <strong>Insert</strong>.</li>
      </ol>
      <p>
        From that point forward, you never need to download Markdown files or re-upload PDFs. Whenever
        code and docs merge on GitHub, DocBridge updates the Google Docs in place in Drive. Inside
        NotebookLM, clicking the Google Drive source refresh button pulls the updated Google Doc text
        straight into your notebook while preserving your saved notes and chat history.
      </p>

      <h2 id="config-modes">4. Configuration levels: Zero-config, minimal, or custom groups</h2>
      <p>
        DocBridge works with no repository configuration at all, or you can commit an optional
        <code>.docbridge.json</code> file to control file filtering and grouping.
      </p>

      <div class="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Mode</th>
              <th>What you add</th>
              <th>How Google Docs are organized</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td><strong>Zero config</strong></td>
              <td>Nothing</td>
              <td>Auto-discovers <code>**/*.md</code> / <code>**/*.mdx</code> (skipping <code>node_modules</code>, <code>.git</code>, <code>dist</code>, etc.) into one Doc per top-level folder (<code>Root Docs</code>, <code>docs</code>, <code>guides</code>).</td>
            </tr>
            <tr>
              <td><strong>Minimal config</strong></td>
              <td><code>include</code>, <code>exclude</code>, <code>groupBy</code></td>
              <td>Filter paths with globs and set <code>"groupBy": "folder"</code> (default) or <code>"groupBy": "single"</code> for one combined Doc.</td>
            </tr>
            <tr>
              <td><strong>Explicit groups</strong></td>
              <td><code>groups</code> array</td>
              <td>Define named Google Docs (for example <code>01 - Architecture</code>, <code>02 - API</code>) mapped to exact glob patterns.</td>
            </tr>
            <tr>
              <td><strong>Individual docs</strong></td>
              <td><code>"combine": false</code> or <code>"groupBy": "file"</code></td>
              <td>Creates one standalone native Google Doc per Markdown file instead of combining files together.</td>
            </tr>
          </tbody>
        </table>
      </div>

      <h3>Minimal config example (no <code>groups</code> needed)</h3>
      <pre>{
  "version": 1,
  "folderName": "My Project Docs",
  "include": ["README.md", "docs/**/*.md"],
  "exclude": ["docs/archive/**"],
  "groupBy": "folder"
}</pre>

      <h3>Explicit groups example</h3>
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

      <h2 id="security-self-hosting">5. Permissions, privacy, and self-hosting</h2>
      <ul>
        <li>
          <strong>Minimal Google scope:</strong> Uses <code>drive.file</code> rather than full Drive
          read access, so DocBridge cannot list, read, or modify any other document in your Google
          Drive.
        </li>
        <li>
          <strong>Encrypted tokens, no stored doc bodies:</strong> OAuth tokens are encrypted at rest
          with AES-256-GCM in Cloudflare D1. Markdown contents stream transiently during sync jobs and
          only metadata (titles, file counts, character counts, and SHA-256 hashes) is stored. Read the
          <a href="/privacy">Privacy Policy</a> for full details.
        </li>
        <li>
          <strong>MIT open source:</strong> Inspect the source or deploy your own instance on
          Cloudflare Workers and D1 from <a href="https://github.com/0xdidi/docbridge" target="_blank" rel="noreferrer">github.com/0xdidi/docbridge</a>.
        </li>
      </ul>

      <h2 id="faq">6. Frequently asked questions</h2>
      <div class="card">
        ${faqHtml}
      </div>

      <div class="card" style="margin-top: 28px;">
        <h2 style="margin-top: 0;">Ready to bridge your docs?</h2>
        <p>Connect a repository in a couple of minutes — no <code>.docbridge.json</code> file required.</p>
        <div class="row">
          <a class="btn" href="/app">Open Dashboard</a>
          <a class="btn secondary" href="https://github.com/0xdidi/docbridge" target="_blank" rel="noreferrer">Source on GitHub</a>
        </div>
      </div>
    </article>
  `;

  return htmlResponse(
    layout(title, content, {
      seo: {
        description,
        canonicalUrl,
        ogType: 'article',
        publishedTime: `${GUIDE_PUBLISHED}T00:00:00Z`,
        modifiedTime: `${GUIDE_PUBLISHED}T00:00:00Z`,
        jsonLd,
      },
    }),
    200,
    'public, max-age=3600',
  );
}
