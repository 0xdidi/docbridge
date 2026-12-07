import assert from 'node:assert/strict';
import test from 'node:test';
import worker from '../src/index.ts';
import { GUIDE_PATH } from '../src/routes/guide.ts';
import type { Env } from '../src/types.ts';

const noopCtx = {
  waitUntil() {},
  passThroughOnException() {},
} as unknown as ExecutionContext;

const mockEnv = {
  APP_URL: 'https://docbridge.greatanthony.com',
  SESSION_SECRET: '00112233445566778899aabbccddeeff00112233445566778899aabbccddeeff',
} as Env;

function extractJsonLd(html: string): Array<Record<string, unknown>> {
  const blocks: Array<Record<string, unknown>> = [];
  const regex = /<script type="application\/ld\+json">([\s\S]*?)<\/script>/g;
  for (const match of html.matchAll(regex)) {
    blocks.push(JSON.parse(match[1]) as Record<string, unknown>);
  }
  return blocks;
}

test('GET /robots.txt serves crawler rules and sitemap URL', async () => {
  const res = await worker.fetch(
    new Request('https://docbridge.greatanthony.com/robots.txt'),
    mockEnv,
    noopCtx,
  );
  assert.equal(res.status, 200);
  assert.equal(res.headers.get('content-type'), 'text/plain; charset=utf-8');
  const body = await res.text();
  assert.match(body, /Allow: \//);
  assert.match(body, /Disallow: \/api\//);
  assert.match(body, /Disallow: \/app/);
  assert.match(body, /Sitemap: https:\/\/docbridge\.greatanthony\.com\/sitemap\.xml/);
});

test('GET /sitemap.xml serves valid XML listing landing, guide, privacy, and terms', async () => {
  const res = await worker.fetch(
    new Request('https://docbridge.greatanthony.com/sitemap.xml'),
    mockEnv,
    noopCtx,
  );
  assert.equal(res.status, 200);
  assert.equal(res.headers.get('content-type'), 'application/xml; charset=utf-8');
  const xml = await res.text();
  assert.match(xml, /<urlset xmlns="http:\/\/www\.sitemaps\.org\/schemas\/sitemap\/0\.9">/);
  assert.match(xml, /<loc>https:\/\/docbridge\.greatanthony\.com\/<\/loc>/);
  assert.match(
    xml,
    /<loc>https:\/\/docbridge\.greatanthony\.com\/guides\/sync-github-docs-to-google-docs-drive-notebooklm<\/loc>/,
  );
  assert.match(xml, /<loc>https:\/\/docbridge\.greatanthony\.com\/privacy<\/loc>/);
  assert.match(xml, /<loc>https:\/\/docbridge\.greatanthony\.com\/terms<\/loc>/);
});

test('GET /guide and /guides permanently redirect to canonical guide URL', async () => {
  for (const shortPath of ['/guide', '/guides']) {
    const res = await worker.fetch(
      new Request(`https://docbridge.greatanthony.com${shortPath}`),
      mockEnv,
      noopCtx,
    );
    assert.equal(res.status, 301);
    assert.equal(
      res.headers.get('location'),
      `https://docbridge.greatanthony.com${GUIDE_PATH}`,
    );
  }
});

test('GET guide page serves SEO tags, structured JSON-LD, and core topic coverage', async () => {
  const res = await worker.fetch(
    new Request(`https://docbridge.greatanthony.com${GUIDE_PATH}`),
    mockEnv,
    noopCtx,
  );
  assert.equal(res.status, 200);
  assert.equal(res.headers.get('content-type'), 'text/html; charset=utf-8');
  assert.match(res.headers.get('cache-control') ?? '', /public/);

  const html = await res.text();
  assert.match(
    html,
    /<link rel="canonical" href="https:\/\/docbridge\.greatanthony\.com\/guides\/sync-github-docs-to-google-docs-drive-notebooklm" \/>/,
  );
  assert.match(html, /<meta name="description" content="[^"]+" \/>/);
  assert.match(html, /<meta property="og:type" content="article" \/>/);
  assert.match(
    html,
    /<meta property="og:image" content="https:\/\/docbridge\.greatanthony\.com\/icon\.png" \/>/,
  );
  assert.match(html, /<meta name="twitter:card" content="summary" \/>/);

  const jsonLd = extractJsonLd(html);
  assert.equal(jsonLd.length, 3);
  const types = jsonLd.map((item) => item['@type']);
  assert.deepEqual(types, ['TechArticle', 'HowTo', 'FAQPage']);

  const howTo = jsonLd[1] as { step: Array<{ name: string }> };
  assert.equal(howTo.step.length, 5);
  const faq = jsonLd[2] as { mainEntity: Array<{ name: string }> };
  assert.equal(faq.mainEntity.length, 6);

  for (const term of [
    'Google Docs',
    'Google Drive',
    'NotebookLM',
    'Gemini',
    'drive.file',
    'documents.batchUpdate',
    '.docbridge.json',
  ]) {
    assert.ok(html.includes(term), `Expected guide to mention ${term}`);
  }
});

test('GET / includes canonical URL, meta description, SoftwareApplication JSON-LD, and guide link', async () => {
  const res = await worker.fetch(
    new Request('https://docbridge.greatanthony.com/'),
    mockEnv,
    noopCtx,
  );
  assert.equal(res.status, 200);
  const html = await res.text();
  assert.match(html, /<link rel="canonical" href="https:\/\/docbridge\.greatanthony\.com\/" \/>/);
  assert.match(html, /<meta name="description" content="[^"]+" \/>/);
  assert.ok(html.includes(`href="${GUIDE_PATH}"`), 'Expected landing page to link to guide');

  const jsonLd = extractJsonLd(html);
  assert.equal(jsonLd.length, 1);
  assert.equal(jsonLd[0]['@type'], 'SoftwareApplication');
});

test('GET /privacy and /terms include canonical URLs and meta descriptions', async () => {
  for (const path of ['/privacy', '/terms']) {
    const res = await worker.fetch(
      new Request(`https://docbridge.greatanthony.com${path}`),
      mockEnv,
      noopCtx,
    );
    assert.equal(res.status, 200);
    const html = await res.text();
    assert.match(
      html,
      new RegExp(`<link rel="canonical" href="https://docbridge\\.greatanthony\\.com${path}" />`),
    );
    assert.match(html, /<meta name="description" content="[^"]+" \/>/);
  }
});
