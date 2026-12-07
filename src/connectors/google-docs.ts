import type { Env } from '../types.ts';
import type { TargetConnector, TargetDocumentRef } from './types.ts';

const GOOGLE_AUTH_URL = 'https://accounts.google.com/o/oauth2/v2/auth';
const GOOGLE_TOKEN_URL = 'https://oauth2.googleapis.com/token';
const DRIVE_FILES_URL = 'https://www.googleapis.com/drive/v3/files';
const DOCS_URL = 'https://docs.googleapis.com/v1/documents';

const GOOGLE_SCOPES = [
  'https://www.googleapis.com/auth/drive.file',
  'openid',
  'https://www.googleapis.com/auth/userinfo.email',
  'https://www.googleapis.com/auth/userinfo.profile',
].join(' ');

export interface GoogleTokenResponse {
  access_token: string;
  expires_in: number;
  refresh_token?: string;
}

export interface DocsBatchRequest {
  deleteContentRange?: {
    range: { startIndex: number; endIndex: number };
  };
  insertText?: {
    location: { index: number };
    text: string;
  };
  updateParagraphStyle?: {
    range: { startIndex: number; endIndex: number };
    paragraphStyle: {
      namedStyleType?: string;
      pageBreakBefore?: boolean;
    };
    fields: string;
  };
}

export interface HeadingSpan {
  start: number;
  end: number;
  namedStyleType:
    | 'HEADING_1'
    | 'HEADING_2'
    | 'HEADING_3'
    | 'HEADING_4'
    | 'HEADING_5'
    | 'HEADING_6';
}

export interface PageBreakSpan {
  start: number;
  end: number;
}

export function buildGoogleAuthUrl(env: Env, state: string): string {
  const params = new URLSearchParams({
    client_id: env.GOOGLE_CLIENT_ID,
    redirect_uri: `${env.APP_URL}/api/auth/google/callback`,
    response_type: 'code',
    scope: GOOGLE_SCOPES,
    access_type: 'offline',
    prompt: 'consent',
    include_granted_scopes: 'true',
    state,
  });
  return `${GOOGLE_AUTH_URL}?${params.toString()}`;
}

export async function exchangeGoogleCode(env: Env, code: string): Promise<GoogleTokenResponse> {
  const res = await fetch(GOOGLE_TOKEN_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      client_id: env.GOOGLE_CLIENT_ID,
      client_secret: env.GOOGLE_CLIENT_SECRET,
      code,
      grant_type: 'authorization_code',
      redirect_uri: `${env.APP_URL}/api/auth/google/callback`,
    }),
  });
  if (!res.ok) {
    const body = await res.text();
    throw new Error(`Google OAuth token exchange failed (${res.status}): ${body}`);
  }
  return (await res.json()) as GoogleTokenResponse;
}

export async function refreshGoogleAccessToken(
  env: Env,
  refreshToken: string,
): Promise<GoogleTokenResponse> {
  const res = await fetch(GOOGLE_TOKEN_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      client_id: env.GOOGLE_CLIENT_ID,
      client_secret: env.GOOGLE_CLIENT_SECRET,
      refresh_token: refreshToken,
      grant_type: 'refresh_token',
    }),
  });
  if (!res.ok) {
    const body = await res.text();
    throw new Error(`Google token refresh failed (${res.status}): ${body}`);
  }
  return (await res.json()) as GoogleTokenResponse;
}

export async function getGoogleUserEmail(accessToken: string): Promise<string> {
  const res = await fetch('https://www.googleapis.com/oauth2/v2/userinfo', {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  if (!res.ok) {
    throw new Error(`Failed to fetch Google userinfo (${res.status})`);
  }
  const data = (await res.json()) as { email?: string };
  if (!data.email) {
    throw new Error('Google userinfo missing email');
  }
  return data.email;
}

export async function createDriveFolder(accessToken: string, name: string): Promise<string> {
  const res = await fetch(`${DRIVE_FILES_URL}?fields=id,name`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      name,
      mimeType: 'application/vnd.google-apps.folder',
    }),
  });
  if (!res.ok) {
    const body = await res.text();
    throw new Error(`Failed to create Drive folder (${res.status}): ${body}`);
  }
  const data = (await res.json()) as { id?: string };
  if (!data.id) throw new Error('Drive folder response missing id');
  return data.id;
}

export async function createGoogleDoc(
  accessToken: string,
  title: string,
  folderId: string,
): Promise<TargetDocumentRef> {
  const res = await fetch(`${DRIVE_FILES_URL}?fields=id,name`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      name: title,
      mimeType: 'application/vnd.google-apps.document',
      parents: [folderId],
    }),
  });
  if (!res.ok) {
    const body = await res.text();
    throw new Error(`Failed to create Google Doc "${title}" (${res.status}): ${body}`);
  }
  const data = (await res.json()) as { id: string; name: string };
  return { externalId: data.id, title: data.name, folderId };
}

const HEADING_STYLES: Record<number, HeadingSpan['namedStyleType']> = {
  1: 'HEADING_1',
  2: 'HEADING_2',
  3: 'HEADING_3',
  4: 'HEADING_4',
  5: 'HEADING_5',
  6: 'HEADING_6',
};

const DOC_BEGIN_MARKER_RE = /^=== BEGIN DOCUMENT \d+ OF \d+: .+ ===$/;

