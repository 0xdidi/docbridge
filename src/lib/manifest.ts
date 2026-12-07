export const GOOGLE_DOC_MAX_CHARS = 1_020_000;

export interface ManifestGroup {
  id: string;
  title: string;
  include: string[];
  exclude?: string[];
}

export interface DocBridgeManifest {
  version: 1;
  folderName?: string;
  exclude?: string[];
  groups: ManifestGroup[];
}

export interface ResolvedGroup {
  id: string;
  title: string;
  files: string[];
}

export interface BundledFile {
  path: string;
  content: string;
}

export function parseManifest(raw: string): DocBridgeManifest {
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch (err) {
    throw new Error(`Invalid JSON in manifest: ${(err as Error).message}`);
  }

  if (!parsed || typeof parsed !== 'object') {
    throw new Error('Manifest must be a JSON object');
  }
  const obj = parsed as Record<string, unknown>;
  if (obj.version !== 1) {
    throw new Error('Manifest "version" must be 1');
  }
  if (obj.folderName !== undefined && typeof obj.folderName !== 'string') {
    throw new Error('Manifest "folderName" must be a string');
  }
  if (obj.exclude !== undefined && !isStringArray(obj.exclude)) {
    throw new Error('Manifest "exclude" must be an array of strings');
  }
  if (!Array.isArray(obj.groups) || obj.groups.length === 0) {
    throw new Error('Manifest "groups" must be a non-empty array');
  }

  const seenIds = new Set<string>();
  const groups: ManifestGroup[] = obj.groups.map((item, idx) => {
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

  return {
    version: 1,
    folderName: obj.folderName?.trim() || undefined,
    exclude: obj.exclude,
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

export function resolveGroups(
  manifest: DocBridgeManifest,
  repoPaths: string[],
): ResolvedGroup[] {
  const normalized = repoPaths.map(normalizePath).sort((a, b) => a.localeCompare(b));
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

  const globalExclude = manifest.exclude ?? [];
  return resolved.filter((group, idx) => {
    const def = manifest.groups[idx];
    return changed.some(
      (p) =>
        !matchesAny(globalExclude, p) &&
        !matchesAny(def.exclude, p) &&
        matchesAny(def.include, p),
    );
  });
}

export function bundleGroupMarkdown(
  group: Pick<ResolvedGroup, 'id' | 'title'>,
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

  lines.push(`# ${group.title}`);
  lines.push('');
  lines.push(`Source: ${meta.repo} (${meta.branch} @ ${shortSha})`);
  lines.push(`Synced: ${stamp}`);
  lines.push(`Documents: ${files.length}`);
  lines.push('');

  if (files.length === 0) {
    lines.push('No matching files in this bundle.');
    return lines.join('\n');
  }

  lines.push('## Contents');
  lines.push('');
  for (const file of files) {
    lines.push(`- ${file.path}`);
  }
  lines.push('');

  for (const file of files) {
    lines.push('---');
    lines.push('');
    lines.push(`## File: ${file.path}`);
    lines.push('');
    lines.push(file.content.trimEnd());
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
