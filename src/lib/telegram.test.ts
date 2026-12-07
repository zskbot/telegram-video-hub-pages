import { describe, expect, it } from "vitest";
import { isAllowedPlaybackUrl, normalizeVideoId, pageItems, parseTelegramMessage, uniqueVideos } from "./telegram";
describe("Telegram adapter primitives", () => {
  it("normalizes source IDs without colliding across sources", () => {
    expect(normalizeVideoId("News", "42")).toBe("news:42");
    expect(normalizeVideoId("News", "42")).not.toBe(normalizeVideoId("Archive", "42"));
  });
  it("parses only video media and quarantines it by default", () => {
    const parsed = parseTelegramMessage({ message_id: 7, date: 100, video: { duration: 22 }, caption: "Clip" }, "channel");
    expect(parsed?.id).toBe("channel:7");
    expect(parsed?.status).toBe("quarantined");
    expect(parseTelegramMessage({ message_id: 8, text: "hello" }, "channel")).toBeNull();
    expect(parseTelegramMessage({ message_id: 9, document: { mime_type: "application/pdf" } }, "channel")).toBeNull();
  });
  it("deduplicates IDs while preserving first occurrence", () => {
    const a = { id: "a" } as any, b = { id: "b" } as any;
    expect(uniqueVideos([a, b, a])).toEqual([a, b]);
  });
  it("paginates safely at boundaries", () => {
    expect(pageItems([1,2,3,4,5], 2, 2).items).toEqual([3,4]);
    expect(pageItems([1,2], 0, 0).items).toEqual([1]);
  });
  it("allows only HTTPS HLS and MP4 URLs", () => {
    expect(isAllowedPlaybackUrl("https://media.example.org/live/index.m3u8")).toBe(true);
    expect(isAllowedPlaybackUrl("https://media.example.org/movie.mp4")).toBe(true);
    expect(isAllowedPlaybackUrl("http://media.example.org/movie.mp4")).toBe(false);
    expect(isAllowedPlaybackUrl("https://media.example.org/file.exe")).toBe(false);
  });
});