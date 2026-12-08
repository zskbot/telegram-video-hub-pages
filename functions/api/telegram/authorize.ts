import { decryptConfig, encryptConfig, readTelegramConfig, type ConfigEnv } from "../../_lib/telegram-config";
import { getCookie, json, sessionCookie, type TelegramOidcEnv } from "../../_lib/telegram-oidc";

type Env = ConfigEnv & Omit<TelegramOidcEnv, "TELEGRAM_CONFIG_DB">;

async function currentUser(request: Request, env: Env) {
  const session = getCookie(request, sessionCookie);
  if (!session || !env.TELEGRAM_CONFIG_DB) return null;
  const row = await env.TELEGRAM_CONFIG_DB.prepare(
    "SELECT telegram_user_id, username, display_name, expires_at FROM telegram_login_sessions WHERE session_id = ?"
  ).bind(session).first<{ telegram_user_id: string; username: string | null; display_name: string | null; expires_at: number }>();
  if (!row || Number(row.expires_at) <= Date.now()) return null;
  return row;
}

async function writeConfig(env: Env, config: NonNullable<Awaited<ReturnType<typeof readTelegramConfig>>>) {
  if (!env.TELEGRAM_CONFIG_DB || !env.TELEGRAM_CONFIG_ENCRYPTION_KEY) throw new Error("Preview encrypted configuration storage is unavailable.");
  const encrypted = await encryptConfig(config, env.TELEGRAM_CONFIG_ENCRYPTION_KEY);
  await env.TELEGRAM_CONFIG_DB.prepare(
    "INSERT INTO telegram_config (id, ciphertext, iv, schema_version, updated_at) VALUES ('primary', ?, ?, 1, CURRENT_TIMESTAMP) ON CONFLICT(id) DO UPDATE SET ciphertext = excluded.ciphertext, iv = excluded.iv, schema_version = 1, updated_at = CURRENT_TIMESTAMP"
  ).bind(encrypted.ciphertext, encrypted.iv).run();
}

export const onRequestGet = async ({ request, env }: { request: Request; env: Env }) => {
  try {
    const user = await currentUser(request, env);
    if (!user) return json({ authenticated: false }, 401);
    const config = await readTelegramConfig(env, "primary");
    const ids = new Set((config?.allowedUserIds || "").split(",").map(v => v.trim()).filter(Boolean));
    return json({ authenticated: true, authorized: ids.has(String(user.telegram_user_id)), user: { id: user.telegram_user_id, username: user.username, name: user.display_name } });
  } catch {
    return json({ error: "Could not read Telegram sender authorization." }, 503);
  }
};

export const onRequestPost = async ({ request, env }: { request: Request; env: Env }) => {
  try {
    const user = await currentUser(request, env);
    if (!user) return json({ error: "Sign in with Telegram before authorizing this sender." }, 401);
    const config = await readTelegramConfig(env, "primary");
    if (!config?.botToken || !config.webhookSecret) return json({ error: "The primary bot and webhook must be configured in Preview first." }, 503);
    if (!config.targetChatId) return json({ error: "Connect the destination channel first. Add the bot as an administrator with Post Messages permission and configure the channel destination in Preview." }, 409);
    const apiBase = "https://api.telegram.org/bot" + config.botToken + "/";
    const meResponse = await fetch(apiBase + "getMe", { signal: AbortSignal.timeout(8000) });
    const me = await meResponse.json() as { ok?: boolean; result?: { id?: number } };
    if (!me.ok || !me.result?.id) return json({ error: "Could not verify the configured Telegram bot." }, 502);
    const [userResponse, botResponse] = await Promise.all([
      fetch(apiBase + "getChatMember", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ chat_id: config.targetChatId, user_id: user.telegram_user_id }), signal: AbortSignal.timeout(8000) }),
      fetch(apiBase + "getChatMember", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ chat_id: config.targetChatId, user_id: me.result.id }), signal: AbortSignal.timeout(8000) })
    ]);
    const userMember = await userResponse.json() as { ok?: boolean; result?: { status?: string } };
    const botMember = await botResponse.json() as { ok?: boolean; result?: { status?: string; can_post_messages?: boolean } };
    if (!userMember.ok || !["creator", "administrator"].includes(userMember.result?.status || "")) {
      return json({ error: "This Telegram account is not an administrator of the destination channel. Sign in with a channel owner/admin account." }, 403);
    }
    if (!botMember.ok || botMember.result?.status !== "administrator" || botMember.result.can_post_messages === false) {
      return json({ error: "The bot must be a channel administrator with permission to post messages." }, 409);
    }
    const ids = new Set((config.allowedUserIds || "").split(",").map(v => v.trim()).filter(v => /^\d+$/.test(v)));
    ids.add(String(user.telegram_user_id));
    await writeConfig(env, { ...config, allowedUserIds: [...ids].join(",") });
    return json({ ok: true, authorized: true, telegramUserId: String(user.telegram_user_id) });
  } catch (error) {
    return json({ error: error instanceof Error ? error.message : "Could not authorize this Telegram account." }, 503);
  }
};

export const onRequestDelete = async ({ request, env }: { request: Request; env: Env }) => {
  try {
    const user = await currentUser(request, env);
    if (!user) return json({ error: "Sign in with Telegram before changing authorization." }, 401);
    const config = await readTelegramConfig(env, "primary");
    if (!config) return json({ ok: true, authorized: false });
    const id = String(user.telegram_user_id);
    const ids = (config.allowedUserIds || "").split(",").map(v => v.trim()).filter(v => /^\d+$/.test(v) && v !== id);
    await writeConfig(env, { ...config, allowedUserIds: ids.join(",") });
    return json({ ok: true, authorized: false });
  } catch (error) {
    return json({ error: error instanceof Error ? error.message : "Could not revoke Telegram authorization." }, 503);
  }
};
