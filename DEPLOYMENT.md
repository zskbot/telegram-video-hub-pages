# Preview deployment

Cloudflare Pages project: `telegram-video-hub-preview`

- Build command: `npm install && npm run build`
- Output directory: `dist`
- Preview branch: `feat/telegram-video-hub-staging`
- Production branch: `main`
- Production deployments: disabled
- Custom domains and DNS: not configured

## Preview environment secret
Add these values only in Cloudflare Pages → Settings → Variables and Secrets → Preview: `TELEGRAM_BOT_TOKEN`, `TELEGRAM_WEBHOOK_SECRET`, `TELEGRAM_ALLOWED_USER_IDS`, and `TELEGRAM_TARGET_CHAT_ID`. Do not add secrets to GitHub, the repository, build arguments, or client-side variables.

The server-side webhook accepts private-chat video messages from allowlisted numeric Telegram user IDs and copies them to the configured destination channel using Telegram's `copyMessage`. The bot must be a channel administrator with post permission. The dashboard Auto publisher page registers the webhook. No video is stored by this app.
