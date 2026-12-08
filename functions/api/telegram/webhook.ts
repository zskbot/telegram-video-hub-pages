import { readTelegramConfig, telegramBotId, type ConfigEnv } from "../../_lib/telegram-config";
interface Env extends ConfigEnv {}
type TelegramMessage = {
  message_id: number; text?: string; caption?: string; date?: number;
  video?: { duration?: number; mime_type?: string; file_id?: string; file_unique_id?: string };
  document?: { duration?: number; mime_type?: string; file_id?: string; file_unique_id?: string; file_name?: string };
  chat: { id: number; type: string; title?: string; username?: string }; from?: { id: number };
};
async function api(token: string, method: string, body: unknown) {
  const response = await fetch(`https://api.telegram.org/bot${token}/${method}`, {
    method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body), signal: AbortSignal.timeout(15000)
  });
  const result = await response.json() as { ok?: boolean; description?: string; result?: unknown };
  if (!response.ok || !result.ok) throw new Error(result.description || "Telegram API request failed");
  return result.result;
}
function allowedIds(value = "") { return new Set(value.split(",").map(v => v.trim()).filter(v => /^\d+$/.test(v))); }
function isVideo(message: TelegramMessage) { return Boolean(message.video || (message.document && message.document.mime_type?.toLowerCase().startsWith("video/"))); }
export const onRequestPost = async ({ request, env }: { request: Request; env: Env }) => {
  const botId = telegramBotId(new URL(request.url).searchParams.get("bot"));
  let config;
  try { config = await readTelegramConfig(env, botId); }
  catch { return Response.json({ ok: false, error: "Stored configuration unavailable." }, { status: 503 }); }
  if (!config?.botToken || !config.webhookSecret) return Response.json({ ok: false, error: "Telegram webhook is not configured." }, { status: 503 });
  if (request.headers.get("X-Telegram-Bot-Api-Secret-Token") !== config.webhookSecret) return Response.json({ ok: false }, { status: 401 });
  let update: { message?: TelegramMessage; channel_post?: TelegramMessage; edited_channel_post?: TelegramMessage };
  try { update = await request.json() as typeof update; }
  catch { return Response.json({ ok: false, error: "Invalid update payload." }, { status: 400 }); }

  // Ingest new and edited posts from explicitly registered source channels.
  const channelMessage = update.channel_post || update.edited_channel_post;
  if (channelMessage?.chat?.type === "channel") {
    if (!env.TELEGRAM_CONFIG_DB) return Response.json({ ok: false, error: "Preview D1 unavailable." }, { status: 503 });
    const chatId = String(channelMessage.chat.id);
    const source = await env.TELEGRAM_CONFIG_DB.prepare(
      "SELECT title, username FROM telegram_sources WHERE chat_id=? AND status='active' LIMIT 1"
    ).bind(chatId).first<{ title: string; username: string | null }>();
    if (!source) return Response.json({ ok: true, ignored: "unregistered_channel" });
    if (!isVideo(channelMessage)) return Response.json({ ok: true, ignored: "not_video" });
    const media = channelMessage.video || channelMessage.document!;
    const sourceId = "channel:" + chatId + ":" + String(channelMessage.message_id);
    const recordId = "telegram_channel:" + sourceId;
    const title = (channelMessage.caption || channelMessage.document?.file_name || "Telegram channel video").slice(0, 180);
    try {
      await env.TELEGRAM_CONFIG_DB.prepare(
        "INSERT INTO video_records (id, source, source_id, title, caption, source_name, media_type, duration_seconds, mime_type, file_id, file_unique_id, chat_id, message_id, message_date, rights_status, metadata_json, updated_at) VALUES (?, 'telegram_channel', ?, ?, ?, ?, 'video', ?, ?, ?, ?, ?, ?, ?, 'quarantined', ?, CURRENT_TIMESTAMP) ON CONFLICT(source, source_id) DO UPDATE SET title=excluded.title, caption=excluded.caption, duration_seconds=excluded.duration_seconds, mime_type=excluded.mime_type, file_id=excluded.file_id, file_unique_id=excluded.file_unique_id, message_date=excluded.message_date, metadata_json=excluded.metadata_json, updated_at=CURRENT_TIMESTAMP"
      ).bind(
        recordId, sourceId, title, (channelMessage.caption || "").slice(0, 4000),
        source.title || source.username || chatId, media.duration || null, media.mime_type || null,
        media.file_id || null, media.file_unique_id || null, chatId, String(channelMessage.message_id),
        channelMessage.date ? new Date(channelMessage.date * 1000).toISOString() : null,
        JSON.stringify({ chatId, channelUsername: channelMessage.chat.username || source.username, updateType: update.edited_channel_post ? "edited_channel_post" : "channel_post", rightsStatus: "quarantined" })
      ).run();
      await env.TELEGRAM_CONFIG_DB.prepare(
        "UPDATE telegram_sources SET last_message_at=CURRENT_TIMESTAMP, updated_at=CURRENT_TIMESTAMP WHERE chat_id=?"
      ).bind(chatId).run();
      await env.TELEGRAM_CONFIG_DB.prepare(
        "INSERT INTO source_sync_state (source, last_synced_at, last_status, last_error, updated_at) VALUES (?, CURRENT_TIMESTAMP, 'success', NULL, CURRENT_TIMESTAMP) ON CONFLICT(source) DO UPDATE SET last_synced_at=CURRENT_TIMESTAMP, last_status='success', last_error=NULL, updated_at=CURRENT_TIMESTAMP"
      ).bind("telegram_channel:" + chatId).run();
      return Response.json({ ok: true, ingested: true, source: chatId, messageId: channelMessage.message_id });
    } catch {
      return Response.json({ ok: false, error: "Channel video metadata could not be saved to Preview D1." }, { status: 503 });
    }
  }

  const message = update.message;
  if (!message || message.chat?.type !== "private" || !message.from?.id) return Response.json({ ok: true });
  const senderId = String(message.from.id);
  const reply = (text: string) => api(config!.botToken, "sendMessage", { chat_id: message.chat.id, text });
  const label = botId === "demo" ? "[DEMO] " : botId === "admin" ? "[ADMIN] " : "";
  if (message.text?.trim() === "/id" || message.text?.trim() === "/start") {
    await reply(`${label}Bot is online. Your Telegram user ID: ${senderId}. ${botId === "demo" ? "This test bot only records video metadata; publishing is disabled." : botId === "admin" ? "Add this ID to Allowed User IDs in Preview Settings, then use /help." : "Send a video after the administrator authorizes this ID."}`);
    return Response.json({ ok: true, botId });
  }
  if (botId === "admin" && message.text?.trim().startsWith("/")) {
    const command = message.text.trim().split(/\s+/, 1)[0].split("@")[0].toLowerCase();
    if (!allowedIds(config.allowedUserIds).has(senderId)) {
      await reply("[ADMIN] Access denied. Send /id to get your Telegram ID, then add it to Allowed User IDs in Preview Settings.");
      return Response.json({ ok: true, botId, authorized: false });
    }
    if (command === "/help") {
      await reply("[ADMIN] Telegram Hub control\n/help — commands\n/status — webhook status\n/stats — D1 counts\n/videos — latest video metadata\n/sources — source health\n/ping — runtime check");
    } else if (command === "/ping") {
      await reply("[ADMIN] Pong. Webhook is receiving updates.");
    } else if (command === "/status") {
      const wr = await fetch("https://api.telegram.org/bot" + config.botToken + "/getWebhookInfo", { signal: AbortSignal.timeout(8000) });
      const wh = await wr.json() as { ok?: boolean; result?: { url?: string; pending_update_count?: number; last_error_message?: string } };
      await reply("[ADMIN] Runtime: online\nWebhook: " + (wh.ok && wh.result?.url ? "configured" : "not configured") + "\nPending updates: " + (wh.result?.pending_update_count ?? "unknown") + "\nLast error: " + (wh.result?.last_error_message || "none"));
    } else if (command === "/stats" || command === "/videos") {
      if (!env.TELEGRAM_CONFIG_DB) { await reply("[ADMIN] Preview D1 unavailable."); return Response.json({ ok: false }, { status: 503 }); }
      const total = await env.TELEGRAM_CONFIG_DB.prepare("SELECT COUNT(*) AS count FROM video_records").first<{ count: number }>();
      const rows = await env.TELEGRAM_CONFIG_DB.prepare("SELECT title, source FROM video_records ORDER BY updated_at DESC LIMIT 5").all<{ title: string; source: string }>();
      const latest = (rows.results || []).map((r, i) => String(i + 1) + ". " + (r.title || "Untitled").slice(0, 70) + " · " + r.source).join("\n");
      await reply("[ADMIN] Preview D1 videos: " + (total?.count ?? 0) + (command === "/videos" ? "\nLatest:\n" + (latest || "No records yet.") : ""));
    } else if (command === "/sources") {
      if (!env.TELEGRAM_CONFIG_DB) { await reply("[ADMIN] Preview D1 unavailable."); return Response.json({ ok: false }, { status: 503 }); }
      const rows = await env.TELEGRAM_CONFIG_DB.prepare("SELECT source, last_status FROM source_sync_state ORDER BY source").all<{ source: string; last_status: string }>();
      await reply("[ADMIN] Source health\n" + ((rows.results || []).map(r => r.source + ": " + r.last_status).join("\n") || "No source records."));
    } else {
      await reply("[ADMIN] Unknown command. Send /help.");
    }
    return Response.json({ ok: true, botId });
  }
  if (!isVideo(message)) {
    await reply(botId === "demo" ? "[DEMO] Send a video to test metadata ingestion. Nothing will be published." : "Send me a video file (or a video as a document) and I will publish it to the configured channel.");
    return Response.json({ ok: true, botId });
  }
  if (!allowedIds(config.allowedUserIds).has(senderId)) {
    await reply(label + "This account is not authorized. Ask the administrator to add your numeric Telegram user ID.");
    return Response.json({ ok: true });
  }
  if (!env.TELEGRAM_CONFIG_DB) {
    await reply("Preview D1 is unavailable, so this video cannot be ingested safely yet.");
    return Response.json({ ok: false, error: "Preview D1 is unavailable." }, { status: 503 });
  }
  const media = message.video || message.document!;
  const source = botId === "demo" ? "telegram_bot_demo" : "telegram_bot";
  const sourceId = botId + ":" + String(message.chat.id) + ":" + String(message.message_id);
  try {
    await env.TELEGRAM_CONFIG_DB.prepare(
      "INSERT INTO video_records (id, source, source_id, title, caption, source_name, media_type, duration_seconds, mime_type, file_id, file_unique_id, chat_id, message_id, message_date, rights_status, metadata_json, updated_at) VALUES (?, ?, ?, ?, ?, ?, 'video', ?, ?, ?, ?, ?, ?, ?, 'quarantined', ?, CURRENT_TIMESTAMP) ON CONFLICT(source, source_id) DO UPDATE SET title=excluded.title, caption=excluded.caption, duration_seconds=excluded.duration_seconds, mime_type=excluded.mime_type, file_id=excluded.file_id, file_unique_id=excluded.file_unique_id, message_date=excluded.message_date, metadata_json=excluded.metadata_json, updated_at=CURRENT_TIMESTAMP"
    ).bind(
      "telegram_bot:" + sourceId, source, sourceId, (message.caption || message.document?.file_name || "Telegram video").slice(0, 180),
      (message.caption || "").slice(0, 4000), botId === "demo" ? "Telegram Demo Bot" : "Telegram Bot API",
      media.duration || null, media.mime_type || null, media.file_id || null, media.file_unique_id || null,
      String(message.chat.id), String(message.message_id), message.date ? new Date(message.date * 1000).toISOString() : null,
      JSON.stringify({ senderId, chatType: message.chat.type, botId, rightsStatus: "quarantined" })
    ).run();
    await env.TELEGRAM_CONFIG_DB.prepare(
      "INSERT INTO source_sync_state (source, last_synced_at, last_status, last_error, updated_at) VALUES (?, CURRENT_TIMESTAMP, 'success', NULL, CURRENT_TIMESTAMP) ON CONFLICT(source) DO UPDATE SET last_synced_at=CURRENT_TIMESTAMP, last_status='success', last_error=NULL, updated_at=CURRENT_TIMESTAMP"
    ).bind(source).run();
  } catch {
    await reply(label + "Video metadata could not be saved to Preview D1. Please retry.");
    return Response.json({ ok: false, error: "D1 ingestion failed." }, { status: 503 });
  }
  if (botId === "demo") {
    await reply("[DEMO] Test successful: video metadata saved to Preview D1 in quarantine. Publishing and media copying are disabled.");
    return Response.json({ ok: true, botId, ingested: true, published: false });
  }
  if (!config.targetChatId) {
    await reply("The destination channel is not configured yet. Ask the administrator to configure it in the Preview dashboard.");
    return Response.json({ ok: true, botId, ingested: true, published: false });
  }
  try {
    const published = await api(config.botToken, "copyMessage", { chat_id: config.targetChatId, from_chat_id: message.chat.id, message_id: message.message_id }) as { message_id?: number };
    await reply(`Published successfully to the channel. Message ID: ${published.message_id ?? "ok"}`);
    return Response.json({ ok: true, botId, published: true, message_id: published.message_id });
  } catch {
    await reply("I could not publish this video. Check bot channel permissions, then try again.");
    return Response.json({ ok: false, error: "Telegram publish failed." }, { status: 502 });
  }
};
