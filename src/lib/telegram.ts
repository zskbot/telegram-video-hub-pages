export type TelegramStatus = { configured: boolean; bot?: { id: number; username?: string; first_name: string }; webhook?: { url: string; pending_update_count: number; last_error_message?: string }; publisher?: { webhookSecretConfigured: boolean; targetConfigured: boolean; allowedSenders: number }; channel?: { status?: string; canPostMessages?: boolean; error?: string }; error?: string };
export async function getTelegramStatus(): Promise<TelegramStatus> {
  const response = await fetch("/api/telegram/status", { headers: { accept: "application/json" } });
  const payload = await response.json().catch(() => ({}));
  if (!payload || typeof payload !== "object") throw new Error("Telegram status endpoint returned an invalid response.");
  if (!response.ok && !payload.error) payload.error = "Telegram status request failed (HTTP " + response.status + ").";
  return payload as TelegramStatus;
}
export type VideoRecord = { id: string; title: string; source: string; category: string; duration: string; status: "licensed" | "demo" | "quarantined"; addedAt: string; playbackUrl?: string };
export function normalizeVideoId(source: string, remoteId: string): string {
  return [source.trim().toLowerCase(), remoteId.trim()].join(":");
}
export function parseTelegramMessage(message: any, sourceId: string): VideoRecord | null {
  if (!message || typeof message !== "object") return null;
  const media = message.video || message.document;
  if (!media || (message.document && !String(media.mime_type || "").startsWith("video/"))) return null;
  const remoteId = String(message.message_id ?? "");
  if (!remoteId) return null;
  return {
    id: normalizeVideoId(sourceId, remoteId),
    title: String(message.caption || media.file_name || "Untitled Telegram video").slice(0, 180),
    source: sourceId, category: "Unsorted", duration: media.duration ? String(media.duration) + "s" : "—",
    status: "quarantined", addedAt: message.date ? new Date(message.date * 1000).toISOString() : new Date(0).toISOString()
  };
}
export function uniqueVideos(items: VideoRecord[]): VideoRecord[] {
  const seen = new Set<string>();
  return items.filter(item => { if (seen.has(item.id)) return false; seen.add(item.id); return true; });
}
export function pageItems<T>(items: T[], page: number, pageSize: number) {
  const safeSize = Math.max(1, Math.floor(pageSize));
  const safePage = Math.max(1, Math.floor(page));
  return { items: items.slice((safePage - 1) * safeSize, safePage * safeSize), page: safePage, pageSize: safeSize, total: items.length, totalPages: Math.ceil(items.length / safeSize) };
}
export function isAllowedPlaybackUrl(value: string): boolean {
  try { const url = new URL(value); return url.protocol === "https:" && (url.pathname.toLowerCase().endsWith(".m3u8") || url.pathname.toLowerCase().endsWith(".mp4")); }
  catch { return false; }
}
export async function getVideoRecords(): Promise<VideoRecord[]> {
  const response = await fetch("/api/videos?limit=100", { headers: { accept: "application/json" }, cache: "no-store" });
  const payload = await response.json().catch(() => ({})) as { ok?: boolean; items?: Array<Record<string, unknown>>; error?: string };
  if (!response.ok || !payload.ok || !Array.isArray(payload.items)) {
    throw new Error(payload.error || "Unable to load video records from Preview D1.");
  }
  return payload.items.map((row) => ({
    id: String(row.id || ""),
    title: String(row.title || "Telegram video"),
    source: String(row.source_name || row.source || "Telegram"),
    category: "Unsorted",
    duration: typeof row.duration_seconds === "number" ? String(row.duration_seconds) + "s" : "—",
    status: row.rights_status === "licensed" ? "licensed" : "quarantined",
    addedAt: String(row.created_at || ""),
  }));
}
