import { readTelegramConfig, telegramBotId, type ConfigEnv } from "../../../_lib/telegram-config";
import { studioJson, studioUser, type StudioEnv } from "../../../_lib/studio-auth";
type Env = ConfigEnv & StudioEnv;
type MediaRow = { file_id: string | null; mime_type: string | null; source: string; metadata_json: string | null };

export const onRequestGet = async ({ request, env, params }: {
  request: Request; env: Env; params: Record<string, string>;
}) => {
  if (!env.TELEGRAM_CONFIG_DB) return studioJson({ ok: false, error: "Preview D1 is unavailable." }, 503);
  const userId = await studioUser(request, env);
  if (!userId) return studioJson({ ok: false, error: "Sign in with Telegram first." }, 401);

  let row: MediaRow | null;
  try {
    row = await env.TELEGRAM_CONFIG_DB.prepare(
      "SELECT file_id, mime_type, source, metadata_json FROM video_records WHERE id=? AND source IN ('telegram_bot','telegram_channel') AND rights_status='verified' AND EXISTS (SELECT 1 FROM video_rights_reviews r WHERE r.video_id=video_records.id AND r.decision='verified') LIMIT 1"
    ).bind(params.id).first<MediaRow>();
  } catch {
    return studioJson({ ok: false, error: "Video metadata could not be read." }, 503);
  }
  if (!row?.file_id) return studioJson({ ok: false, error: "Only verified Telegram media can be played." }, 404);

  let metadata: { botId?: string } = {};
  try { metadata = JSON.parse(row.metadata_json || "{}") as { botId?: string }; } catch { /* legacy rows use primary */ }
  const botId = telegramBotId(metadata.botId);
  let config;
  try { config = await readTelegramConfig(env, botId); }
  catch { return studioJson({ ok: false, error: "Telegram source credentials are unavailable." }, 503); }
  const authorized = new Set((config?.allowedUserIds || "").split(",").map(value => value.trim()).filter(Boolean));
  if (!authorized.has(userId)) return studioJson({ ok: false, error: "This Telegram account is not authorized for this private media library." }, 403);
  if (!config?.botToken) return studioJson({ ok: false, error: "Telegram source bot is not configured." }, 503);

  try {
    const infoResponse = await fetch("https://api.telegram.org/bot" + config.botToken + "/getFile", {
      method: "POST", headers: { "content-type": "application/json" },
      body: JSON.stringify({ file_id: row.file_id }), signal: AbortSignal.timeout(10000)
    });
    const info = await infoResponse.json() as { ok?: boolean; result?: { file_path?: string }; description?: string };
    if (!infoResponse.ok || !info.ok || !info.result?.file_path) return studioJson({ ok: false, error: info.description || "Telegram could not resolve this file." }, 502);

    const headers = new Headers();
    const range = request.headers.get("Range");
    if (range) headers.set("Range", range);
    const media = await fetch("https://api.telegram.org/file/bot" + config.botToken + "/" + info.result.file_path, {
      headers, signal: AbortSignal.timeout(30000)
    });
    if (!media.ok && media.status !== 206) return studioJson({ ok: false, error: "Telegram media stream is unavailable." }, 502);

    const responseHeaders = new Headers({
      "Content-Type": row.mime_type || media.headers.get("Content-Type") || "video/mp4",
      "Content-Disposition": "inline",
      "Cache-Control": "private, no-store, max-age=0",
      "X-Content-Type-Options": "nosniff",
      "Accept-Ranges": "bytes"
    });
    for (const name of ["Content-Length", "Content-Range"]) {
      const value = media.headers.get(name);
      if (value) responseHeaders.set(name, value);
    }
    return new Response(media.body, { status: media.status, headers: responseHeaders });
  } catch {
    return studioJson({ ok: false, error: "Telegram private media stream request failed." }, 502);
  }
};
