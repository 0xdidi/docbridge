import { signGithubAppJwt } from '../lib/crypto.ts';
import type { Env } from '../types.ts';
import type { SourceConnector, SourceDocument } from './types.ts';

const GITHUB_API = 'https://api.github.com';
const GRAPHQL_BATCH_SIZE = 25;

export interface GithubUser {
  id: number;
  login: string;
  avatar_url: string;
}

export interface GithubInstallation {
  id: number;
  account: {
    login: string;
    avatar_url: string;
    type: string;
  };
}

export interface GithubRepo {
  id: number;
  name: string;
  full_name: string;
  default_branch: string;
  private: boolean;
  owner: {
    login: string;
  };
}

function githubHeaders(token: string, accept = 'application/vnd.github+json'): Record<string, string> {
  return {
    Authorization: `Bearer ${token}`,
    Accept: accept,
    'User-Agent': 'DocBridge',
    'X-GitHub-Api-Version': '2022-11-28',
  };
}

export function buildGithubAuthUrl(env: Env, state: string): string {
  const params = new URLSearchParams({
    client_id: env.GITHUB_CLIENT_ID,
    redirect_uri: `${env.APP_URL}/api/auth/github/callback`,
    state,
  });
  return `https://github.com/login/oauth/authorize?${params.toString()}`;
}

export async function exchangeGithubCode(env: Env, code: string): Promise<string> {
  const res = await fetch('https://github.com/login/oauth/access_token', {
    method: 'POST',
    headers: {
      Accept: 'application/json',
      'Content-Type': 'application/json',
      'User-Agent': 'DocBridge',
    },
    body: JSON.stringify({
      client_id: env.GITHUB_CLIENT_ID,
      client_secret: env.GITHUB_CLIENT_SECRET,
      code,
      redirect_uri: `${env.APP_URL}/api/auth/github/callback`,
    }),
  });
  if (!res.ok) {
    throw new Error(`GitHub OAuth token exchange failed (${res.status})`);
  }
  const data = (await res.json()) as { access_token?: string; error_description?: string };
  if (!data.access_token) {
    throw new Error(data.error_description || 'GitHub OAuth did not return an access token');
  }
  return data.access_token;
}

export async function getGithubUser(userToken: string): Promise<GithubUser> {
  const res = await fetch(`${GITHUB_API}/user`, {
    headers: githubHeaders(userToken),
  });
  if (!res.ok) {
    throw new Error(`Failed to fetch GitHub user (${res.status})`);
  }
  return (await res.json()) as GithubUser;
}

export async function listUserInstallations(userToken: string): Promise<GithubInstallation[]> {
  const res = await fetch(`${GITHUB_API}/user/installations?per_page=100`, {
    headers: githubHeaders(userToken),
  });
  if (!res.ok) {
    throw new Error(`Failed to list GitHub installations (${res.status})`);
  }
  const data = (await res.json()) as { installations?: GithubInstallation[] };
  return data.installations ?? [];
}

export async function listInstallationRepos(
  userToken: string,
  installationId: number,
): Promise<GithubRepo[]> {
  const res = await fetch(
    `${GITHUB_API}/user/installations/${installationId}/repositories?per_page=100`,
    { headers: githubHeaders(userToken) },
  );
  if (!res.ok) {
    throw new Error(`Failed to list installation repositories (${res.status})`);
  }
  const data = (await res.json()) as { repositories?: GithubRepo[] };
  return data.repositories ?? [];
}

export async function createInstallationToken(env: Env, installationId: number): Promise<string> {
  const jwt = await signGithubAppJwt(env.GITHUB_APP_ID, env.GITHUB_PRIVATE_KEY);
  const res = await fetch(`${GITHUB_API}/app/installations/${installationId}/access_tokens`, {
    method: 'POST',
    headers: githubHeaders(jwt),
  });
  if (!res.ok) {
    const body = await res.text();
    throw new Error(`Failed to create GitHub installation token (${res.status}): ${body}`);
  }
  const data = (await res.json()) as { token?: string };
  if (!data.token) {
    throw new Error('GitHub installation token response missing token');
  }
  return data.token;
}

