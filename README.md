# DocBridge

Bridge GitHub Markdown documentation to native Google Docs for Google Drive, NotebookLM and Gemini.

DocBridge watches GitHub repositories (zero-config by default, or configured with an optional `.docbridge.json` manifest) and keeps matching Google Docs in sync on every push, updating each Doc in place via the Google Docs API so permanent Document IDs and NotebookLM Drive links never break.

[![Deploy to Cloudflare](https://deploy.workers.cloudflare.com/button)](https://deploy.workers.cloudflare.com/?url=https://github.com/0xdidi/docbridge)

## How it works

1. Connect GitHub (read-only Contents & Metadata) and Google Drive (`drive.file` scope only — DocBridge only touches the folder and Docs it creates).
2. Pick a repository — no `.docbridge.json` is required (DocBridge auto-groups Markdown files by top-level folder, or uses your `.docbridge.json` if present).
3. On initial creation and every subsequent `push`, DocBridge bundles changed groups and updates the corresponding Google Docs in place using `documents.batchUpdate`.
4. Attach those Google Docs to NotebookLM or Gemini once — updates flow through automatically.

## Guides

- [How to sync GitHub docs to Google Docs, Google Drive, and NotebookLM (Gemini)](https://docbridge.greatanthony.com/guides/sync-github-docs-to-google-docs-drive-notebooklm)
- [Quickstart walkthrough in this repository](docs/guide.md)

## Configuration levels (`.docbridge.json` is optional)

### 1. Zero config (default)

If `.docbridge.json` is absent, DocBridge discovers all `**/*.md` and `**/*.mdx` files (skipping `node_modules/**`, `.git/**`, `.github/**`, `dist/**`, `build/**`, `.next/**`, `vendor/**`, etc.) and groups them by top-level folder (`Root Docs`, `docs`, `guides`, ...).

### 2. Minimal config (no `groups` array)

Filter files or combine everything into a single doc without defining explicit groups:

```json
{
  "version": 1,
  "folderName": "My Project Docs",
  "include": ["README.md", "docs/**/*.md"],
  "exclude": ["docs/archive/**"],
  "groupBy": "folder"
}
```

- `groupBy` — `"folder"` (default, one combined Google Doc per top-level folder), `"single"` (one combined Google Doc for everything), or `"file"` (one standalone Google Doc per Markdown file).
- `combine` — optional boolean (defaults to `true`). Set `"combine": false` to sync each matching Markdown file as its own individual Google Doc instead of combining them:

```json
{
  "version": 1,
  "folderName": "My Project Docs",
  "combine": false,
  "exclude": ["docs/archive/**"]
}
```

### 3. Explicit groups

```json
{
  "version": 1,
  "folderName": "My Project Docs",
  "exclude": [
    "docs/archive/**"
  ],
  "groups": [
    {
      "id": "overview",
      "title": "01 - Overview",
      "include": ["README.md", "docs/overview/*.md"]
    },
    {
      "id": "api",
      "title": "02 - API & Architecture",
      "include": ["docs/api/**/*.md"]
    }
  ]
}
```

- `version` — optional, defaults to `1`.
- `folderName` — optional Google Drive folder name created for this repository.
- `exclude` — optional global glob exclusions (`*`, `?`, `**`).
- `groups` — optional array of custom bundles (`id`, `title`, `include`, optional `exclude`). Keeping groups focused avoids hitting NotebookLM's source cap and Google Docs' 1.02M-character document limit.

## Architecture

DocBridge separates source/target connectors (`src/connectors/types.ts`) from the chunked sync engine (`src/sync/engine.ts`) and D1 state layer (`migrations/0001_initial.sql`):

- `src/connectors/github.ts` — GitHub App auth, tree listing, and GraphQL batch blob reads.
- `src/connectors/google-docs.ts` — Google Drive folder/Doc creation and in-place `documents.batchUpdate` Markdown conversion.
- `src/sync/engine.ts` — chunked group syncing with SHA-256 hash change skipping, designed to stay within Cloudflare Workers Free CPU and subrequest limits.

This connector contract makes it straightforward to add new bridges (such as Notion or two-way Drive sync) without changing the core scheduler.

## Development

Copy `.env.example` to `.dev.vars` and fill in your GitHub App, Google OAuth, and app secrets, then initialize local D1 and start Wrangler on port `8787`:

```sh
npm install
npm run db:migrate:local
npm run dev
```

Run checks:

```sh
npm run typecheck
npm test
```

## Self-hosting on Cloudflare

1. Click **Deploy to Cloudflare** above (or connect a fork in Cloudflare Workers Builds).
2. Create a D1 database named `docbridge-db` and apply `migrations/0001_initial.sql` (`npm run db:migrate:remote`).
3. Configure your GitHub App (callback `/api/auth/github/callback`, webhook `/api/webhooks/github`) and Google OAuth client (JavaScript origin + redirect `/api/auth/google/callback`, Drive + Docs APIs enabled, `drive.file` scope).
4. Set all variables from `.env.example` as Worker secrets and deploy (`npm run deploy`).

## License

MIT
