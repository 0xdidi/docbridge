import assert from 'node:assert/strict';
import test from 'node:test';
import {
  bundleGroupMarkdown,
  createDefaultManifest,
  demoteMarkdownHeadings,
  findAffectedGroups,
  formatDateShort,
  formatDateUtc,
  GOOGLE_DOC_MAX_CHARS,
  matchGlob,
  parseManifest,
  resolveGroups,
} from '../src/lib/manifest.ts';

const SAMPLE_MANIFEST = JSON.stringify({
  version: 1,
  folderName: 'Noteboxd Docs',
  exclude: ['meta/docs/archive/**', 'prototypes/**', 'meta/legal/08_PREVIEW.md'],
  groups: [
    {
      id: '01-overview',
      title: '01 - Overview',
      include: ['README.md', 'meta/docs/PRD.md'],
    },
    {
      id: '02-legal',
      title: '02 - Legal',
      include: ['meta/legal/*.md'],
    },
    {
      id: '03-plugins',
      title: '03 - Plugins',
      include: ['plugins/noteboxd/**/*.md'],
    },
  ],
});

test('matchGlob handles exact, single-star, and double-star patterns', () => {
  assert.equal(matchGlob('README.md', 'README.md'), true);
  assert.equal(matchGlob('meta/legal/*.md', 'meta/legal/01_PRIVACY.md'), true);
  assert.equal(matchGlob('meta/legal/*.md', 'meta/legal/sub/01_PRIVACY.md'), false);
  assert.equal(matchGlob('meta/docs/archive/**', 'meta/docs/archive/aws/OLD.md'), true);
  assert.equal(matchGlob('plugins/noteboxd/**/*.md', 'plugins/noteboxd/README.md'), true);
  assert.equal(
    matchGlob('plugins/noteboxd/**/*.md', 'plugins/noteboxd/skills/finder/SKILL.md'),
    true,
  );
});

test('resolveGroups applies excludes and preserves deterministic ordering', () => {
  const manifest = parseManifest(SAMPLE_MANIFEST);
  const paths = [
    'plugins/noteboxd/skills/finder/SKILL.md',
    'meta/legal/08_PREVIEW.md',
    'meta/legal/02_TERMS.md',
    'meta/legal/01_PRIVACY.md',
    'meta/docs/archive/old.md',
    'README.md',
    'prototypes/README.md',
  ];

  const groups = resolveGroups(manifest, paths);
  assert.deepEqual(groups[0].files, ['README.md']);
  assert.deepEqual(groups[1].files, ['meta/legal/01_PRIVACY.md', 'meta/legal/02_TERMS.md']);
  assert.deepEqual(groups[2].files, ['plugins/noteboxd/skills/finder/SKILL.md']);
});

test('findAffectedGroups returns impacted groups or all groups when manifest changes', () => {
  const manifest = parseManifest(SAMPLE_MANIFEST);
  const repoPaths = [
    'README.md',
    'meta/docs/PRD.md',
    'meta/legal/01_PRIVACY.md',
    'plugins/noteboxd/README.md',
  ];

  const one = findAffectedGroups(manifest, repoPaths, ['meta/legal/01_PRIVACY.md']);
  assert.deepEqual(
    one.map((g) => g.id),
    ['02-legal'],
  );

  // Deleted file in a group still matches its include glob so the group refreshes.
  const deleted = findAffectedGroups(manifest, ['README.md'], ['meta/docs/PRD.md']);
  assert.deepEqual(
    deleted.map((g) => g.id),
    ['01-overview'],
  );

  const all = findAffectedGroups(manifest, repoPaths, ['.docbridge.json']);
  assert.equal(all.length, 3);
});

