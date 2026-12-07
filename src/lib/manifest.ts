export const GOOGLE_DOC_MAX_CHARS = 1_020_000;
export const BUNDLE_FORMAT_VERSION = 3;
export const DOCUMENT_BEGIN_PREFIX = '=== BEGIN DOCUMENT ';
export const DOCUMENT_END_PREFIX = '=== END DOCUMENT ';

export const DEFAULT_AUTO_INCLUDE = ['**/*.md', '**/*.mdx'];

export const DEFAULT_AUTO_EXCLUDE = [
  'node_modules/**',
  '.git/**',
  '.github/**',
  'dist/**',
  'build/**',
  '.next/**',
  '.nuxt/**',
  '.svelte-kit/**',
  '.wrangler/**',
  '.vercel/**',
  'coverage/**',
  'vendor/**',
  'target/**',
  'out/**',
];

export type ManifestGroupBy = 'folder' | 'single' | 'file';
export type ResolvedGroupMode = 'combined' | 'individual';

export interface ManifestGroup {
  id: string;
  title: string;
  include: string[];
  exclude?: string[];
}

export interface DocBridgeManifest {
  version: 1;
  folderName?: string;
  include?: string[];
  exclude?: string[];
  combine?: boolean;
  groupBy?: ManifestGroupBy;
  groups?: ManifestGroup[];
}

export interface ResolvedGroup {
  id: string;
  title: string;
  files: string[];
  mode?: ResolvedGroupMode;
}

export interface BundledFile {
  path: string;
  content: string;
  lastUpdatedAt?: string | null;
}

export function formatDateShort(iso?: string | null): string | null {
  if (!iso) return null;
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return null;
  return d.toISOString().slice(0, 10);
}

export function formatDateUtc(iso?: string | null): string | null {
  if (!iso) return null;
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return null;
  const s = d.toISOString();
  return `${s.slice(0, 10)} ${s.slice(11, 16)} UTC`;
}

export function createDefaultManifest(folderName?: string): DocBridgeManifest {
  return {
    version: 1,
    folderName: folderName?.trim() || undefined,
    include: [...DEFAULT_AUTO_INCLUDE],
    exclude: [...DEFAULT_AUTO_EXCLUDE],
    groupBy: 'folder',
  };
}

export function parseManifest(raw: string): DocBridgeManifest {
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch (err) {
    throw new Error(`Invalid JSON in manifest: ${(err as Error).message}`);
  }

  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw new Error('Manifest must be a JSON object');
  }
  const obj = parsed as Record<string, unknown>;
  if (obj.version !== undefined && obj.version !== 1) {
    throw new Error('Manifest "version" must be 1');
  }
  if (obj.folderName !== undefined && typeof obj.folderName !== 'string') {
    throw new Error('Manifest "folderName" must be a string');
  }
  if (obj.include !== undefined && (!isStringArray(obj.include) || obj.include.length === 0)) {
    throw new Error('Manifest "include" must be a non-empty array of strings');
  }
  if (obj.exclude !== undefined && !isStringArray(obj.exclude)) {
    throw new Error('Manifest "exclude" must be an array of strings');
  }
  if (obj.combine !== undefined && typeof obj.combine !== 'boolean') {
    throw new Error('Manifest "combine" must be a boolean');
  }
  if (
    obj.groupBy !== undefined &&
    obj.groupBy !== 'folder' &&
    obj.groupBy !== 'single' &&
    obj.groupBy !== 'file'
  ) {
    throw new Error('Manifest "groupBy" must be "folder", "single", or "file"');
  }
  if (obj.combine === false && (obj.groupBy === 'folder' || obj.groupBy === 'single')) {
    throw new Error(
      'Manifest cannot set "combine": false together with "groupBy": "folder" or "single"',
    );
  }

  let groups: ManifestGroup[] | undefined;
  if (obj.groups !== undefined) {
    if (!Array.isArray(obj.groups) || obj.groups.length === 0) {
      throw new Error('Manifest "groups" must be a non-empty array when provided');
    }

    const seenIds = new Set<string>();
    groups = obj.groups.map((item, idx) => {
      if (!item || typeof item !== 'object') {
        throw new Error(`groups[${idx}] must be an object`);
      }
      const g = item as Record<string, unknown>;
      if (typeof g.id !== 'string' || !g.id.trim()) {
        throw new Error(`groups[${idx}].id must be a non-empty string`);
      }
      if (seenIds.has(g.id)) {
        throw new Error(`Duplicate group id "${g.id}"`);
      }
      seenIds.add(g.id);
      if (typeof g.title !== 'string' || !g.title.trim()) {
        throw new Error(`groups[${idx}].title must be a non-empty string`);
      }
      if (!isStringArray(g.include) || g.include.length === 0) {
        throw new Error(`groups[${idx}].include must be a non-empty string array`);
      }
      if (g.exclude !== undefined && !isStringArray(g.exclude)) {
        throw new Error(`groups[${idx}].exclude must be an array of strings`);
      }
      return {
        id: g.id.trim(),
        title: g.title.trim(),
        include: g.include,
        exclude: g.exclude,
      };
    });
  }

  return {
    version: 1,
    folderName: typeof obj.folderName === 'string' ? obj.folderName.trim() || undefined : undefined,
    include: obj.include,
    exclude: obj.exclude,
    combine: obj.combine,
    groupBy: obj.groupBy,
    groups,
  };
}

