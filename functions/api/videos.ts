import type { ConfigEnv } from "../_lib/telegram-config";
interface Env extends ConfigEnv {}
type VideoRow = {
  id: string; source: string; source_id: string; title: string; caption: string | null;
  source_name: string; media_type: string; duration_seconds: number | null;
  mime_type: string | null; chat_id: string | null; message_id: string | null;
  message_date: string | null; rights_status: string; created_at: string;
};
export const onRequestGet = async ({ request, env }: { request: Request; env: Env }) => {
  if (!env.TELEGRAM_CONFIG_DB) return Response.json({ ok: false, error: "Preview D1 is unavailable." }, { status: 503 });
  const url = new URL(request.url);
  const source = url.searchParams.get("source");
  const limit = Math.min(100, Math.max(1, Number(url.searchParams.get("limit") || 50)));
  const cursor = url.searchParams.get("before");
  if (source && !["telegram_bot", "telegram_bot_demo", "telegram_channel", "connectchats"].includes(source)) return Response.json({ ok: false, error: "Invalid source filter." }, { status: 400 });
  try {
    const where = [source ? "source = ?" : "", cursor ? "created_at < ?" : ""].filter(Boolean).join(" AND ");
    const sql = "SELECT id, source, source_id, title, caption, source_name, media_type, duration_seconds, mime_type, chat_id, message_id, message_date, rights_status, created_at FROM video_records " + (where ? "WHERE " + where : "") + " ORDER BY created_at DESC LIMIT ?";
    const stmt = env.TELEGRAM_CONFIG_DB.prepare(sql);
    const rows = await stmt.bind(...[...(source ? [source] : []), ...(cursor ? [cursor] : []), limit]).all<VideoRow>();
    return Response.json({ ok: true, items: rows.results || [], count: rows.results?.length || 0, source: source || "all" }, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return Response.json({ ok: false, error: "Video records could not be read from Preview D1." }, { status: 503, headers: { "Cache-Control": "no-store" } });
  }
};