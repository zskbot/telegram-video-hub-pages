interface Env {
  TELEGRAM_BOT_TOKEN?: string;
  TELEGRAM_WEBHOOK_SECRET?: string;
  TELEGRAM_ALLOWED_USER_IDS?: string;
  TELEGRAM_TARGET_CHAT_ID?: string;
}
export const onRequestGet = async ({ env }: { env: Env }) => {
  const publisher = {
    webhookSecretConfigured: Boolean(env.TELEGRAM_WEBHOOK_SECRET),
    targetConfigured: Boolean(env.TELEGRAM_TARGET_CHAT_ID),
    allowedSenders: (env.TELEGRAM_ALLOWED_USER_IDS || "").split(",").map(v => v.trim()).filter(v => /^\\d+$/.test(v)).length
  };
  if (!env.TELEGRAM_BOT_TOKEN) return Response.json({ configured: false, publisher, error: "TELEGRAM_BOT_TOKEN is not configured." }, { status: 200 });
  const base = "https://api.telegram.org/bot" + env.TELEGRAM_BOT_TOKEN;
  try {
    const [meResponse, webhookResponse] = await Promise.all([
      fetch(base + "/getMe", { signal: AbortSignal.timeout(8000) }),
      fetch(base + "/getWebhookInfo", { signal: AbortSignal.timeout(8000) })
    ]);
    const me = await meResponse.json() as any;
    const webhook = await webhookResponse.json() as any;
    if (!meResponse.ok || !me.ok) return Response.json({ configured: true, publisher, error: "Telegram rejected the bot token." }, { status: 502 });
    return Response.json({ configured: true, publisher, bot: me.result, webhook: webhook.ok ? webhook.result : undefined }, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return Response.json({ configured: true, publisher, error: "Telegram API is temporarily unreachable." }, { status: 502 });
  }
};