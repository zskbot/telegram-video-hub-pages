import { encryptConfig, validTelegramConfig, constantTimeEqual, telegramBotId, type ConfigEnv } from "../../_lib/telegram-config";
interface Env extends ConfigEnv {}
export const onRequestGet = async ({ request, env }: { request: Request; env: Env }) => {
  const botId = telegramBotId(new URL(request.url).searchParams.get("bot"));
  try {
    const row = await env.TELEGRAM_CONFIG_DB?.prepare("SELECT updated_at FROM telegram_config WHERE id = ?").bind(botId).first<{ updated_at: string }>();
    return Response.json({ botId, configured: Boolean(row), updatedAt: row?.updated_at || null, storage: "encrypted-d1", adminKeyRequired: true }, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return Response.json({ botId, configured: false, error: "Secure configuration storage is unavailable." }, { status: 503, headers: { "Cache-Control": "no-store" } });
  }
};
export const onRequestPost = async ({ request, env }: { request: Request; env: Env }) => {
  if (!env.TELEGRAM_CONFIG_DB || !env.TELEGRAM_CONFIG_ENCRYPTION_KEY || !env.TELEGRAM_CONFIG_ADMIN_KEY) {
    return Response.json({ ok: false, error: "Preview secure configuration is not fully provisioned." }, { status: 503 });
  }
  const authorization = request.headers.get("Authorization") || "";
  const supplied = authorization.startsWith("Bearer ") ? authorization.slice(7) : "";
  if (!constantTimeEqual(supplied, env.TELEGRAM_CONFIG_ADMIN_KEY)) return Response.json({ ok: false, error: "Admin authentication failed." }, { status: 401 });
  const botId = telegramBotId(new URL(request.url).searchParams.get("bot"));
  let body: unknown;
  try { body = await request.json(); } catch { return Response.json({ ok: false, error: "Invalid JSON payload." }, { status: 400 }); }
  const config = body && typeof body === "object" ? (body as { config?: unknown }).config : undefined;
  if (!validTelegramConfig(config, botId === "demo")) return Response.json({ ok: false, error: "Configuration is invalid. Check the bot token, webhook secret, sender IDs and destination." }, { status: 400 });
  try {
    const encrypted = await encryptConfig({
      botToken: config.botToken.trim(), webhookSecret: config.webhookSecret.trim(),
      allowedUserIds: config.allowedUserIds.trim(), targetChatId: config.targetChatId.trim()
    }, env.TELEGRAM_CONFIG_ENCRYPTION_KEY);
    await env.TELEGRAM_CONFIG_DB.prepare(
      "INSERT INTO telegram_config (id, ciphertext, iv, schema_version, updated_at) VALUES (?, ?, ?, 1, CURRENT_TIMESTAMP) ON CONFLICT(id) DO UPDATE SET ciphertext = excluded.ciphertext, iv = excluded.iv, schema_version = 1, updated_at = CURRENT_TIMESTAMP"
    ).bind(botId, encrypted.ciphertext, encrypted.iv).run();
    return Response.json({ ok: true, stored: true, botId }, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return Response.json({ ok: false, error: "Could not encrypt or store the Preview configuration." }, { status: 500 });
  }
};
