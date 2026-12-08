import { studioUser, studioJson, type StudioEnv } from "../../../_lib/studio-auth";
import { readTelegramConfig, type ConfigEnv } from "../../../_lib/telegram-config";

type Env = StudioEnv & ConfigEnv;
type VideoRow = {
  id: string; source: string; file_id: string | null; mime_type: string | null;
  rights_status: string; metadata_json: string | null;
};

function jsonError(error: string, status: number) {
  return studioJson({ ok: false, error }, status);
}

export const onRequestGet = async ({ request, env, params }: {
  request: Request; env: Env; params: { id: string };
}) => {
  const userId = await studioUser(request, env);
  if (!userId) return jsonError("Sign in with the authorized Telegram account to play private media.", 401);
  if (!env.TELEGRAM_CONFIG_DB) return jsonError("Preview D1 is unavailable.", 503);

  const id = String(params.id || "");
  if (!id || id.length > 180) return jsonError("Invalid video id.", 400);

  let video: VideoRow | null;
  try {
    video = await env.TELEGRAM_CONFIG_DB.prepare(
      "SELECT id, source, file_id, mime_type, rights_status, metadata_json FROM video_records WHERE id = ? LIMIT 1"
    ).bind(id).first<VideoRow>();
  } catch {
    return jsonError("Video metadata could not be read.", 503);
  }
  if (!video || !video.file_id) return jsonError("Private media was not found.", 404);

  // Only the Telegram account explicitly authorized for this bot can access its media.
  let metadata: { botId?: string } = {};
  try { metadata = JSON.parse(video.metadata_json || "{}") as { botId?: string }; } catch { /* use primary bot */ }
  const botId = metadata.botId || "primary";
  let config;
  try { config = await readTelegramConfig(env, botId); } catch { return jsonError("Private bot configuration is unavailable.", 503); }
  const authorizedIds = new Set((config?.allowedUserIds || "").split(",").map(value => value.trim()).filter(Boolean));
  if (!authorizedIds.has(userId)) return jsonError("This Telegram account is not authorized for this private media library.", 403);

  // Rights review is deliberately required before enabling playback in the private library.
  if (video.rights_status !== "verified") return jsonError("This video is quarantined. Verify that you have permission to store and play it before playback.", 423);
  if (!config?.botToken) return jsonError("Telegram bot credentials are unavailable.", 503);

  try {
    const fileResponse = await fetch("https://api.telegram.org/bot" + config.botToken + "/getFile?file_id=" + encodeURIComponent(video.file_id), {
      signal: AbortSignal.timeout(12000)
    });
    const filePayload = await fileResponse.json() as { ok?: boolean; description?: string; result?: { file_path?: string } };
    if (!fileResponse.ok || !filePayload.ok || !filePayload.result?.file_path) {
      return jsonError(filePayload.description || "Telegram could not resolve this media file.", 502);
    }

    const upstreamUrl = "https://api.telegram.org/file/bot" + config.botToken + "/" + filePayload.result.file_path;
    const headers = new Headers();
    const range = request.headers.get("Range");
    if (range) headers.set("Range", range);
    const mediaResponse = await fetch(upstreamUrl, { headers, signal: AbortSignal.timeout(30000) });
    if (!mediaResponse.ok && mediaResponse.status !== 206) return jsonError("Telegram media could not be streamed.", 502);

    const responseHeaders = new Headers();
    responseHeaders.set("Content-Type", video.mime_type || mediaResponse.headers.get("Content-Type") || "video/mp4");
    responseHeaders.set("Cache-Control", "private, no-store, max-age=0");
    responseHeaders.set("X-Content-Type-Options", "nosniff");
    responseHeaders.set("Accept-Ranges", "bytes");
    for (const name of ["Content-Length", "Content-Range"]) {
      const value = mediaResponse.headers.get(name);
      if (value) responseHeaders.set(name, value);
    }
    return new Response(mediaResponse.body, { status: mediaResponse.status, headers: responseHeaders });
  } catch {
    return jsonError("Private media streaming failed. Retry from the Video Library.", 502);
  }
};