export function renderMarkdownForDocs(markdown: string): {
  text: string;
  headings: HeadingSpan[];
  pageBreaks: PageBreakSpan[];
} {
  const normalized = markdown.replace(/\r\n?/g, '\n');
  const lines = normalized.split('\n');
  const outLines: string[] = [];
  const headings: HeadingSpan[] = [];
  const pageBreaks: PageBreakSpan[] = [];
  let offset = 1;
  let openFence: { char: '`' | '~'; len: number } | null = null;

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const fenceMatch = /^\s*(`{3,}|~{3,})(.*)$/.exec(line);
    if (fenceMatch) {
      const marker = fenceMatch[1];
      const char = marker[0] as '`' | '~';
      const trailing = fenceMatch[2].trim();
      if (!openFence) {
        if (char === '~' || !trailing.includes('`')) {
          openFence = { char, len: marker.length };
        }
      } else if (char === openFence.char && marker.length >= openFence.len && trailing === '') {
        openFence = null;
      }
    }

    let rendered = line;
    let headingLevel: HeadingSpan['namedStyleType'] | null = null;
    let isDocBoundary = false;

    if (!openFence) {
      const m = /^(#{1,6})\s+(.+?)\s*#*$/.exec(line);
      if (m) {
        rendered = m[2];
        headingLevel = HEADING_STYLES[m[1].length] ?? null;
      } else if (DOC_BEGIN_MARKER_RE.test(line)) {
        isDocBoundary = true;
      }
    }

    const withNewline = i < lines.length - 1 ? `${rendered}\n` : rendered;
    if (headingLevel && rendered.length > 0) {
      headings.push({
        start: offset,
        end: offset + Math.max(rendered.length, 1),
        namedStyleType: headingLevel,
      });
    }
    if (isDocBoundary) {
      pageBreaks.push({
        start: offset,
        end: offset + rendered.length,
      });
    }
    outLines.push(withNewline);
    offset += withNewline.length;
  }

  return { text: outLines.join(''), headings, pageBreaks };
}

export function buildDocsBatchUpdate(
  markdown: string,
  currentEndIndex: number,
): DocsBatchRequest[] {
  const requests: DocsBatchRequest[] = [];

  // Google Docs bodies always end with an uneditable trailing newline at (endIndex - 1).
  if (currentEndIndex > 2) {
    requests.push({
      deleteContentRange: {
        range: { startIndex: 1, endIndex: currentEndIndex - 1 },
      },
    });
  }

  const { text, headings, pageBreaks } = renderMarkdownForDocs(markdown);
  if (text.length > 0) {
    requests.push({
      insertText: {
        location: { index: 1 },
        text,
      },
    });

    requests.push({
      updateParagraphStyle: {
        range: { startIndex: 1, endIndex: 1 + text.length },
        paragraphStyle: { namedStyleType: 'NORMAL_TEXT', pageBreakBefore: false },
        fields: 'namedStyleType,pageBreakBefore',
      },
    });

    for (const h of headings) {
      requests.push({
        updateParagraphStyle: {
          range: { startIndex: h.start, endIndex: h.end },
          paragraphStyle: { namedStyleType: h.namedStyleType },
          fields: 'namedStyleType',
        },
      });
    }

    for (const pb of pageBreaks) {
      requests.push({
        updateParagraphStyle: {
          range: { startIndex: pb.start, endIndex: pb.end },
          paragraphStyle: { pageBreakBefore: true },
          fields: 'pageBreakBefore',
        },
      });
    }
  }

  return requests;
}

export async function updateGoogleDocInPlace(
  accessToken: string,
  docId: string,
  markdown: string,
): Promise<void> {
  const docRes = await fetch(
    `${DOCS_URL}/${encodeURIComponent(docId)}?fields=body(content(endIndex))`,
    { headers: { Authorization: `Bearer ${accessToken}` } },
  );
  if (!docRes.ok) {
    const body = await docRes.text();
    throw new Error(`Failed to read Google Doc ${docId} (${docRes.status}): ${body}`);
  }

  const docJson = (await docRes.json()) as {
    body?: { content?: Array<{ endIndex?: number }> };
  };
  const blocks = docJson.body?.content ?? [];
  const currentEndIndex = blocks.reduce((max, b) => Math.max(max, b.endIndex ?? 1), 1);

  const requests = buildDocsBatchUpdate(markdown, currentEndIndex);
  if (requests.length === 0) return;

  const CHUNK_SIZE = 400;
  for (let i = 0; i < requests.length; i += CHUNK_SIZE) {
    const chunk = requests.slice(i, i + CHUNK_SIZE);
    const batchRes = await fetch(`${DOCS_URL}/${encodeURIComponent(docId)}:batchUpdate`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ requests: chunk }),
    });
    if (!batchRes.ok) {
      const body = await batchRes.text();
      throw new Error(`Failed to update Google Doc ${docId} (${batchRes.status}): ${body}`);
    }
  }
}

export function createGoogleDocsConnector(accessToken: string): TargetConnector {
  return {
    kind: 'google_docs',
    async ensureContainer(name, existingId) {
      if (existingId) return existingId;
      return createDriveFolder(accessToken, name);
    },
    createDocument: (title, containerId) => createGoogleDoc(accessToken, title, containerId),
    updateDocumentInPlace: (externalId, markdown) =>
      updateGoogleDocInPlace(accessToken, externalId, markdown),
  };
}