test('bundleGroupMarkdown differentiates documents consistently and enforces Google Doc char limit', () => {
  const md = bundleGroupMarkdown(
    { id: '01-overview', title: '01 - Overview' },
    [
      { path: 'README.md', content: '# Noteboxd\n\n## Intro\n\nHello world.' },
      { path: 'IDEA.md', content: 'A fragrance graph.' },
    ],
    { repo: '0xdidi/noteboxd', branch: 'main', commitSha: 'abcdef123456', syncedAt: '2026-12-07T15:00:00Z' },
  );

  assert.match(md, /^# 01 - Overview\n/);
  assert.match(md, /0xdidi\/noteboxd \(main @ abcdef1\)/);
  assert.match(md, /## Table of Contents\n\n1\. README\.md\n2\. IDEA\.md/);
  assert.match(md, /=== BEGIN DOCUMENT 1 OF 2: README\.md ===/);
  assert.match(md, /# Document 1 of 2: README\.md/);
  assert.match(md, /Path: README\.md\nRepository: 0xdidi\/noteboxd \(main @ abcdef1\)\nBundle: 01 - Overview \(1 of 2\)/);
  assert.match(md, /\n## Noteboxd\n\n### Intro\n/);
  assert.match(md, /=== END DOCUMENT 1 OF 2: README\.md ===/);
  assert.match(md, /=== BEGIN DOCUMENT 2 OF 2: IDEA\.md ===/);
  assert.match(md, /# Document 2 of 2: IDEA\.md/);
  assert.match(md, /=== END DOCUMENT 2 OF 2: IDEA\.md ===/);

  const emptyDoc = bundleGroupMarkdown(
    { id: 'empty', title: 'Empty' },
    [{ path: 'EMPTY.md', content: '   \n\n' }],
    { repo: 'o/r', branch: 'main' },
  );
  assert.match(emptyDoc, /\(Empty file\)/);

  assert.throws(() =>
    bundleGroupMarkdown(
      { id: 'huge', title: 'Huge' },
      [{ path: 'big.md', content: 'x'.repeat(GOOGLE_DOC_MAX_CHARS + 1) }],
      { repo: 'o/r', branch: 'main' },
    ),
  );
});

test('demoteMarkdownHeadings shifts outer headings down by one and preserves fenced code blocks', () => {
  const input = [
    '# H1',
    '## H2',
    '###### H6',
    '```sh',
    '# shell comment stays unchanged',
    '```',
    '~~~md',
    '# nested example stays unchanged',
    '```',
    '# still inside tilde fence',
    '~~~',
    '# Trailing H1',
  ].join('\n');

  const expected = [
    '## H1',
    '### H2',
    '###### H6',
    '```sh',
    '# shell comment stays unchanged',
    '```',
    '~~~md',
    '# nested example stays unchanged',
    '```',
    '# still inside tilde fence',
    '~~~',
    '## Trailing H1',
  ].join('\n');

  assert.equal(demoteMarkdownHeadings(input), expected);
});

test('parseManifest rejects duplicate group ids and invalid version', () => {
  assert.throws(() => parseManifest('{"version":2,"groups":[]}'));
  assert.throws(() =>
    parseManifest(
      JSON.stringify({
        version: 1,
        groups: [
          { id: 'a', title: 'A', include: ['a.md'] },
          { id: 'a', title: 'B', include: ['b.md'] },
        ],
      }),
    ),
  );
});

test('createDefaultManifest auto-groups markdown by top-level folder and skips noise dirs', () => {
  const manifest = createDefaultManifest('Demo Docs');
  const paths = [
    'README.md',
    'CHANGELOG.md',
    'docs/intro.md',
    'docs/sub/api.mdx',
    'guides/start.md',
    'node_modules/pkg/README.md',
    '.github/ISSUE_TEMPLATE/bug.md',
    'dist/README.md',
    'src/index.ts',
  ];

  const groups = resolveGroups(manifest, paths);
  assert.deepEqual(
    groups.map((g) => ({ id: g.id, title: g.title, files: g.files })),
    [
      { id: 'root', title: 'Root Docs', files: ['CHANGELOG.md', 'README.md'] },
      { id: 'docs', title: 'docs', files: ['docs/intro.md', 'docs/sub/api.mdx'] },
      { id: 'guides', title: 'guides', files: ['guides/start.md'] },
    ],
  );

  const affected = findAffectedGroups(manifest, paths, ['docs/intro.md', 'node_modules/pkg/README.md']);
  assert.deepEqual(
    affected.map((g) => g.id),
    ['docs'],
  );
});

test('minimal manifest without groups supports folder and single modes', () => {
  const repoPaths = ['README.md', 'docs/a.md', 'docs/archive/old.md'];

  const byFolder = parseManifest(
    JSON.stringify({
      include: ['README.md', 'docs/**/*.md'],
      exclude: ['docs/archive/**'],
    }),
  );
  assert.deepEqual(
    resolveGroups(byFolder, repoPaths).map((g) => ({ id: g.id, files: g.files })),
    [
      { id: 'root', files: ['README.md'] },
      { id: 'docs', files: ['docs/a.md'] },
    ],
  );

  const single = parseManifest(
    JSON.stringify({
      folderName: 'All Project Docs',
      include: ['README.md', 'docs/**/*.md'],
      exclude: ['docs/archive/**'],
      groupBy: 'single',
    }),
  );
  assert.deepEqual(resolveGroups(single, repoPaths), [
    { id: 'all-docs', title: 'All Project Docs', files: ['docs/a.md', 'README.md'] },
  ]);
  assert.equal(findAffectedGroups(single, repoPaths, ['docs/a.md']).length, 1);
  assert.equal(findAffectedGroups(single, repoPaths, ['docs/archive/old.md']).length, 0);
});

test('individual docs mode via combine=false or groupBy=file creates one group per file', () => {
  const repoPaths = ['README.md', 'docs/api/auth.mdx', 'docs/archive/old.md', 'node_modules/pkg/README.md'];

  const byCombineFalse = parseManifest(
    JSON.stringify({
      combine: false,
      exclude: ['docs/archive/**'],
    }),
  );
  const resolved = resolveGroups(byCombineFalse, repoPaths);
  assert.deepEqual(resolved, [
    {
      id: 'file:docs/api/auth.mdx',
      title: 'docs / api / auth',
      files: ['docs/api/auth.mdx'],
      mode: 'individual',
    },
    {
      id: 'file:README.md',
      title: 'README',
      files: ['README.md'],
      mode: 'individual',
    },
  ]);

  const byFile = parseManifest(JSON.stringify({ groupBy: 'file', exclude: ['docs/archive/**'] }));
  assert.deepEqual(resolveGroups(byFile, repoPaths), resolved);

  // Explicit groups + combine: false deduplicates across groups in sorted path order.
  const combinedGroupsDisabled = parseManifest(
    JSON.stringify({
      combine: false,
      groups: [
        { id: 'a', title: 'A', include: ['README.md', 'docs/**/*.mdx'] },
        { id: 'b', title: 'B', include: ['README.md'] },
      ],
    }),
  );
  assert.equal(resolveGroups(combinedGroupsDisabled, repoPaths).length, 2);

  assert.deepEqual(
    findAffectedGroups(byCombineFalse, repoPaths, ['docs/api/auth.mdx']).map((g) => g.id),
    ['file:docs/api/auth.mdx'],
  );
  assert.equal(findAffectedGroups(byCombineFalse, repoPaths, ['.docbridge.json']).length, 2);
});

test('parseManifest rejects invalid combine combinations', () => {
  assert.throws(() => parseManifest('{"combine":"no"}'));
  assert.throws(() => parseManifest('{"combine":false,"groupBy":"single"}'));
  assert.throws(() => parseManifest('{"combine":false,"groupBy":"folder"}'));
});

test('bundleGroupMarkdown renders standalone document without delimiters in individual mode', () => {
  const md = bundleGroupMarkdown(
    { id: 'file:docs/intro.md', title: 'docs / intro', mode: 'individual' },
    [{ path: 'docs/intro.md', content: '# Welcome\n\n## Details\n\nBody text.' }],
    { repo: '0xdidi/demo', branch: 'main', commitSha: '1234567890', syncedAt: '2026-12-07T15:00:00Z' },
  );

  assert.match(md, /^Source: 0xdidi\/demo \(main @ 1234567\) · docs\/intro\.md\n/);
  assert.match(md, /\n# Welcome\n\n## Details\n\nBody text\.$/);
  assert.doesNotMatch(md, /Table of Contents/);
  assert.doesNotMatch(md, /=== BEGIN DOCUMENT/);

  const empty = bundleGroupMarkdown(
    { id: 'file:empty.md', title: 'empty', mode: 'individual' },
    [{ path: 'empty.md', content: '\n  \n' }],
    { repo: '0xdidi/demo', branch: 'main' },
  );
  assert.match(empty, /\(Empty file\)$/);

  assert.throws(() =>
    bundleGroupMarkdown(
      { id: 'file:huge.md', title: 'huge', mode: 'individual' },
      [{ path: 'huge.md', content: 'x'.repeat(GOOGLE_DOC_MAX_CHARS + 1) }],
      { repo: 'o/r', branch: 'main' },
    ),
  );
});

test('formatDateShort and formatDateUtc normalize timestamps to UTC and handle invalid inputs', () => {
  assert.equal(formatDateShort('2026-12-07T20:21:59+01:00'), '2026-12-07');
  assert.equal(formatDateUtc('2026-12-07T20:21:59+01:00'), '2026-12-07 19:21 UTC');
  assert.equal(formatDateShort(null), null);
  assert.equal(formatDateUtc('not-a-date'), null);
});

test('bundleGroupMarkdown includes hybrid last-updated dates in combined and individual modes', () => {
  const combined = bundleGroupMarkdown(
    { id: 'docs', title: 'Docs' },
    [
      {
        path: 'docs/a.md',
        content: '# Alpha',
        lastUpdatedAt: '2026-12-07T19:21:59Z',
      },
      {
        path: 'docs/b.md',
        content: '# Beta',
        lastUpdatedAt: null,
      },
    ],
    { repo: '0xdidi/demo', branch: 'main', commitSha: 'abcdef1', syncedAt: '2026-12-07T20:00:00Z' },
  );

  assert.match(combined, /1\. docs\/a\.md \(updated 2026-12-07\)\n2\. docs\/b\.md\n/);
  assert.match(combined, /Path: docs\/a\.md\nLast updated: 2026-12-07 19:21 UTC\nRepository:/);
  assert.match(combined, /Path: docs\/b\.md\nRepository:/);

  const individual = bundleGroupMarkdown(
    { id: 'file:docs/a.md', title: 'docs / a', mode: 'individual' },
    [{ path: 'docs/a.md', content: '# Alpha', lastUpdatedAt: '2026-12-07T19:21:59Z' }],
    { repo: '0xdidi/demo', branch: 'main', commitSha: 'abcdef1', syncedAt: '2026-12-07T20:00:00Z' },
  );

  assert.match(
    individual,
    /^Source: 0xdidi\/demo \(main @ abcdef1\) · docs\/a\.md\nLast updated: 2026-12-07 19:21 UTC\nSynced: 2026-12-07T20:00:00Z\n/,
  );
});
