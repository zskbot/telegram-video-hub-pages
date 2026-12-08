import { decryptConfig, encryptConfig, validTelegramConfig, constantTimeEqual, telegramBotId, type ConfigEnv, type TelegramConfig } from "../../_lib/telegram-config";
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
  const suppliedConfig = body && typeof body === "object" ? (body as { config?: Partial<{ botToken: string; webhookSecret: string; allowedUserIds: string; targetChatId: string }> }).config : undefined;
  let storedConfig: TelegramConfig | null = null;
  try {
    const row = await env.TELEGRAM_CONFIG_DB.prepare("SELECT ciphertext, iv FROM telegram_config WHERE id = ?").bind(botId).first<{ ciphertext: string; iv: string }>();
    if (row) storedConfig = await decryptConfig(row.ciphertext, row.iv, env.TELEGRAM_CONFIG_ENCRYPTION_KEY);
  } catch {
    return Response.json({ ok: false, error: "Existing Preview bot configuration could not be decrypted; no settings were changed." }, { status: 503 });
  }
  const config = {
    botToken: suppliedConfig?.botToken?.trim() || storedConfig?.botToken || (botId === "primary" ? env.TELEGRAM_BOT_TOKEN || "" : ""),
    webhookSecret: suppliedConfig?.webhookSecret?.trim() || storedConfig?.webhookSecret || (botId === "primary" ? env.TELEGRAM_WEBHOOK_SECRET || "" : ""),
    allowedUserIds: suppliedConfig?.allowedUserIds?.trim() || storedConfig?.allowedUserIds || "",
    targetChatId: suppliedConfig?.targetChatId?.trim() || storedConfig?.targetChatId || ""
  };
  if (!validTelegramConfig(config, true)) return Response.json({ ok: false, error: botId === "primary" ? "Primary Preview bot token or webhook secret is missing. Enter them explicitly, or verify the existing Preview secrets." : "Demo bot token and webhook secret are required. Sender IDs and destination may be added after /id." }, { status: 400 });
  try {
    const verifyResponse = await fetch("https://api.telegram.org/bot" + config.botToken + "/getMe", { signal: AbortSignal.timeout(8000) });
    const verify = await verifyResponse.json() as { ok?: boolean };
    if (!verifyResponse.ok || !verify.ok) return Response.json({ ok: false, error: "Telegram rejected this bot token. Check the token from @BotFather." }, { status: 400 });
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