function isStringArray(value: unknown): value is string[] {
  return Array.isArray(value) && value.every((v) => typeof v === 'string');
}

function normalizePath(p: string): string {
  return p.replace(/^\/+/, '').replace(/\/+/g, '/');
}

export function matchGlob(pattern: string, filePath: string): boolean {
  const pat = normalizePath(pattern);
  const path = normalizePath(filePath);
  if (pat === path) return true;

  // Compile glob segments linearly to avoid catastrophic regex backtracking on untrusted manifests.
  const patSegs = pat.split('/');
  const pathSegs = path.split('/');
  return matchSegments(patSegs, 0, pathSegs, 0);
}

function matchSegments(
  patSegs: string[],
  pi: number,
  pathSegs: string[],
  fi: number,
): boolean {
  while (pi < patSegs.length) {
    const seg = patSegs[pi];
    if (seg === '**') {
      if (pi === patSegs.length - 1) return true;
      for (let k = fi; k <= pathSegs.length; k++) {
        if (matchSegments(patSegs, pi + 1, pathSegs, k)) return true;
      }
      return false;
    }
    if (fi >= pathSegs.length || !matchWildcard(seg, pathSegs[fi])) {
      return false;
    }
    pi++;
    fi++;
  }
  return fi === pathSegs.length;
}

function matchWildcard(pattern: string, text: string): boolean {
  let pi = 0;
  let ti = 0;
  let starIdx = -1;
  let matchIdx = 0;

  while (ti < text.length) {
    if (pi < pattern.length && (pattern[pi] === '?' || pattern[pi] === text[ti])) {
      pi++;
      ti++;
    } else if (pi < pattern.length && pattern[pi] === '*') {
      starIdx = pi;
      matchIdx = ti;
      pi++;
    } else if (starIdx !== -1) {
      pi = starIdx + 1;
      matchIdx++;
      ti = matchIdx;
    } else {
      return false;
    }
  }
  while (pi < pattern.length && pattern[pi] === '*') {
    pi++;
  }
  return pi === pattern.length;
}

function matchesAny(patterns: string[] | undefined, filePath: string): boolean {
  if (!patterns || patterns.length === 0) return false;
  return patterns.some((p) => matchGlob(p, filePath));
}

function bucketForPath(filePath: string): { id: string; title: string } {
  const slash = filePath.indexOf('/');
  if (slash === -1) {
    return { id: 'root', title: 'Root Docs' };
  }
  const topDir = filePath.slice(0, slash);
  const slug = topDir
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, '-')
    .replace(/^-+|-+$/g, '');
  const id = !slug || slug === 'root' ? `dir-${slug || 'docs'}` : slug;
  return { id, title: topDir };
}

function getAutoFilters(manifest: DocBridgeManifest): { include: string[]; exclude: string[] } {
  return {
    include: manifest.include ?? DEFAULT_AUTO_INCLUDE,
    exclude: [...DEFAULT_AUTO_EXCLUDE, ...(manifest.exclude ?? [])],
  };
}

export function isIndividualMode(manifest: DocBridgeManifest): boolean {
  return manifest.combine === false || (!manifest.groups && manifest.groupBy === 'file');
}

