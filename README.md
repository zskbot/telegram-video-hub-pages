# Telegram Video Hub

A rights-first dashboard for managing video metadata from Telegram sources you are authorized to access.

## Stack
- React + TypeScript + Vite
- Cloudflare Pages + Pages Functions
- Telegram Bot API (server-side only)
- HLS.js adapter boundary (playback remains disabled until rights and URLs are verified)

## Local development
```bash
npm install
npm run dev
npm test
npm run build
```

## Cloudflare Pages preview
Build command: `npm run build`  
Build output directory: `dist`  
Functions are discovered from `functions/` at the repository root.

Set the secret `TELEGRAM_BOT_TOKEN` in Cloudflare Pages → Settings → Variables and Secrets for the Preview environment only. Never commit tokens or expose them to client-side code.

## Telegram integration boundary
The status endpoint calls only Telegram's `getMe` and `getWebhookInfo`. It does not enumerate arbitrary user chats, scrape private channels, or download media. Bot API access is limited to updates and chats the bot is authorized to access. A separate MTProto user session is intentionally out of scope.

## Rights and playback
- Sample library rows are demo metadata only.
- Parsed Telegram media defaults to `quarantined`.
- Do not fetch, proxy, store, or play media until the source and distribution rights are verified.
- Playback adapters must accept HTTPS HLS/MP4 URLs from an approved provider only.
- Use licensed fixtures for HLS/Safari validation; never use unknown third-party streams.

## Environment variables
| Name | Scope | Purpose |
|---|---|---|
| `TELEGRAM_BOT_TOKEN` | Pages Function secret | Server-side Telegram Bot API authentication |

No production deploy, DNS change, custom domain, database, or paid service is required for this scaffold.