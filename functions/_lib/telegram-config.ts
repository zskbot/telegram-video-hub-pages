export interface TelegramConfig {
  botToken: string;
  webhookSecret: string;
  allowedUserIds: string;
  targetChatId: string;
}
export type TelegramBotId = "primary" | "demo" | "admin";
export function telegramBotId(value: string | null | undefined): TelegramBotId {
  return value === "demo" || value === "admin" ? value : "primary";
}
export interface D1PreparedStatement {
  bind(...values: unknown[]): D1PreparedStatement;
  first<T>(): Promise<T | null>;
  run(): Promise<unknown>;
  all<T>(): Promise<{ results: T[] }>;
}
export interface D1Database {
  prepare(sql: string): D1PreparedStatement;
  batch(statements: D1PreparedStatement[]): Promise<unknown>;
}
export interface ConfigEnv {
  TELEGRAM_CONFIG_DB?: D1Database;
  TELEGRAM_CONFIG_ENCRYPTION_KEY?: string;
  TELEGRAM_CONFIG_ADMIN_KEY?: string;
  TELEGRAM_BOT_TOKEN?: string;
  TELEGRAM_WEBHOOK_SECRET?: string;
  TELEGRAM_ALLOWED_USER_IDS?: string;
  TELEGRAM_TARGET_CHAT_ID?: string;
}
const encoder = new TextEncoder();
const decoder = new TextDecoder();
function decodeBase64(value: string): Uint8Array {
  const binary = atob(value);
  return Uint8Array.from(binary, char => char.charCodeAt(0));
}
function encodeBase64(value: Uint8Array): string {
  let binary = "";
  value.forEach(byte => { binary += String.fromCharCode(byte); });
  return btoa(binary);
}
async function cryptoKey(value: string): Promise<CryptoKey> {
  const raw = decodeBase64(value);
  if (raw.byteLength !== 32) throw new Error("Preview encryption key must be a 32-byte base64 value.");
  return crypto.subtle.importKey("raw", raw, "AES-GCM", false, ["encrypt", "decrypt"]);
}
export async function encryptConfig(config: TelegramConfig, key: string) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const encrypted = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, await cryptoKey(key), encoder.encode(JSON.stringify(config)));
  return { iv: encodeBase64(iv), ciphertext: encodeBase64(new Uint8Array(encrypted)) };
}
export async function decryptConfig(ciphertext: string, iv: string, key: string): Promise<TelegramConfig> {
  const clear = await crypto.subtle.decrypt({ name: "AES-GCM", iv: decodeBase64(iv) }, await cryptoKey(key), decodeBase64(ciphertext));
  return JSON.parse(decoder.decode(clear)) as TelegramConfig;
}
export async function readTelegramConfig(env: ConfigEnv, botId: TelegramBotId = "primary"): Promise<TelegramConfig | null> {
  if (env.TELEGRAM_CONFIG_DB && env.TELEGRAM_CONFIG_ENCRYPTION_KEY) {
    const row = await env.TELEGRAM_CONFIG_DB.prepare("SELECT ciphertext, iv FROM telegram_config WHERE id = ?")
      .bind(botId).first<{ ciphertext: string; iv: string }>();
    if (row) return decryptConfig(row.ciphertext, row.iv, env.TELEGRAM_CONFIG_ENCRYPTION_KEY);
  }
  if (botId === "primary" && env.TELEGRAM_BOT_TOKEN) return {
    botToken: env.TELEGRAM_BOT_TOKEN,
    webhookSecret: env.TELEGRAM_WEBHOOK_SECRET || "",
    allowedUserIds: env.TELEGRAM_ALLOWED_USER_IDS || "",
    targetChatId: env.TELEGRAM_TARGET_CHAT_ID || ""
  };
  return null;
}
export function safeConfigStatus(config: TelegramConfig | null) {
  return {
    configured: Boolean(config?.botToken),
    webhookSecretConfigured: Boolean(config?.webhookSecret),
    targetConfigured: Boolean(config?.targetChatId),
    allowedSenders: (config?.allowedUserIds || "").split(",").map(v => v.trim()).filter(v => /^\d+$/.test(v)).length
  };
}
export function validTelegramConfig(value: unknown, allowEmptyTarget = false): value is TelegramConfig {
  if (!value || typeof value !== "object") return false;
  const c = value as Record<string, unknown>;
  return typeof c.botToken === "string" && c.botToken.trim().length >= 20 &&
    typeof c.webhookSecret === "string" && c.webhookSecret.trim().length >= 32 &&
    typeof c.allowedUserIds === "string" && (!c.allowedUserIds.trim() || c.allowedUserIds.split(",").every(v => /^\s*\d+\s*$/.test(v))) &&
    typeof c.targetChatId === "string" && (allowEmptyTarget || c.targetChatId.trim().length > 0);
}
export function constantTimeEqual(a: string, b: string): boolean {
  const aa = encoder.encode(a), bb = encoder.encode(b);
  let diff = aa.length ^ bb.length;
  const length = Math.max(aa.length, bb.length);
  for (let i = 0; i < length; i++) diff |= (aa[i] || 0) ^ (bb[i] || 0);
  return diff === 0;
}
