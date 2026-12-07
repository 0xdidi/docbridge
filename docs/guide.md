# Syncing GitHub Docs to Google Docs, Google Drive, and NotebookLM (Gemini)

> **Full walkthrough & FAQ:** Read the complete step-by-step guide at [docbridge.greatanthony.com/guides/sync-github-docs-to-google-docs-drive-notebooklm](https://docbridge.greatanthony.com/guides/sync-github-docs-to-google-docs-drive-notebooklm).

DocBridge turns Markdown files in a GitHub repository into native Google Docs inside a dedicated Google Drive folder and updates each Google Doc in place via `documents.batchUpdate` whenever commits are pushed.

## Quickstart

1. Open [docbridge.greatanthony.com](https://docbridge.greatanthony.com) and sign in with GitHub.
2. Click **Install / manage GitHub App** to grant read-only access to the target repositories.
3. Click **Connect Google Drive** (`drive.file` scope — DocBridge can only access the folder and Google Docs it creates).
4. Pick a repository and branch, leave `.docbridge.json` optional, and click **Create bridge**. Initial sync creates the Drive folder and native Google Docs automatically.
5. In **NotebookLM** (`notebooklm.google.com`) or **Gemini**, choose **Add sources -> Google Drive** and select those Google Docs. Future pushes on GitHub update the same Document IDs in place.

## Grouping options

- **No config file:** Auto-discovers `**/*.md` and `**/*.mdx` (excluding `node_modules`, `.git`, `.github`, `dist`, `build`, and similar output folders) and writes one Google Doc per top-level folder.
- **Minimal `.docbridge.json`:** Specify `include`, `exclude`, `folderName`, and `"groupBy": "folder"` (default) or `"groupBy": "single"` without listing `groups`.
- **Individual docs (`"combine": false` or `"groupBy": "file"`):** Uploads each matching Markdown file as its own separate Google Doc instead of combining files.
- **Custom `groups`:** Map exact glob sets to named Google Docs so large documentation sets stay inside NotebookLM source limits and Google Docs' 1.02M-character limit.
