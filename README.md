# DocBridge

Bridge GitHub Markdown documentation to native Google Docs for Google Drive, NotebookLM and Gemini.

DocBridge watches repositories through a `.docbridge.json` manifest and keeps matching Google Docs in sync on every push, updating each Doc in place so links never break.

[![Deploy to Cloudflare](https://deploy.workers.cloudflare.com/button)](https://deploy.workers.cloudflare.com/?url=https://github.com/0xdidi/docbridge)

## Development

Copy `.env.example` to `.dev.vars` and fill in the values, then run:

```sh
npm install
npm run dev
```

## License

MIT
