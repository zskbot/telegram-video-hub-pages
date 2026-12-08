import { encryptConfig, readTelegramConfig, type ConfigEnv } from "../../_lib/telegram-config";
import { getCookie, json, sessionCookie, type TelegramOidcEnv } from "../../_lib/telegram-oidc";
type Env = ConfigEnv & Omit<TelegramOidcEnv, "TELEGRAM_CONFIG_DB">;

async function userSession(request: Request, env: Env) {
  const session = getCookie(request, sessionCookie);
  if (!session || !env.TELEGRAM_CONFIG_DB) return null;
  const row = await env.TELEGRAM_CONFIG_DB.prepare(
    "SELECT telegram_user_id, expires_at FROM telegram_login_sessions WHERE session_id = ?"
  ).bind(session).first<{ telegram_user_id: string; expires_at: number }>();
  return row && Number(row.expires_at) > Date.now() ? row : null;
}

export const onRequestPost = async ({ request, env }: { request: Request; env: Env }) => {
  try {
    const user = await userSession(request, env);
    if (!user) return json({ error: "Sign in with Telegram first." }, 401);
    const config = await readTelegramConfig(env, "primary");
    if (!config?.botToken || !config.webhookSecret) return json({ error: "The primary bot and webhook secret must be configured in Preview." }, 503);
    const body = await request.json() as { chatId?: unknown };
    const chatId = typeof body.chatId === "string" ? body.chatId.trim() : "";
    if (!/^@[A-Za-z0-9_]{5,}$/.test(chatId) && !/^-100\d{6,}$/.test(chatId)) {
      return json({ error: "Enter a public channel username such as @mychannel, or a private channel ID beginning with -100." }, 400);
    }
    const base = "https://api.telegram.org/bot" + config.botToken + "/";
    const meResponse = await fetch(base + "getMe", { signal: AbortSignal.timeout(8000) });
    const me = await meResponse.json() as { ok?: boolean; result?: { id?: number } };
    if (!me.ok || !me.result?.id) return json({ error: "Could not verify the configured bot token." }, 502);
    const [chatResponse, userResponse, botResponse] = await Promise.all([
      fetch(base + "getChat", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ chat_id: chatId }), signal: AbortSignal.timeout(8000) }),
      fetch(base + "getChatMember", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ chat_id: chatId, user_id: Number(user.telegram_user_id) }), signal: AbortSignal.timeout(8000) }),
      fetch(base + "getChatMember", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ chat_id: chatId, user_id: me.result.id }), signal: AbortSignal.timeout(8000) })
    ]);
    const [chat, userMember, botMember] = await Promise.all([chatResponse.json(), userResponse.json(), botResponse.json()]) as [
      { ok?: boolean; result?: { id?: number; title?: string; username?: string; type?: string }; description?: string },
      { ok?: boolean; result?: { status?: string }; description?: string },
      { ok?: boolean; result?: { status?: string; can_post_messages?: boolean }; description?: string }
    ];
    if (!chat.ok || chat.result?.type !== "channel") return json({ error: chat.description || "The destination must be a Telegram channel visible to this bot." }, 400);
    if (!userMember.ok || !["creator", "administrator"].includes(userMember.result?.status || "")) {
      return json({ error: "Your signed-in Telegram account must be the channel owner or an administrator." }, 403);
    }
    if (!botMember.ok || botMember.result?.status !== "administrator" || botMember.result.can_post_messages === false) {
      return json({ error: "Add the bot to this channel as an administrator and enable Post Messages permission." }, 409);
    }
    if (!env.TELEGRAM_CONFIG_DB || !env.TELEGRAM_CONFIG_ENCRYPTION_KEY) return json({ error: "Preview encrypted D1 storage is unavailable." }, 503);
    const encrypted = await encryptConfig({ ...config, targetChatId: String(chat.result.id) }, env.TELEGRAM_CONFIG_ENCRYPTION_KEY);
    await env.TELEGRAM_CONFIG_DB.prepare(
      "INSERT INTO telegram_config (id, ciphertext, iv, schema_version, updated_at) VALUES ('primary', ?, ?, 1, CURRENT_TIMESTAMP) ON CONFLICT(id) DO UPDATE SET ciphertext = excluded.ciphertext, iv = excluded.iv, schema_version = 1, updated_at = CURRENT_TIMESTAMP"
    ).bind(encrypted.ciphertext, encrypted.iv).run();
    return json({ ok: true, connected: true, channel: { id: String(chat.result.id), title: chat.result.title, username: chat.result.username || null } });
  } catch (error) {
    return json({ error: error instanceof Error ? error.message : "Could not connect the Telegram channel." }, 503);
  }
};
