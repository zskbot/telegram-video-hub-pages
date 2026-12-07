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
  try {
    const response = await fetch("https://api.telegram.org/bot" + config.botToken + "/setWebhook", {
      method: "POST", headers: { "content-type": "application/json" },
      body: JSON.stringify({ url: webhookUrl.toString(), secret_token: config.webhookSecret, allowed_updates: ["message"], drop_pending_updates: false }),
      signal: AbortSignal.timeout(10000)
    });
    const result = await response.json() as { ok?: boolean; description?: string };
    if (!response.ok || !result.ok) return Response.json({ ok: false, error: result.description || "Telegram rejected webhook setup." }, { status: 502 });
    return Response.json({ ok: true, botId, webhookUrl: webhookUrl.toString(), demoPublishingDisabled: botId === "demo" }, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return Response.json({ ok: false, error: "Telegram API is temporarily unreachable." }, { status: 502 });
  }
};