function individualGroupForPath(filePath: string): ResolvedGroup {
  const withoutExt = filePath.replace(/\.(md|mdx)$/i, '');
  const title = withoutExt.replace(/\//g, ' / ');
  return {
    id: `file:${filePath}`,
    title,
    files: [filePath],
    mode: 'individual',
  };
}

export function resolveGroups(
  manifest: DocBridgeManifest,
  repoPaths: string[],
): ResolvedGroup[] {
  const normalized = repoPaths.map(normalizePath).sort((a, b) => a.localeCompare(b));

  if (isIndividualMode(manifest)) {
    const matched = new Set<string>();
    if (manifest.groups) {
      const globalExclude = manifest.exclude ?? [];
      for (const group of manifest.groups) {
        for (const filePath of normalized) {
          if (matchesAny(globalExclude, filePath)) continue;
          if (matchesAny(group.exclude, filePath)) continue;
          if (matchesAny(group.include, filePath)) {
            matched.add(filePath);
          }
        }
      }
    } else {
      const { include, exclude } = getAutoFilters(manifest);
      for (const filePath of normalized) {
        if (!matchesAny(exclude, filePath) && matchesAny(include, filePath)) {
          matched.add(filePath);
        }
      }
    }
    return [...matched].sort((a, b) => a.localeCompare(b)).map(individualGroupForPath);
  }

  if (manifest.groups) {
    const globalExclude = manifest.exclude ?? [];
    return manifest.groups.map((group) => {
      const matched: string[] = [];
      for (const filePath of normalized) {
        if (matchesAny(globalExclude, filePath)) continue;
        if (matchesAny(group.exclude, filePath)) continue;
        if (matchesAny(group.include, filePath)) {
          matched.push(filePath);
        }
      }
      return {
        id: group.id,
        title: group.title,
        files: matched,
      };
    });
  }

  const { include, exclude } = getAutoFilters(manifest);
  const matched = normalized.filter(
    (filePath) => !matchesAny(exclude, filePath) && matchesAny(include, filePath),
  );
  if (matched.length === 0) return [];

  if ((manifest.groupBy ?? 'folder') === 'single') {
    return [
      {
        id: 'all-docs',
        title: manifest.folderName || 'Documentation',
        files: matched,
      },
    ];
  }

  const buckets = new Map<string, ResolvedGroup>();
  for (const filePath of matched) {
    const bucket = bucketForPath(filePath);
    let existing = buckets.get(bucket.id);
    if (!existing) {
      existing = { id: bucket.id, title: bucket.title, files: [] };
      buckets.set(bucket.id, existing);
    }
    existing.files.push(filePath);
  }

  return [...buckets.values()].sort((a, b) => {
    if (a.id === 'root') return -1;
    if (b.id === 'root') return 1;
    return a.id.localeCompare(b.id);
  });
}

export function findAffectedGroups(
  manifest: DocBridgeManifest,
  repoPaths: string[],
  changedPaths: string[],
  manifestPath = '.docbridge.json',
): ResolvedGroup[] {
  const normalizedManifest = normalizePath(manifestPath);
  const changed = changedPaths.map(normalizePath);
  const resolved = resolveGroups(manifest, repoPaths);

  if (changed.includes(normalizedManifest)) {
    return resolved;
  }

  if (isIndividualMode(manifest)) {
    const changedSet = new Set(changed);
    return resolved.filter((g) => g.files.some((f) => changedSet.has(f)));
  }

  if (manifest.groups) {
    const globalExclude = manifest.exclude ?? [];
    const defs = manifest.groups;
    return resolved.filter((_group, idx) => {
      const def = defs[idx];
      return changed.some(
        (p) =>
          !matchesAny(globalExclude, p) &&
          !matchesAny(def.exclude, p) &&
          matchesAny(def.include, p),
      );
    });
  }

  const { include, exclude } = getAutoFilters(manifest);
  const relevantChanged = changed.filter(
    (p) => !matchesAny(exclude, p) && matchesAny(include, p),
  );
  if (relevantChanged.length === 0) return [];

  if ((manifest.groupBy ?? 'folder') === 'single') {
    return resolved;
  }

  const impactedIds = new Set(relevantChanged.map((p) => bucketForPath(p).id));
  return resolved.filter((g) => impactedIds.has(g.id));
}

export function demoteMarkdownHeadings(markdown: string, shift = 1): string {
  const normalized = markdown.replace(/\r\n?/g, '\n');
  const lines = normalized.split('\n');
  let openFence: { char: '`' | '~'; len: number } | null = null;

  const out = lines.map((line) => {
    const fenceMatch = /^\s*(`{3,}|~{3,})(.*)$/.exec(line);
    if (fenceMatch) {
      const marker = fenceMatch[1];
      const char = marker[0] as '`' | '~';
      const trailing = fenceMatch[2].trim();
      if (!openFence) {
        if (char === '~' || !trailing.includes('`')) {
          openFence = { char, len: marker.length };
          return line;
        }
      } else if (char === openFence.char && marker.length >= openFence.len && trailing === '') {
        openFence = null;
        return line;
      }
    }

    if (openFence) {
      return line;
    }

    const headingMatch = /^(#{1,6})(\s+.*)$/.exec(line);
    if (!headingMatch) {
      return line;
    }
    const newLevel = Math.min(6, headingMatch[1].length + shift);
    return `${'#'.repeat(newLevel)}${headingMatch[2]}`;
  });

  return out.join('\n');
}

export function bundleGroupMarkdown(
  group: Pick<ResolvedGroup, 'id' | 'title' | 'mode'>,
  files: BundledFile[],
  meta: {
    repo: string;
    branch: string;
    commitSha?: string | null;
    syncedAt?: string;
  },
): string {
  const lines: string[] = [];
  const shortSha = meta.commitSha ? meta.commitSha.slice(0, 7) : 'manual';
  const stamp = meta.syncedAt ?? new Date().toISOString();
  const total = files.length;

  if (group.mode === 'individual') {
    if (total === 0) {
      lines.push(`Source: ${meta.repo} (${meta.branch} @ ${shortSha})`);
      lines.push(`Synced: ${stamp}`);
      lines.push('');
      lines.push('No matching files in this bundle.');
      return lines.join('\n');
    }

    const file = files[0];
    const body = file.content.replace(/\r\n?/g, '\n').replace(/^\n+/, '').trimEnd() || '(Empty file)';
    const updatedUtc = formatDateUtc(file.lastUpdatedAt);
    lines.push(`Source: ${meta.repo} (${meta.branch} @ ${shortSha}) · ${file.path}`);
    if (updatedUtc) {
      lines.push(`Last updated: ${updatedUtc}`);
    }
    lines.push(`Synced: ${stamp}`);
    lines.push('');
    lines.push(body);

    const output = lines.join('\n');
    if (output.length > GOOGLE_DOC_MAX_CHARS) {
      throw new Error(
        `Document "${group.id}" is ${output.length.toLocaleString()} chars, exceeding Google Docs limit (${GOOGLE_DOC_MAX_CHARS.toLocaleString()})`,
      );
    }
    return output;
  }

  lines.push(`# ${group.title}`);
  lines.push('');
  lines.push(`Source: ${meta.repo} (${meta.branch} @ ${shortSha})`);
  lines.push(`Synced: ${stamp}`);
  lines.push(`Documents: ${total}`);
  lines.push('');

  if (total === 0) {
    lines.push('No matching files in this bundle.');
    return lines.join('\n');
  }

  lines.push('## Table of Contents');
  lines.push('');
  for (let i = 0; i < total; i++) {
    const shortDate = formatDateShort(files[i].lastUpdatedAt);
    lines.push(
      shortDate
        ? `${i + 1}. ${files[i].path} (updated ${shortDate})`
        : `${i + 1}. ${files[i].path}`,
    );
  }
  lines.push('');

  for (let i = 0; i < total; i++) {
    const file = files[i];
    const docNum = i + 1;
    const demotedBody = demoteMarkdownHeadings(file.content, 1).replace(/^\n+/, '').trimEnd();
    const body = demotedBody.length > 0 ? demotedBody : '(Empty file)';
    const updatedUtc = formatDateUtc(file.lastUpdatedAt);

    lines.push(`${DOCUMENT_BEGIN_PREFIX}${docNum} OF ${total}: ${file.path} ===`);
    lines.push('');
    lines.push(`# Document ${docNum} of ${total}: ${file.path}`);
    lines.push('');
    lines.push(`Path: ${file.path}`);
    if (updatedUtc) {
      lines.push(`Last updated: ${updatedUtc}`);
    }
    lines.push(`Repository: ${meta.repo} (${meta.branch} @ ${shortSha})`);
    lines.push(`Bundle: ${group.title} (${docNum} of ${total})`);
    lines.push('');
    lines.push(body);
    lines.push('');
    lines.push(`${DOCUMENT_END_PREFIX}${docNum} OF ${total}: ${file.path} ===`);
    lines.push('');
  }

  const output = lines.join('\n');
  if (output.length > GOOGLE_DOC_MAX_CHARS) {
    throw new Error(
      `Bundle "${group.id}" is ${output.length.toLocaleString()} chars, exceeding Google Docs limit (${GOOGLE_DOC_MAX_CHARS.toLocaleString()})`,
    );
  }
  return output;
}
