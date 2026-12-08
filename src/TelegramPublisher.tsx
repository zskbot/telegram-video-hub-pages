import { useCallback, useEffect, useState } from "react";
import { ArrowUpRight, Bot, CheckCircle2, Link2, LockKeyhole, Radio, RefreshCw, ShieldCheck, UserRoundCheck } from "lucide-react";
import type { TelegramStatus } from "./lib/telegram";

type Props = { telegram: TelegramStatus | null; onCheck: () => void | Promise<void>; checking: boolean };
type LoginState = { authenticated: boolean; user?: { id: string; username?: string | null; name?: string | null } };
type AuthState = { authenticated?: boolean; authorized?: boolean; error?: string };

export default function TelegramPublisher({ telegram, onCheck, checking }: Props) {
  const [login, setLogin] = useState<LoginState>({ authenticated: false });
  const [authorized, setAuthorized] = useState(false);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [channelId, setChannelId] = useState("");

  const refresh = useCallback(async () => {
    setLoading(true);
    try {
      const meResponse = await fetch("/api/auth/telegram/me", { cache: "no-store", credentials: "same-origin" });
      const me = await meResponse.json() as LoginState;
      setLogin(me);
      if (me.authenticated) {
        const authResponse = await fetch("/api/telegram/authorize", { cache: "no-store", credentials: "same-origin" });
        const auth = await authResponse.json() as AuthState;
        setAuthorized(Boolean(authResponse.ok && auth.authorized));
      } else {
        setAuthorized(false);
      }
    } catch {
      setMessage("Không thể kiểm tra phiên đăng nhập Telegram.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void refresh(); }, [refresh]);

  async function authorize() {
    setBusy(true); setMessage("");
    try {
      const response = await fetch("/api/telegram/authorize", { method: "POST", credentials: "same-origin", headers: { accept: "application/json" } });
      const result = await response.json() as AuthState;
      if (!response.ok || !result.authorized) throw new Error(result.error || "Telegram authorization failed.");
      setAuthorized(true);
      setMessage("Đã xác thực tài khoản Telegram và cấp quyền gửi video.");
      await onCheck();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Không thể cấp quyền Telegram.");
    } finally { setBusy(false); }
  }

  async function revoke() {
    setBusy(true); setMessage("");
    try {
      const response = await fetch("/api/telegram/authorize", { method: "DELETE", credentials: "same-origin", headers: { accept: "application/json" } });
      const result = await response.json() as AuthState;
      if (!response.ok) throw new Error(result.error || "Could not revoke authorization.");
      setAuthorized(false);
      setMessage("Đã thu hồi quyền gửi video của tài khoản này.");
      await onCheck();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Không thể thu hồi quyền.");
    } finally { setBusy(false); }
  }

  async function connectChannel() {
    setBusy(true); setMessage("");
    try {
      const response = await fetch("/api/telegram/channel", { method: "POST", credentials: "same-origin", headers: { "content-type": "application/json", accept: "application/json" }, body: JSON.stringify({ chatId: channelId.trim() }) });
      const result = await response.json() as { ok?: boolean; error?: string; channel?: { title?: string; username?: string } };
      if (!response.ok || !result.ok) throw new Error(result.error || "Channel verification failed.");
      setMessage("Đã xác minh channel " + (result.channel?.username ? "@" + result.channel.username : result.channel?.title || "") + " và quyền đăng bài của bot.");
      setChannelId("");
      await onCheck();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Không thể kết nối channel.");
    } finally { setBusy(false); }
  }

  async function enableWebhook() {
    setBusy(true); setMessage("");
    try {
      const response = await fetch("/api/telegram/webhook/setup", { method: "POST", credentials: "same-origin", headers: { accept: "application/json" } });
      const result = await response.json() as { ok?: boolean; error?: string };
      if (!response.ok || !result.ok) throw new Error(result.error || "Webhook setup failed.");
      setMessage("Webhook đã được đăng ký và xác minh trên Telegram.");
      await onCheck();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Không thể bật webhook.");
    } finally { setBusy(false); }
  }

  const ready = Boolean(telegram?.configured && telegram?.publisher?.webhookSecretConfigured && telegram?.webhook?.url && telegram?.publisher?.targetConfigured && telegram?.channel?.canPostMessages);
  return <div className="settings-layout">
    <section className="panel source-card">
      <div className="panel-head"><div><span className="panel-kicker">TELEGRAM AUTHORIZATION</span><h2>Send video → publish to channel</h2></div><span className="status-pill" data-state={authorized && telegram?.publisher?.targetConfigured ? "ok" : "idle"}>{authorized && telegram?.publisher?.targetConfigured ? "READY" : "SETUP REQUIRED"}</span></div>
      <div className="source-hero"><div className="integration-icon"><Bot size={28}/></div><div><h3>Private bot inbox</h3><p>Đăng nhập Telegram để xác thực danh tính và tự cấp quyền gửi video. Bot sẽ sao chép video sang channel đã kết nối, không lưu nội dung media trên ứng dụng.</p></div></div>

      <div className="panel-head"><div><span className="panel-kicker">01 · IDENTITY</span><h3>Đăng nhập Telegram</h3></div><span className="status-pill" data-state={login.authenticated ? "ok" : "idle"}>{loading ? "CHECKING" : login.authenticated ? "CONNECTED" : "NOT CONNECTED"}</span></div>
      {loading ? <p className="muted-copy">Đang kiểm tra phiên Telegram...</p> : login.authenticated ? <>
        <div className="source-facts">
          <div><span>Tài khoản</span><b>{login.user?.username ? "@" + login.user.username : login.user?.name || "Telegram user"}</b></div>
          <div><span>Telegram User ID</span><b>{login.user?.id}</b></div>
          <div><span>Quyền gửi video</span><b>{authorized ? "AUTHORIZED" : "NOT AUTHORIZED"}</b></div>
        </div>
        <div className="heading-actions">
          {!authorized ? <button className="btn btn-primary" onClick={authorize} disabled={busy || !ready}><UserRoundCheck size={15}/>{busy ? "Đang xác thực..." : "Ủy quyền tài khoản này"}</button> : <button className="btn btn-secondary" onClick={revoke} disabled={busy}><LockKeyhole size={15}/>Thu hồi quyền</button>}
          <button className="btn btn-secondary" onClick={refresh} disabled={busy}><RefreshCw size={14}/>Làm mới</button>
        </div>
      </> : <a className="btn btn-primary" href="/api/auth/telegram/start"><Bot size={16}/>Đăng nhập bằng Telegram <ArrowUpRight size={15}/></a>}

      <div className="source-facts">
        <div><span>Bot token</span><b>{telegram?.configured ? "CONNECTED" : "MISSING"}</b></div>
        <div><span>Webhook</span><b>{telegram?.webhook?.url ? "ACTIVE" : "NOT ACTIVE"}</b></div>
        <div><span>Webhook signature</span><b>{telegram?.publisher?.webhookSecretConfigured ? "CONFIGURED" : "MISSING"}</b></div>
        <div><span>Destination channel</span><b>{telegram?.publisher?.targetConfigured ? "CONNECTED" : "NOT CONNECTED"}</b></div>
        <div><span>Authorized senders</span><b>{telegram?.publisher?.allowedSenders ?? 0}</b></div>
      </div>
      {message && <div className="notice" role="status">{message}</div>}
      <div className="heading-actions">
        <button className="btn btn-secondary" onClick={enableWebhook} disabled={busy || !telegram?.configured || !telegram?.publisher?.webhookSecretConfigured}><Radio size={15}/>{busy ? "Đang xử lý..." : "Kích hoạt webhook"}</button>
        <button className="btn btn-secondary" onClick={onCheck} disabled={checking}><RefreshCw size={14}/>{checking ? "Đang kiểm tra..." : "Refresh status"}</button>
      </div>
      <div className="config-block"><label>02 · KẾT NỐI CHANNEL ĐÍCH</label>
        <p className="muted-copy">Thêm bot vào channel với quyền Administrator → Post Messages. Đăng nhập bằng chính tài khoản là chủ kênh hoặc quản trị viên, sau đó nhập username channel công khai.</p>
        <div className="env-field"><label htmlFor="telegram-channel-id">CHANNEL USERNAME / PRIVATE CHAT ID</label><input id="telegram-channel-id" autoComplete="off" spellCheck={false} placeholder="@tenkenh hoặc -100…" value={channelId} onChange={e => setChannelId(e.target.value)}/></div>
        <button className="btn btn-secondary" onClick={connectChannel} disabled={busy || !login.authenticated || !telegram?.configured || !channelId.trim()}><Link2 size={15}/>{busy ? "Đang xác minh..." : "Xác minh & kết nối channel"}</button>
        <div className="safety-note"><ShieldCheck size={16}/><span>Ứng dụng tự kiểm tra quyền quản trị của tài khoản đăng nhập và quyền đăng bài của bot qua Telegram Bot API. Không cần nhập Telegram User ID.</span></div>
      </div>
      <div className="config-block"><label>03 · KIỂM TRA PUBLISH</label>
        <div className="source-facts">
          <div><span>Bot credential</span><b>{telegram?.configured ? "OK" : "MISSING"}</b></div>
          <div><span>Sender authorization</span><b>{authorized ? "OK" : "PENDING"}</b></div>
          <div><span>Channel permission</span><b>{telegram?.channel?.canPostMessages ? "VERIFIED" : "PENDING"}</b></div>
        </div>
      </div>
    </section>
    <section className="panel info-card"><span className="panel-kicker">SECURE SETUP</span><h2>Quy trình kết nối</h2><ol>
      <li>Nhấn Đăng nhập bằng Telegram và xác nhận trên Telegram.</li>
      <li>Thêm bot vào channel với quyền Administrator → Post Messages, rồi kết nối channel bằng @username hoặc ID riêng tư.</li>
      <li>Kích hoạt webhook; sau khi channel và quyền đăng bài được xác minh, nhấn Ủy quyền tài khoản này.</li>
      <li>Gửi video vào bot riêng tư để publish.</li>
    </ol><p className="muted-copy">Bạn có thể thu hồi quyền gửi video bất kỳ lúc nào. Việc đăng nhập không tự động cấp quyền quản trị channel.</p></section>
  </div>;
}
