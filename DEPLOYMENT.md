# Preview deployment

Cloudflare Pages project: `telegram-video-hub-preview`

- Build command: `npm install && npm run build`
- Output directory: `dist`
- Preview branch: `feat/telegram-video-hub-staging`
- Production branch: `main`
- Production deployments: disabled
- Custom domains and DNS: not configured

## Preview environment secret
Add `TELEGRAM_BOT_TOKEN` only in Cloudflare Pages → Settings → Variables and Secrets → Preview. Do not add it to GitHub, the repository, build arguments, or client-side variables.

The Telegram endpoint is server-side and only checks `getMe` and `getWebhookInfo`. Video records are demo metadata. No source ingestion or media playback is enabled until rights are verified.
