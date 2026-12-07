import { constantTimeEqual, type ConfigEnv } from "../../_lib/telegram-config";
interface Env extends ConfigEnv {}
type Incoming = {
  sourceId: string; title?: string; caption?: string; sourceName: string; mediaType?: string;
  durationSeconds?: number; mimeType?: string; chatId?: string; messageId?: string;
  messageDate?: string; metadata?: Record<string, unknown>;
};
export const onRequestPost = async ({ request, env }: { request: Request; env: Env }) => {
  if (!env.TELEGRAM_CONFIG_DB || !env.TELEGRAM_CONFIG_ADMIN_KEY) return Response.json({ ok: false, error: "Preview import authentication is not configured." }, { status: 503 });
  const supplied = (request.headers.get("Authorization") || "").replace(/^Bearer\s+/i, "");
  if (!constantTimeEqual(supplied, env.TELEGRAM_CONFIG_ADMIN_KEY)) return Response.json({ ok: false, error: "Import authentication failed." }, { status: 401 });
  let body: { items?: Incoming[] };
  try { body = await request.json() as { items?: Incoming[] }; } catch { return Response.json({ ok: false, error: "Invalid JSON." }, { status: 400 }); }
  if (!Array.isArray(body.items) || body.items.length < 1 || body.items.length > 100) return Response.json({ ok: false, error: "Submit between 1 and 100 normalized items." }, { status: 400 });
  const items = body.items.filter(x => x && typeof x.sourceId === "string" && x.sourceId.length <= 500 && typeof x.sourceName === "string" && x.sourceName.length <= 300 && (x.mediaType === undefined || x.mediaType === "video"));
  if (items.length !== body.items.length) return Response.json({ ok: false, error: "Every item must be a video with a source ID and source name." }, { status: 400 });
  try {
    const statements = items.map(item => {
      const id = "connectchats:" + item.sourceId;
      return env.TELEGRAM_CONFIG_DB!.prepare("INSERT INTO video_records (id, source, source_id, title, caption, source_name, media_type, duration_seconds, mime_type, chat_id, message_id, message_date, rights_status, metadata_json, updated_at) VALUES (?, 'connectchats', ?, ?, ?, ?, 'video', ?, ?, ?, ?, ?, 'quarantined', ?, CURRENT_TIMESTAMP) ON CONFLICT(source, source_id) DO UPDATE SET title=excluded.title, caption=excluded.caption, source_name=excluded.source_name, duration_seconds=excluded.duration_seconds, mime_type=excluded.mime_type, chat_id=excluded.chat_id, message_id=excluded.message_id, message_date=excluded.message_date, metadata_json=excluded.metadata_json, updated_at=CURRENT_TIMESTAMP")
        .bind(id, item.sourceId, (item.title || "Telegram video").slice(0, 180), (item.caption || "").slice(0, 4000), item.sourceName, item.durationSeconds || null, item.mimeType || null, item.chatId || null, item.messageId || null, item.messageDate || null, JSON.stringify(item.metadata || {}));
    });
    await env.TELEGRAM_CONFIG_DB.batch(statements);
    await env.TELEGRAM_CONFIG_DB.prepare("INSERT INTO source_sync_state (source, last_synced_at, last_status, last_error, updated_at) VALUES ('connectchats', CURRENT_TIMESTAMP, 'success', NULL, CURRENT_TIMESTAMP) ON CONFLICT(source) DO UPDATE SET last_synced_at=CURRENT_TIMESTAMP, last_status='success', last_error=NULL, updated_at=CURRENT_TIMESTAMP").run();
    return Response.json({ ok: true, imported: items.length, rightsStatus: "quarantined" }, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return Response.json({ ok: false, error: "ConnectChats items could not be stored in Preview D1." }, { status: 503 });
  }
};