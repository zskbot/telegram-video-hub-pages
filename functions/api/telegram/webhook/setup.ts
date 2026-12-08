import { readTelegramConfig, telegramBotId, type ConfigEnv } from "../../../_lib/telegram-config";
interface Env extends ConfigEnv {}
export const onRequestPost = async ({ request, env }: { request: Request; env: Env }) => {
  const botId = telegramBotId(new URL(request.url).searchParams.get("bot"));
  let config;
  try { config = await readTelegramConfig(env, botId); } catch { return Response.json({ ok: false, error: "Stored configuration unavailable." }, { status: 503 }); }
  if (!config?.botToken || !config.webhookSecret) return Response.json({ ok: false, error: "Save Telegram bot settings in Preview first." }, { status: 503 });
  const origin = request.headers.get("Origin");
  if (origin && origin !== new URL(request.url).origin) return Response.json({ ok: false }, { status: 403 });
  const webhookUrl = new URL("/api/telegram/webhook", request.url);
  webhookUrl.searchParams.set("bot", botId);
  const base = "https://api.telegram.org/bot" + config.botToken + "/";
  try {
    if (botId === "admin") {
      const commands = [{ command: "help", description: "Show admin commands" }, { command: "status", description: "Check bot and webhook status" }, { command: "stats", description: "Show Preview D1 counts" }, { command: "videos", description: "List latest video metadata" }, { command: "sources", description: "Check source health" }, { command: "ping", description: "Check webhook response" }];
      const commandResponse = await fetch(base + "setMyCommands", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ commands }), signal: AbortSignal.timeout(8000) });
      const commandResult = await commandResponse.json() as { ok?: boolean; description?: string };
      if (!commandResponse.ok || !commandResult.ok) return Response.json({ ok: false, error: commandResult.description || "Could not register admin bot commands." }, { status: 502 });
    }
    const response = await fetch(base + "setWebhook", {
      method: "POST", headers: { "content-type": "application/json" },
      body: JSON.stringify({ url: webhookUrl.toString(), secret_token: config.webhookSecret, allowed_updates: ["message", "channel_post", "edited_channel_post"], drop_pending_updates: false }),
      signal: AbortSignal.timeout(10000)
    });
    const result = await response.json() as { ok?: boolean; description?: string };
    if (!response.ok || !result.ok) return Response.json({ ok: false, error: result.description || "Telegram rejected webhook setup." }, { status: 502 });
    const verifyResponse = await fetch(base + "getWebhookInfo", { signal: AbortSignal.timeout(8000) });
    const verify = await verifyResponse.json() as { ok?: boolean; description?: string; result?: { url?: string; pending_update_count?: number; last_error_message?: string } };
    if (!verifyResponse.ok || !verify.ok || verify.result?.url !== webhookUrl.toString()) {
      return Response.json({ ok: false, error: verify.description || "Webhook was accepted but could not be verified against the configured Preview URL." }, { status: 502 });
    }
    return Response.json({
      ok: true, verified: true, botId, webhookUrl: webhookUrl.toString(),
      pendingUpdateCount: verify.result.pending_update_count || 0,
      lastErrorMessage: verify.result.last_error_message || null,
      nextStep: "Webhook configured. Open your bot in Telegram and send /start, then /id.",
      demoPublishingDisabled: botId === "demo"
    }, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return Response.json({ ok: false, error: "Telegram API is temporarily unreachable." }, { status: 502 });
  }
};
