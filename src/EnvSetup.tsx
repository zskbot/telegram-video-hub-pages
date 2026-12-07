import { useState } from "react";
import { Eye, EyeOff, KeyRound, Save, ShieldCheck, WandSparkles } from "lucide-react";

type ConfigState = { configured?: boolean; updatedAt?: string | null; error?: string };
export default function EnvSetup() {
  const [token, setToken] = useState("");
  const [secret, setSecret] = useState("");
  const [senders, setSenders] = useState("");
  const [target, setTarget] = useState("");
  const [adminKey, setAdminKey] = useState("");
  const [showToken, setShowToken] = useState(false);
  const [showAdmin, setShowAdmin] = useState(false);
  const [saving, setSaving] = useState(false);
  const [state, setState] = useState<ConfigState>({});
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  function generateSecret() {
    const bytes = new Uint8Array(32);
    crypto.getRandomValues(bytes);
    setSecret(Array.from(bytes, b => b.toString(16).padStart(2, "0")).join(""));
  }
  async function saveConfig() {
    setError(""); setNotice("");
    if (!token.trim() || !secret.trim() || !senders.trim() || !target.trim() || !adminKey.trim()) {
      setError("Hãy điền đủ bốn giá trị Telegram và khóa quản trị Preview.");
      return;
    }
    if (secret.trim().length < 32) { setError("Webhook Secret phải có ít nhất 32 ký tự."); return; }
    if (!senders.split(",").every(v => /^\s*\d+\s*$/.test(v))) {
      setError("ID người gửi được phép phải là ID Telegram dạng số, phân tách bằng dấu phẩy."); return;
    }
    setSaving(true);
    try {
      const response = await fetch("/api/telegram/config", {
        method: "POST",
        headers: { "content-type": "application/json", "authorization": "Bearer " + adminKey.trim(), "accept": "application/json" },
        body: JSON.stringify({ config: { botToken: token.trim(), webhookSecret: secret.trim(), allowedUserIds: senders.trim(), targetChatId: target.trim() } })
      });
      const result = await response.json() as { ok?: boolean; error?: string };
      if (!response.ok || !result.ok) throw new Error(result.error || "Lưu bảo mật thất bại.");
      setState({ configured: true, updatedAt: new Date().toISOString() });
      setNotice("Cấu hình đã được mã hóa và lưu vào kho Preview. API không trả lại các giá trị Secret.");
      setToken(""); setSecret(""); setAdminKey(""); setShowToken(false); setShowAdmin(false);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Không thể lưu cấu hình Preview.");
    } finally { setSaving(false); }
  }
  async function checkStored() {
    setError(""); setNotice("");
    try {
      const response = await fetch("/api/telegram/config", { headers: { accept: "application/json" }, cache: "no-store" });
      const result = await response.json() as ConfigState;
      if (!response.ok) throw new Error(result.error || "Không thể đọc trạng thái kho Preview.");
      setState(result);
      setNotice(result.configured ? "Encrypted Cấu hình Telegram is present in the Preview vault." : "No saved Cấu hình Telegram found yet.");
    } catch (e) { setError(e instanceof Error ? e.message : "Không thể kiểm tra cấu hình."); }
  }
  return <div className="env-setup-layout">
    <section className="panel env-setup-panel">
      <div className="panel-head"><div><span className="panel-kicker">MÔI TRƯỜNG PREVIEW · KHO MÃ HÓA</span><h2>Cấu hình Telegram</h2></div><span className="status-pill" data-state={state.configured ? "ok" : "idle"}>{state.configured ? "ĐÃ LƯU" : "NOT ĐÃ LƯU"}</span></div>
      <div className="env-security-note"><ShieldCheck size={18}/><span><b>Mã hóa AES-GCM phía máy chủ.</b> Dữ liệu được gửi qua HTTPS đến API Preview đã xác thực, mã hóa trước khi lưu vào Cloudflare D1 và không được trả lại trình duyệt sau khi lưu.</span></div>
      <div className="env-fields">
        <label className="env-field"><span>TELEGRAM_BOT_TOKEN <i>BÍ MẬT</i></span><div className="env-input-wrap"><input type={showToken ? "text" : "password"} autoComplete="off" spellCheck={false} placeholder="Dán token từ @BotFather" value={token} onChange={e=>setToken(e.target.value)}/><button type="button" className="icon-btn" aria-label="Toggle token visibility" onClick={()=>setShowToken(v=>!v)}>{showToken?<EyeOff size={16}/>:<Eye size={16}/>}</button></div><small>Thông tin xác thực Bot API. Dữ liệu được mã hóa trước khi lưu.</small></label>
        <label className="env-field"><span>TELEGRAM_WEBHOOK_BÍ MẬT <i>BÍ MẬT</i></span><div className="env-input-wrap"><input type="password" autoComplete="off" spellCheck={false} placeholder="Tạo chuỗi bí mật mạnh" value={secret} onChange={e=>setSecret(e.target.value)}/><button type="button" className="btn btn-secondary env-generate" onClick={generateSecret}><WandSparkles size={14}/> Tạo chuỗi</button></div><small>Tối thiểu 32 ký tự. Dùng để xác thực yêu cầu Webhook từ Telegram.</small></label>
        <label className="env-field"><span>TELEGRAM_ALLOWED_USER_IDS <i>CẤU HÌNH PREVIEW</i></span><input autoComplete="off" inputMode="numeric" placeholder="Ví dụ: 123456789,987654321" value={senders} onChange={e=>setSenders(e.target.value)}/><small>ID người dùng Telegram dạng số được phép đăng, phân tách bằng dấu phẩy.</small></label>
        <label className="env-field"><span>TELEGRAM_TARGET_CHAT_ID <i>CẤU HÌNH PREVIEW</i></span><input autoComplete="off" spellCheck={false} placeholder="Ví dụ: @kenh_cua_toi hoặc -1001234567890" value={target} onChange={e=>setTarget(e.target.value)}/><small>Kênh đích. Bot phải là quản trị viên có quyền đăng tin.</small></label>
        <label className="env-field"><span>TELEGRAM_CONFIG_ADMIN_KEY <i>PREVIEW ADMIN BÍ MẬT</i></span><div className="env-input-wrap"><input type={showAdmin ? "text" : "password"} autoComplete="off" spellCheck={false} placeholder="Dán khóa quản trị Preview" value={adminKey} onChange={e=>setAdminKey(e.target.value)}/><button type="button" className="icon-btn" aria-label="Toggle admin key visibility" onClick={()=>setShowAdmin(v=>!v)}>{showAdmin?<EyeOff size={16}/>:<Eye size={16}/>}</button></div><small>Chỉ dùng cho yêu cầu lưu này. Không lưu trong bộ nhớ trình duyệt và không được API trả lại.</small></label>
      </div>
      {error && <div className="env-error" role="alert">{error}</div>}
      {notice && <div className="notice" role="status">{notice}</div>}
      <div className="env-actions"><button className="btn btn-primary" onClick={saveConfig} disabled={saving}><Save size={15}/>{saving ? "Đang mã hóa và lưu..." : "Lưu cấu hình Preview đã mã hóa"}</button><button className="btn btn-secondary" onClick={checkStored}>Kiểm tra trạng thái kho</button><button className="btn btn-secondary" onClick={()=>{setToken("");setSecret("");setSenders("");setTarget("");setAdminKey("");setError("");setNotice("");}}>Xóa biểu mẫu</button></div>
      <div className="env-manual-steps"><b>Hạ tầng Preview đã được tạo sẵn</b><ol><li>Dự án Cloudflare Pages: <b>telegram-video-hub-mirror-preview</b>.</li><li>Binding D1 của Preview: <b>TELEGRAM_CONFIG_DB</b>.</li><li>Các Secret của Preview: <b>TELEGRAM_CONFIG_ENCRYPTION_KEY</b> and <b>TELEGRAM_CONFIG_ADMIN_KEY</b>.</li><li>Nhập các giá trị Telegram và khóa quản trị ở trên rồi lưu. Ứng dụng chỉ lưu bản mã AES-GCM và IV trong D1.</li><li>Quay lại Tự động đăng, làm mới trạng thái rồi bật Webhook.</li></ol></div>
      <p className="env-footnote">Trang này chỉ ghi vào cơ sở dữ liệu D1 riêng của Preview. Trang không thể đọc lại Secret. Giữ khóa quản trị trong Cloudflare Preview Secrets; không dán vào chat hoặc commit lên Git.</p>
    </section>
    <aside className="panel env-aside"><div className="integration-icon"><KeyRound size={23}/></div><span className="panel-kicker">TRẠNG THÁI KHO</span><h2>{state.configured ? "Đã lưu cấu hình Preview" : "Chưa cấu hình"}</h2><div className="env-check"><span>01</span><div><b>Mã hóa AES-GCM</b><small>Khóa 256-bit được giữ phía máy chủ</small></div></div><div className="env-check"><span>02</span><div><b>Xác thực quản trị</b><small>Kiểm tra Bearer Key khi ghi dữ liệu</small></div></div><div className="env-check"><span>03</span><div><b>Cloudflare D1</b><small>Bản ghi cấu hình chỉ dành cho Preview</small></div></div><div className="env-check"><span>04</span><div><b>API bảo vệ Secret</b><small>Không bao giờ trả về dữ liệu đã giải mã</small></div></div><div className="env-aside-warning">Không dùng biến VITE_ cho thông tin xác thực Telegram vì chúng sẽ bị lộ trong gói mã phía trình duyệt.</div></aside>
  </div>;
}
