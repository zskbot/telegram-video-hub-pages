import { readTelegramConfig, type ConfigEnv } from "../../_lib/telegram-config";
interface Env extends ConfigEnv {}
type TelegramMessage = {
  message_id: number;
  text?: string;
  caption?: string;
  video?: unknown;
  document?: { mime_type?: string };
  chat: { id: number; type: string };
  from?: { id: number };
};
async function api(token: string, method: string, body: unknown) {
  const response = await fetch(`https://api.telegram.org/bot${token}/${method}`, {
    method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body),
    signal: AbortSignal.timeout(15000)
  });
  const result = await response.json() as { ok?: boolean; description?: string; result?: unknown };
  if (!response.ok || !result.ok) throw new Error(result.description || "Telegram API request failed");
  return result.result;
}
function allowedIds(value = "") {
  return new Set(value.split(",").map(v => v.trim()).filter(v => /^\d+$/.test(v)));
}
function isVideo(message: TelegramMessage) {
  return Boolean(message.video || (message.document && message.document.mime_type?.toLowerCase().startsWith("video/")));
}
export const onRequestPost = async ({ request, env }: { request: Request; env: Env }) => {
  let config;
  try { config = await readTelegramConfig(env); } catch { return Response.json({ ok: false, error: "Stored configuration unavailable." }, { status: 503 }); }
  if (!config?.botToken || !config.webhookSecret) return Response.json({ ok: false, error: "Telegram webhook is not configured." }, { status: 503 });
  if (request.headers.get("X-Telegram-Bot-Api-Secret-Token") !== config.webhookSecret) return Response.json({ ok: false }, { status: 401 });
  let update: { message?: TelegramMessage };
  try { update = await request.json() as { message?: TelegramMessage }; }
  catch { return Response.json({ ok: false, error: "Invalid update payload." }, { status: 400 }); }
  const message = update.message;
  if (!message || message.chat?.type !== "private" || !message.from?.id) return Response.json({ ok: true });
  const token = config.botToken;
  const senderId = String(message.from.id);
  const reply = (text: string) => api(token, "sendMessage", { chat_id: message.chat.id, text });
  const command = message.text?.trim() || "";\n  const isStartCommand = /^\/start(?:@\w+)?(?:\s|$)/i.test(command);\n  const isIdCommand = /^\/id(?:@\w+)?(?:\s|$)/i.test(command);\n  if (isIdCommand || isStartCommand) {
    await reply(`Bot is online. Your Telegram user ID: ${senderId}. Send a video here after the administrator authorizes this ID.`);
    return Response.json({ ok: true });
  }
  if (!isVideo(message)) {
    await reply("Send me a video file (or a video as a document) and I will publish it to the configured channel.");
    return Response.json({ ok: true });
  }
  if (!allowedIds(config.allowedUserIds).has(senderId)) {
    await reply("This account is not authorized to publish. Ask the channel owner to add your numeric Telegram user ID.");
    return Response.json({ ok: true });
  }
  if (!config.targetChatId) {
    await reply("The destination channel is not configured yet. Ask the administrator to configure it in the Preview dashboard.");
    return Response.json({ ok: true });
  }
  try {
    const published = await api(token, "copyMessage", {
      chat_id: config.targetChatId,
      from_chat_id: message.chat.id,
      message_id: message.message_id
    }) as { message_id?: number };
    await reply(`Published successfully to the channel. Message ID: ${published.message_id ?? "ok"}`);
    return Response.json({ ok: true, published: true, message_id: published.message_id });
  } catch {
    await reply("I could not publish this video. Check that I am an administrator of the destination channel with permission to post messages, then try again.");
    return Response.json({ ok: false, error: "Telegram publish failed." }, { status: 502 });
  }
};
