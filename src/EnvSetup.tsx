import { useState } from "react";
import { Eye, EyeOff, KeyRound, Save, ShieldCheck, WandSparkles, Radio } from "lucide-react";

type ConfigState = { configured?: boolean; updatedAt?: string | null; error?: string };
type BotId = "primary" | "demo" | "admin";
export default function EnvSetup({ botId = "primary" }: { botId?: BotId }) {
  const isDemo = botId === "demo";
  const endpoint = "/api/telegram/config?bot=" + botId;
  const [token, setToken] = useState("");
  const [secret, setSecret] = useState("");
  const [senders, setSenders] = useState("");
  const [target, setTarget] = useState("");
  const [adminKey, setAdminKey] = useState("");
  const [showToken, setShowToken] = useState(false);
  const [showAdmin, setShowAdmin] = useState(false);
  const [saving, setSaving] = useState(false);
  const [settingUp, setSettingUp] = useState(false);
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
    if (((isDemo || botId === "admin") && (!token.trim() || !secret.trim())) || !adminKey.trim()) {
      setError(isDemo ? "Hãy điền Bot Token demo, Webhook Secret demo và khóa quản trị Preview." : "Hãy nhập khóa quản trị Preview. Bot chính có thể dùng token và webhook secret đã có trong Preview Secrets.");
      return;
    }
    if (secret.trim() && secret.trim().length < 32) { setError("Webhook Secret phải có ít nhất 32 ký tự."); return; }
    if (senders.trim() && !senders.split(",").every(v => /^\s*\d+\s*$/.test(v))) {
      setError("ID người gửi phải là số Telegram, phân tách bằng dấu phẩy; có thể để trống trước lần /id đầu tiên."); return;
    }
    setSaving(true);
    try {
      const response = await fetch(endpoint, {
        method: "POST",
        headers: { "content-type": "application/json", "authorization": "Bearer " + adminKey.trim(), "accept": "application/json" },
        body: JSON.stringify({ config: { botToken: token.trim(), webhookSecret: secret.trim(), allowedUserIds: senders.trim(), targetChatId: target.trim() } })
      });
      const result = await response.json() as { ok?: boolean; error?: string };
      if (!response.ok || !result.ok) throw new Error(result.error || "Lưu cấu hình thất bại.");
      setState({ configured: true, updatedAt: new Date().toISOString() });
      setNotice("Cấu hình " + (isDemo ? "DEMO" : "PRIMARY") + " đã được mã hóa và lưu vào D1 Preview riêng. Đang tự động đăng ký webhook...");
      setToken(""); setSecret(""); setAdminKey(""); setShowToken(false); setShowAdmin(false);
      await setupWebhook();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Không thể lưu cấu hình Preview.");
    } finally { setSaving(false); }
  }
  async function checkStored() {
    setError(""); setNotice("");
    try {
      const response = await fetch(endpoint, { headers: { accept: "application/json" }, cache: "no-store" });
      const result = await response.json() as ConfigState;
      if (!response.ok) throw new Error(result.error || "Không thể đọc trạng thái kho Preview.");
      setState(result);
      setNotice(result.configured ? "Đã tìm thấy cấu hình mã hóa trong kho Preview." : "Chưa có cấu hình bot này trong D1.");
    } catch (e) { setError(e instanceof Error ? e.message : "Không thể kiểm tra cấu hình."); }
  }
  async function setupWebhook() {
    setError(""); setNotice(""); setSettingUp(true);
    try {
      const response = await fetch("/api/telegram/webhook/setup?bot=" + botId, { method: "POST", headers: { accept: "application/json" } });
      const result = await response.json() as { ok?: boolean; error?: string; webhookUrl?: string };
      if (!response.ok || !result.ok) throw new Error(result.error || "Không thể thiết lập webhook.");
      setNotice("Webhook configured. Open your bot in Telegram and send /start, then /id.\n" + result.webhookUrl);
    } catch (e) { setError(e instanceof Error ? e.message : "Không thể thiết lập webhook."); }
    finally { setSettingUp(false); }
  }
  return <div className="env-setup-layout">
    <section className="panel env-setup-panel">
      <div className="panel-head"><div><span className="panel-kicker">PREVIEW · ENCRYPTED D1 VAULT · {isDemo ? "DEMO BOT" : botId === "admin" ? "ADMIN BOT" : "PRIMARY BOT"}</span><h2>{isDemo ? "Cấu hình bot thử nghiệm" : botId === "admin" ? "Cấu hình bot quản trị" : "Cấu hình bot chính"}</h2></div><span className="status-pill" data-state={state.configured ? "ok" : "idle"}>{state.configured ? "ĐÃ LƯU" : "CHƯA LƯU"}</span></div>
      <div className="env-security-note"><ShieldCheck size={18}/><span><b>Mã hóa AES-GCM phía máy chủ.</b> Secret được mã hóa trước khi lưu Cloudflare D1 và không được trả lại trình duyệt. Hai bot dùng hai ID cấu hình độc lập.</span></div>
      {botId === "admin" && <div className="notice"><span><b>ADMIN BOT:</b> Chỉ tài khoản có Telegram ID nằm trong danh sách Allowed User IDs mới dùng được lệnh quản trị. Tạo bot tại <a href="https://t.me/BotFather" target="_blank" rel="noreferrer">@BotFather</a>, sau đó dán token ở đây.</span></div>}{isDemo && <div className="notice"><span><b>DEMO SAFETY:</b> Bot này chỉ ghi metadata vào D1 Preview ở trạng thái quarantine. Không đăng, không sao chép video sang kênh đích.</span></div>}
      <div className="env-fields">
        <label className="env-field"><span>TELEGRAM BOT TOKEN <i>BÍ MẬT</i></span><div className="env-input-wrap"><input type={showToken ? "text" : "password"} autoComplete="off" spellCheck={false} placeholder={isDemo ? "Dán token bot demo từ @BotFather" : botId === "admin" ? "Dán token bot quản trị từ @BotFather" : "Để trống để dùng TELEGRAM_BOT_TOKEN Preview hiện có"} value={token} onChange={e=>setToken(e.target.value)}/><button type="button" className="icon-btn" aria-label="Hiện hoặc ẩn token" onClick={()=>setShowToken(v=>!v)}>{showToken?<EyeOff size={16}/>:<Eye size={16}/>}</button></div></label>
        <label className="env-field"><span>TELEGRAM WEBHOOK SECRET <i>BÍ MẬT</i></span><div className="env-input-wrap"><input type="password" autoComplete="off" spellCheck={false} placeholder={isDemo ? "Tạo chuỗi bí mật mạnh cho bot demo" : botId === "admin" ? "Tạo chuỗi bí mật riêng cho bot quản trị" : "Để trống để dùng TELEGRAM_WEBHOOK_SECRET Preview hiện có"} value={secret} onChange={e=>setSecret(e.target.value)}/><button type="button" className="btn btn-secondary env-generate" onClick={generateSecret}><WandSparkles size={14}/> Tạo chuỗi</button></div><small>Tối thiểu 32 ký tự, dùng riêng cho bot này.</small></label>
        {botId !== "primary" && <label className="env-field"><span>TELEGRAM ALLOWED USER IDS <i>PREVIEW</i></span><input autoComplete="off" inputMode="numeric" placeholder="Ví dụ: 123456789" value={senders} onChange={e=>setSenders(e.target.value)}/><small>ID Telegram dạng số được phép gửi video. Có thể để trống lần đầu, gửi /id rồi quay lại thêm ID.</small></label>}
        {botId === "admin" && <label className="env-field"><span>TELEGRAM TARGET CHAT ID <i>PREVIEW</i></span><input autoComplete="off" spellCheck={false} placeholder="@kenh_cua_toi hoặc -1001234567890" value={target} onChange={e=>setTarget(e.target.value)}/><small>Kênh đích; có thể bổ sung sau. Chưa cấu hình kênh thì bot chỉ nhận lệnh và lưu video, không publish.</small></label>}
        <label className="env-field"><span>TELEGRAM CONFIG ADMIN KEY <i>PREVIEW SECRET</i></span><div className="env-input-wrap"><input type={showAdmin ? "text" : "password"} autoComplete="off" spellCheck={false} placeholder="Khóa quản trị Preview" value={adminKey} onChange={e=>setAdminKey(e.target.value)}/><button type="button" className="icon-btn" aria-label="Hiện hoặc ẩn khóa quản trị" onClick={()=>setShowAdmin(v=>!v)}>{showAdmin?<EyeOff size={16}/>:<Eye size={16}/>}</button></div><small>Chỉ dùng cho lần lưu này; không lưu trong trình duyệt.</small></label>
      </div>
      {error && <div className="env-error" role="alert">{error}</div>}
      {notice && <div className="notice" role="status">{notice}</div>}
      <div className="env-actions"><button className="btn btn-primary" onClick={saveConfig} disabled={saving}><Save size={15}/>{saving ? "Đang mã hóa và lưu..." : "Lưu cấu hình Preview"}</button><button className="btn btn-secondary" onClick={checkStored}>Kiểm tra D1</button><button className="btn btn-secondary" onClick={setupWebhook} disabled={settingUp || !state.configured}><Radio size={15}/>{settingUp ? "Đang bật..." : "Thiết lập webhook"}</button><button className="btn btn-secondary" onClick={()=>{setToken("");setSecret("");setSenders("");setTarget("");setAdminKey("");setError("");setNotice("");}}>Xóa biểu mẫu</button></div>
      <div className="env-manual-steps"><b>Hạ tầng Preview riêng</b><ol><li>Cloudflare Pages: <b>telegram-video-hub-mirror-preview</b>.</li><li>D1 binding: <b>TELEGRAM_CONFIG_DB</b>.</li><li>Khóa mã hóa và khóa quản trị chỉ nằm trong Preview Secrets.</li><li>Bot ID cấu hình: <b>{botId}</b>; webhook được định tuyến riêng bằng query <b>?bot={botId}</b>.</li><li>{isDemo ? "Bot demo chỉ xác nhận /start, /id và lưu metadata video; không publish." : botId === "admin" ? "Bot quản trị cung cấp /help, /status, /stats, /videos và /sources; không trả secret hoặc token." : "Bot chính giữ luồng publish hiện tại sau khi cấu hình kênh đích."}</li></ol></div>
      <p className="env-footnote">Chỉ ghi vào D1 của Preview. Không thay đổi Production, DNS hoặc merge nhánh.</p>
    </section>
    <aside className="panel env-aside"><div className="integration-icon"><KeyRound size={23}/></div><span className="panel-kicker">TRẠNG THÁI KHO · {botId.toUpperCase()}</span><h2>{state.configured ? "Đã lưu cấu hình Preview" : "Chưa cấu hình"}</h2><div className="env-check"><span>01</span><div><b>Mã hóa AES-GCM</b><small>Khóa 256-bit phía máy chủ</small></div></div><div className="env-check"><span>02</span><div><b>Xác thực quản trị</b><small>Bearer key khi ghi dữ liệu</small></div></div><div className="env-check"><span>03</span><div><b>Cloudflare D1</b><small>Bản ghi riêng theo bot ID</small></div></div><div className="env-check"><span>04</span><div><b>Webhook tách biệt</b><small>Endpoint định tuyến {botId}</small></div></div><div className="env-aside-warning">Không dùng biến VITE_ cho token hoặc secret Telegram.</div></aside>
  </div>;
}
