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
      setError("Complete all four Telegram values and the Preview admin key.");
      return;
    }
    if (secret.trim().length < 32) { setError("Webhook secret must contain at least 32 characters."); return; }
    if (!senders.split(",").every(v => /^\\s*\\d+\\s*$/.test(v))) {
      setError("Allowed sender IDs must be numeric Telegram user IDs separated by commas."); return;
    }
    setSaving(true);
    try {
      const response = await fetch("/api/telegram/config", {
        method: "POST",
        headers: { "content-type": "application/json", "authorization": "Bearer " + adminKey.trim(), "accept": "application/json" },
        body: JSON.stringify({ config: { botToken: token.trim(), webhookSecret: secret.trim(), allowedUserIds: senders.trim(), targetChatId: target.trim() } })
      });
      const result = await response.json() as { ok?: boolean; error?: string };
      if (!response.ok || !result.ok) throw new Error(result.error || "Secure save failed.");
      setState({ configured: true, updatedAt: new Date().toISOString() });
      setNotice("Configuration encrypted and saved to the Preview vault. Secret values were not returned by the API.");
      setToken(""); setSecret(""); setAdminKey(""); setShowToken(false); setShowAdmin(false);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Unable to save Preview configuration.");
    } finally { setSaving(false); }
  }
  async function checkStored() {
    setError(""); setNotice("");
    try {
      const response = await fetch("/api/telegram/config", { headers: { accept: "application/json" }, cache: "no-store" });
      const result = await response.json() as ConfigState;
      if (!response.ok) throw new Error(result.error || "Unable to read Preview vault status.");
      setState(result);
      setNotice(result.configured ? "Encrypted Telegram configuration is present in the Preview vault." : "No saved Telegram configuration found yet.");
    } catch (e) { setError(e instanceof Error ? e.message : "Unable to check configuration."); }
  }
  return <div className="env-setup-layout">
    <section className="panel env-setup-panel">
      <div className="panel-head"><div><span className="panel-kicker">PREVIEW ENVIRONMENT · ENCRYPTED VAULT</span><h2>Telegram configuration</h2></div><span className="status-pill" data-state={state.configured ? "ok" : "idle"}>{state.configured ? "SAVED" : "NOT SAVED"}</span></div>
      <div className="env-security-note"><ShieldCheck size={18}/><span><b>Server-side AES-GCM encryption.</b> Values are sent over HTTPS to an authenticated Preview API, encrypted before storage in Cloudflare D1, and never returned to the browser after saving.</span></div>
      <div className="env-fields">
        <label className="env-field"><span>TELEGRAM_BOT_TOKEN <i>SECRET</i></span><div className="env-input-wrap"><input type={showToken ? "text" : "password"} autoComplete="off" spellCheck={false} placeholder="Paste token from @BotFather" value={token} onChange={e=>setToken(e.target.value)}/><button type="button" className="icon-btn" aria-label="Toggle token visibility" onClick={()=>setShowToken(v=>!v)}>{showToken?<EyeOff size={16}/>:<Eye size={16}/>}</button></div><small>Bot API credential. It is encrypted before being stored.</small></label>
        <label className="env-field"><span>TELEGRAM_WEBHOOK_SECRET <i>SECRET</i></span><div className="env-input-wrap"><input type="password" autoComplete="off" spellCheck={false} placeholder="Generate a strong secret" value={secret} onChange={e=>setSecret(e.target.value)}/><button type="button" className="btn btn-secondary env-generate" onClick={generateSecret}><WandSparkles size={14}/> Generate</button></div><small>At least 32 characters. Used to authenticate Telegram webhook requests.</small></label>
        <label className="env-field"><span>TELEGRAM_ALLOWED_USER_IDS <i>PREVIEW CONFIG</i></span><input autoComplete="off" inputMode="numeric" placeholder="Example: 123456789,987654321" value={senders} onChange={e=>setSenders(e.target.value)}/><small>Numeric Telegram user IDs allowed to publish, separated by commas.</small></label>
        <label className="env-field"><span>TELEGRAM_TARGET_CHAT_ID <i>PREVIEW CONFIG</i></span><input autoComplete="off" spellCheck={false} placeholder="Example: @my_channel or -1001234567890" value={target} onChange={e=>setTarget(e.target.value)}/><small>Destination channel. The bot must be an administrator with permission to post.</small></label>
        <label className="env-field"><span>TELEGRAM_CONFIG_ADMIN_KEY <i>PREVIEW ADMIN SECRET</i></span><div className="env-input-wrap"><input type={showAdmin ? "text" : "password"} autoComplete="off" spellCheck={false} placeholder="Paste Preview admin key" value={adminKey} onChange={e=>setAdminKey(e.target.value)}/><button type="button" className="icon-btn" aria-label="Toggle admin key visibility" onClick={()=>setShowAdmin(v=>!v)}>{showAdmin?<EyeOff size={16}/>:<Eye size={16}/>}</button></div><small>Used only for this save request. Never stored in browser storage or returned by the API.</small></label>
      </div>
      {error && <div className="env-error" role="alert">{error}</div>}
      {notice && <div className="notice" role="status">{notice}</div>}
      <div className="env-actions"><button className="btn btn-primary" onClick={saveConfig} disabled={saving}><Save size={15}/>{saving ? "Encrypting & saving..." : "Save encrypted Preview config"}</button><button className="btn btn-secondary" onClick={checkStored}>Check vault status</button><button className="btn btn-secondary" onClick={()=>{setToken("");setSecret("");setSenders("");setTarget("");setAdminKey("");setError("");setNotice("");}}>Clear form</button></div>
      <div className="env-manual-steps"><b>Preview infrastructure already provisioned</b><ol><li>Cloudflare Pages project: <b>telegram-video-hub-mirror-preview</b>.</li><li>Preview D1 binding: <b>TELEGRAM_CONFIG_DB</b>.</li><li>Preview Secrets: <b>TELEGRAM_CONFIG_ENCRYPTION_KEY</b> and <b>TELEGRAM_CONFIG_ADMIN_KEY</b>.</li><li>Enter the Telegram values and admin key above, then save. The app stores only AES-GCM ciphertext and IV in D1.</li><li>Return to Auto publisher, refresh status, then enable the webhook.</li></ol></div>
      <p className="env-footnote">This page writes only to the dedicated Preview D1 database. It cannot read back secrets. Keep the admin key in Cloudflare Preview Secrets and never paste it into chat or commit it to Git.</p>
    </section>
    <aside className="panel env-aside"><div className="integration-icon"><KeyRound size={23}/></div><span className="panel-kicker">VAULT STATUS</span><h2>{state.configured ? "Preview config saved" : "Not configured yet"}</h2><div className="env-check"><span>01</span><div><b>AES-GCM encryption</b><small>256-bit key held server-side</small></div></div><div className="env-check"><span>02</span><div><b>Admin authentication</b><small>Bearer key checked on write</small></div></div><div className="env-check"><span>03</span><div><b>Cloudflare D1</b><small>Preview-only configuration row</small></div></div><div className="env-check"><span>04</span><div><b>Secret-safe API</b><small>Never returns decrypted values</small></div></div><div className="env-aside-warning">Do not use VITE_ variables for Telegram credentials. They would be exposed in the client bundle.</div></aside>
  </div>;
}
