import { readTelegramConfig, type ConfigEnv } from "../../_lib/telegram-config";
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

export const onRequestGet = async ({ request, env }: { request: Request; env: Env }) => {
  const user = await userSession(request, env);
  if (!user) return json({ error: "Sign in with Telegram first." }, 401);
  if (!env.TELEGRAM_CONFIG_DB) return json({ error: "Preview D1 is unavailable." }, 503);
  try {
    const rows = await env.TELEGRAM_CONFIG_DB.prepare(
      "SELECT id, chat_id, title, username, status, last_message_at, created_at FROM telegram_sources WHERE status='active' AND added_by_telegram_user_id=? ORDER BY created_at DESC LIMIT 500"
    ).bind(user.telegram_user_id).all();
    return json({ ok: true, items: rows.results || [] });
  } catch {
    return json({ error: "Telegram source registry is not initialized. Apply migration 0004 first." }, 503);
  }
};

export const onRequestPost = async ({ request, env }: { request: Request; env: Env }) => {
  const user = await userSession(request, env);
  if (!user) return json({ error: "Sign in with Telegram first." }, 401);
  if (!env.TELEGRAM_CONFIG_DB) return json({ error: "Preview D1 is unavailable." }, 503);
  const origin = request.headers.get("Origin");
  if (origin && origin !== new URL(request.url).origin) return json({ error: "Cross-origin request rejected." }, 403);
  try {
    const body = await request.json() as { chatId?: unknown };
    const chatId = typeof body.chatId === "string" ? body.chatId.trim() : "";
    if (!/^@[A-Za-z0-9_]{5,}$/.test(chatId) && !/^-100\d{6,}$/.test(chatId)) {
      return json({ error: "Enter a public channel username such as @mychannel, or a private channel ID beginning with -100." }, 400);
    }
    const config = await readTelegramConfig(env, "primary");
    if (!config?.botToken) return json({ error: "Primary Telegram bot is not configured." }, 503);
    const base = "https://api.telegram.org/bot" + config.botToken + "/";
    const meResponse = await fetch(base + "getMe", { signal: AbortSignal.timeout(8000) });
    const me = await meResponse.json() as { ok?: boolean; result?: { id?: number } };
    if (!me.ok || !me.result?.id) return json({ error: "Could not verify the configured bot." }, 502);
    const options = { method: "POST", headers: { "content-type": "application/json" }, signal: AbortSignal.timeout(8000) };
    const [chatResponse, userResponse, botResponse] = await Promise.all([
      fetch(base + "getChat", { ...options, body: JSON.stringify({ chat_id: chatId }) }),
      fetch(base + "getChatMember", { ...options, body: JSON.stringify({ chat_id: chatId, user_id: Number(user.telegram_user_id) }) }),
      fetch(base + "getChatMember", { ...options, body: JSON.stringify({ chat_id: chatId, user_id: me.result.id }) })
    ]);
    const [chat, userMember, botMember] = await Promise.all([
      chatResponse.json(), userResponse.json(), botResponse.json()
    ]) as [
      { ok?: boolean; result?: { id?: number; title?: string; username?: string; type?: string }; description?: string },
      { ok?: boolean; result?: { status?: string }; description?: string },
      { ok?: boolean; result?: { status?: string }; description?: string }
    ];
    if (!chat.ok || chat.result?.type !== "channel" || !chat.result.id) return json({ error: chat.description || "The supplied chat is not a channel accessible to the bot." }, 400);
    if (!userMember.ok || !["creator", "administrator"].includes(userMember.result?.status || "")) {
      return json({ error: "Your signed-in Telegram account must be the channel owner or an administrator." }, 403);
    }
    if (!botMember.ok || !["creator", "administrator"].includes(botMember.result?.status || "")) {
      return json({ error: "Add the bot to this source channel as an administrator before adding it." }, 409);
    }
    const id = "telegram-source:" + String(chat.result.id);
    await env.TELEGRAM_CONFIG_DB.prepare(
      "INSERT INTO telegram_sources (id, chat_id, title, username, added_by_telegram_user_id, status, updated_at) VALUES (?, ?, ?, ?, ?, 'active', CURRENT_TIMESTAMP) ON CONFLICT(chat_id) DO UPDATE SET title=excluded.title, username=excluded.username, added_by_telegram_user_id=excluded.added_by_telegram_user_id, status='active', updated_at=CURRENT_TIMESTAMP"
    ).bind(id, String(chat.result.id), chat.result.title || chat.result.username || chatId, chat.result.username || null, user.telegram_user_id).run();
    return json({ ok: true, source: { id, chat_id: String(chat.result.id), title: chat.result.title, username: chat.result.username || null, status: "active" } });
  } catch (error) {
    return json({ error: error instanceof Error ? error.message : "Could not add Telegram source." }, 503);
  }
};

export const onRequestDelete = async ({ request, env }: { request: Request; env: Env }) => {
  const user = await userSession(request, env);
  if (!user) return json({ error: "Sign in with Telegram first." }, 401);
  if (!env.TELEGRAM_CONFIG_DB) return json({ error: "Preview D1 is unavailable." }, 503);
  const origin = request.headers.get("Origin");
  if (origin && origin !== new URL(request.url).origin) return json({ error: "Cross-origin request rejected." }, 403);
  try {
    const body = await request.json() as { chatId?: unknown };
    const chatId = typeof body.chatId === "string" ? body.chatId.trim() : "";
    if (!/^-100\d{6,}$/.test(chatId)) return json({ error: "Invalid channel ID." }, 400);
    await env.TELEGRAM_CONFIG_DB.prepare(
      "UPDATE telegram_sources SET status='paused', updated_at=CURRENT_TIMESTAMP WHERE chat_id=? AND added_by_telegram_user_id=?"
    ).bind(chatId, user.telegram_user_id).run();
    return json({ ok: true, paused: true });
  } catch {
    return json({ error: "Could not pause this Telegram source." }, 503);
  }
};