export async function getRepoTree(
  token: string,
  owner: string,
  repo: string,
  ref: string,
): Promise<string[]> {
  const res = await fetch(
    `${GITHUB_API}/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/git/trees/${encodeURIComponent(ref)}?recursive=1`,
    { headers: githubHeaders(token) },
  );
  if (!res.ok) {
    throw new Error(`Failed to list repository tree (${res.status})`);
  }
  const data = (await res.json()) as {
    truncated?: boolean;
    tree?: Array<{ path: string; type: string }>;
  };
  return (data.tree ?? [])
    .filter((entry) => entry.type === 'blob')
    .map((entry) => entry.path);
}

export async function fetchFile(
  token: string,
  owner: string,
  repo: string,
  path: string,
  ref: string,
): Promise<string | null> {
  const encodedPath = path.split('/').map(encodeURIComponent).join('/');
  const res = await fetch(
    `${GITHUB_API}/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/contents/${encodedPath}?ref=${encodeURIComponent(ref)}`,
    { headers: githubHeaders(token, 'application/vnd.github.raw+json') },
  );
  if (res.status === 404) {
    return null;
  }
  if (!res.ok) {
    throw new Error(`Failed to fetch ${path} (${res.status})`);
  }
  return res.text();
}

export async function fetchFilesBatch(
  token: string,
  owner: string,
  repo: string,
  ref: string,
  paths: string[],
): Promise<SourceDocument[]> {
  if (paths.length === 0) return [];
  const results: SourceDocument[] = [];

  for (let i = 0; i < paths.length; i += GRAPHQL_BATCH_SIZE) {
    const chunk = paths.slice(i, i + GRAPHQL_BATCH_SIZE);
    const varDefs = ['$owner: String!', '$name: String!'];
    const variables: Record<string, string> = { owner, name: repo };
    const fields: string[] = [];

    chunk.forEach((p, idx) => {
      const varName = `e${idx}`;
      varDefs.push(`$${varName}: String!`);
      variables[varName] = `${ref}:${p}`;
      fields.push(`f${idx}: object(expression: $${varName}) { ... on Blob { text isBinary } }`);
    });

    const query = `query(${varDefs.join(', ')}) { repository(owner: $owner, name: $name) { ${fields.join(' ')} } }`;
    const res = await fetch(`${GITHUB_API}/graphql`, {
      method: 'POST',
      headers: {
        ...githubHeaders(token, 'application/json'),
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ query, variables }),
    });

    if (!res.ok) {
      throw new Error(`GitHub GraphQL batch read failed (${res.status})`);
    }
    const payload = (await res.json()) as {
      data?: {
        repository?: Record<string, { text?: string | null; isBinary?: boolean } | null>;
      };
      errors?: Array<{ message: string }>;
    };

    const repoData = payload.data?.repository;
    if (!repoData) {
      const msg = payload.errors?.[0]?.message || 'missing repository in GraphQL response';
      throw new Error(`GitHub GraphQL error: ${msg}`);
    }

    for (let idx = 0; idx < chunk.length; idx++) {
      const blob = repoData[`f${idx}`];
      if (blob && !blob.isBinary && typeof blob.text === 'string') {
        results.push({ path: chunk[idx], content: blob.text });
      }
    }
  }

  return results;
}

export function createGithubConnector(
  token: string,
  owner: string,
  repo: string,
): SourceConnector {
  return {
    kind: 'github',
    listPaths: (ref) => getRepoTree(token, owner, repo, ref),
    readFile: (path, ref) => fetchFile(token, owner, repo, path, ref),
    readFilesBatch: (paths, ref) => fetchFilesBatch(token, owner, repo, ref, paths),
  };
}
