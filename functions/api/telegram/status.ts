import { readTelegramConfig, safeConfigStatus, telegramBotId, type ConfigEnv } from "../../_lib/telegram-config";
interface Env extends ConfigEnv {}
export const onRequestGet = async ({ request, env }: { request: Request; env: Env }) => {
  const botId = telegramBotId(new URL(request.url).searchParams.get("bot"));
  let config;
  try { config = await readTelegramConfig(env, botId); }
  catch { return Response.json({ botId, configured: false, publisher: safeConfigStatus(null), error: "Stored Telegram configuration could not be decrypted." }, { status: 503, headers: { "Cache-Control": "no-store" } }); }
  const publisher = safeConfigStatus(config);
  if (!config?.botToken) return Response.json({ botId, configured: false, publisher, error: "Telegram bot configuration is not saved." }, { headers: { "Cache-Control": "no-store" } });
  const base = "https://api.telegram.org/bot" + config.botToken;
  try {
    const [meResponse, webhookResponse] = await Promise.all([
      fetch(base + "/getMe", { signal: AbortSignal.timeout(8000) }),
      fetch(base + "/getWebhookInfo", { signal: AbortSignal.timeout(8000) })
    ]);
    const me = await meResponse.json() as any;
    const webhook = await webhookResponse.json() as any;
    if (!meResponse.ok || !me.ok) return Response.json({ botId, configured: true, publisher, error: "Telegram rejected the bot token." }, { status: 502, headers: { "Cache-Control": "no-store" } });
    let channel: unknown;
    if (botId === "primary" && config.targetChatId) {
      const memberResponse = await fetch(base + "/getChatMember", {
        method: "POST", headers: { "content-type": "application/json" },
        body: JSON.stringify({ chat_id: config.targetChatId, user_id: me.result.id }),
        signal: AbortSignal.timeout(8000)
      });
      const member = await memberResponse.json() as any;
      if (member.ok) {
        const role = member.result?.status;
        channel = { status: role, canPostMessages: role === "administrator" && member.result?.can_post_messages !== false };
      } else channel = { error: "Bot membership or channel permissions could not be verified." };
    }
    return Response.json({ botId, configured: true, publisher, bot: { id: me.result.id, username: me.result.username, first_name: me.result.first_name }, webhook: webhook.ok ? webhook.result : undefined, channel, demoPublishingDisabled: botId === "demo" }, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return Response.json({ botId, configured: true, publisher, error: "Telegram API is temporarily unreachable." }, { status: 502, headers: { "Cache-Control": "no-store" } });
  }
};
