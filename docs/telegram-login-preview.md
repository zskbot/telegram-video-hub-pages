# Telegram Login (Preview)

This integration uses Telegram's official OpenID Connect Authorization Code flow with PKCE S256.

## Cloudflare Preview variables

Configure these only in the Preview environment:

- `TELEGRAM_OIDC_CLIENT_ID`: Client ID from @BotFather → your bot → Login Widget.
- `TELEGRAM_OIDC_CLIENT_SECRET`: Client Secret from the same screen (secret_text).
- `TELEGRAM_OIDC_REDIRECT_URI`: exact callback URL, for example `https://<preview-host>/api/auth/telegram/callback`.
- `TELEGRAM_CONFIG_DB`: D1 binding to the Preview database.

Register the Preview origin and exact callback URL in BotFather's Allowed URLs. Never expose the Client Secret in frontend code.

## Routes

- `GET /api/auth/telegram/start`: creates state, nonce and PKCE verifier, then redirects to Telegram with `openid profile phone`.
- `GET /api/auth/telegram/callback`: exchanges the code server-side, validates RS256 signature using Telegram JWKS and checks issuer, audience, expiry, state and nonce.
- `GET /api/auth/telegram/me`: returns the authenticated app identity.
- `POST /api/auth/telegram/logout`: revokes the app session.

Phone number is stored only if Telegram returns it after user consent; `phone_number_verified` is retained. The app never receives or stores Telegram OTP codes.

## D1 setup

Run `migrations/0002_telegram_login.sql` against the Preview D1 database before testing. Do not apply to Production.
