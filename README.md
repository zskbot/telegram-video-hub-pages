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

Set these variables in Cloudflare Pages → Settings → Variables and Secrets → Preview only: `TELEGRAM_BOT_TOKEN`, `TELEGRAM_WEBHOOK_SECRET`, `TELEGRAM_ALLOWED_USER_IDS`, and `TELEGRAM_TARGET_CHAT_ID`. Never commit tokens or expose them to client-side code. The dashboard's Auto publisher page can register the webhook after these values are set.

## Telegram integration boundary
The status endpoint calls Telegram's `getMe` and `getWebhookInfo`. The webhook accepts private-chat video messages only, checks the sender against `TELEGRAM_ALLOWED_USER_IDS`, then uses `copyMessage` to publish to `TELEGRAM_TARGET_CHAT_ID`. The bot must be an administrator of the destination channel with permission to post. The app does not download or store the video. A separate MTProto user session is intentionally out of scope.

## Rights and playback
- Sample library rows are demo metadata only.
- Parsed Telegram media defaults to `quarantined`.
- Do not fetch, proxy, store, or play media until the source and distribution rights are verified.
- Playback adapters must accept HTTPS HLS/MP4 URLs from an approved provider only.
- Use licensed fixtures for HLS/Safari validation; never use unknown third-party streams.

## Environment variables
| Name | Scope | Purpose |
|---|---|---|
| `TELEGRAM_BOT_TOKEN` | Pages Function secret | Server-side Telegram Bot API authentication |\n| `TELEGRAM_WEBHOOK_SECRET` | Pages Function secret | Validates Telegram webhook requests |\n| `TELEGRAM_ALLOWED_USER_IDS` | Preview variable | Comma-separated numeric Telegram user IDs allowed to publish |\n| `TELEGRAM_TARGET_CHAT_ID` | Preview variable | Public @channelusername or private channel ID (-100…) |

No production deploy, DNS change, custom domain, database, or paid service is required for this scaffold.

## Dual-source video ingestion (Preview)

- **Telegram Bot API:** the authenticated private-bot webhook stores video metadata in the Preview D1 `video_records` table. The webhook never downloads media; new records are marked `quarantined`.
- **Dashboard API:** `GET /api/videos` reads records from the bound Preview D1 database.
- **Telegram ConnectChats:** `POST /api/connectchats/import` accepts normalized video metadata from an explicitly authorized ConnectChats sync, protected by the existing Preview admin key. It does not create a background connection to ConnectChats; ConnectChats currently exposes read/search/attachment actions rather than a public webhook or polling API.
- **Rights handling:** imported records remain quarantined until a human verifies adulthood, consent, lawful access, and redistribution rights. No standalone images or unverified media are imported.
- **Schema:** apply `migrations/0002_video_ingestion.sql` to the dedicated Preview D1 database only.

Preview routes:
- `GET /api/videos?limit=50`
- `POST /api/connectchats/import` with `Authorization: Bearer <Preview TELEGRAM_CONFIG_ADMIN_KEY>` and JSON body `{ "items": [...] }`.

## Preview multi-bot testing

The Preview dashboard keeps `primary` and `demo` Telegram bot credentials in separate encrypted D1 records. Configure them independently under Settings. The demo webhook is routed with `?bot=demo`, stores video metadata in quarantine, and never publishes or copies media to a destination channel. Do not use Production credentials for demo testing.
