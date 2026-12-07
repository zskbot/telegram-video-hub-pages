import { useMemo, useState } from "react";
import { Clipboard, Copy, Eye, EyeOff, KeyRound, ShieldCheck, WandSparkles } from "lucide-react";

const keys = ["TELEGRAM_BOT_TOKEN", "TELEGRAM_WEBHOOK_SECRET", "TELEGRAM_ALLOWED_USER_IDS", "TELEGRAM_TARGET_CHAT_ID"] as const;

export default function EnvSetup() {
  const [token, setToken] = useState("");
  const [secret, setSecret] = useState("");
  const [senders, setSenders] = useState("");
  const [target, setTarget] = useState("");
  const [showToken, setShowToken] = useState(false);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState("");
  const [acknowledged, setAcknowledged] = useState(false);
  const envText = useMemo(() => [
    `TELEGRAM_BOT_TOKEN=${token.trim()}`,
    `TELEGRAM_WEBHOOK_SECRET=${secret.trim()}`,
    `TELEGRAM_ALLOWED_USER_IDS=${senders.trim()}`,
    `TELEGRAM_TARGET_CHAT_ID=${target.trim()}`
  ].join("\\n"), [token, secret, senders, target]);

  function generateSecret() {
    const bytes = new Uint8Array(32);
    crypto.getRandomValues(bytes);
    setSecret(Array.from(bytes, b => b.toString(16).padStart(2, "0")).join(""));
  }

  async function copyConfig() {
    setError("");
    if (!token.trim() || !secret.trim() || !senders.trim() || !target.trim()) {
      setError("Complete all four values before copying the Preview configuration.");
      return;
    }
    if (secret.trim().length < 32) {
      setError("TELEGRAM_WEBHOOK_SECRET must contain at least 32 characters.");
      return;
    }
    if (!senders.split(",").every(v => /^\\s*\\d+\\s*$/.test(v))) {
      setError("Allowed sender IDs must be numeric Telegram user IDs separated by commas.");
      return;
    }
    try {
      await navigator.clipboard.writeText(envText);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2500);
    } catch {
      setError("Clipboard access is unavailable. Select and copy the generated block manually.");
    }
  }

  return <div className="env-setup-layout">
    <section className="panel env-setup-panel">
      <div className="panel-head"><div><span className="panel-kicker">PREVIEW ENVIRONMENT</span><h2>Telegram configuration</h2></div><span className="status-pill" data-state="idle">MANUAL SETUP</span></div>
      <div className="env-security-note"><ShieldCheck size={18}/><span><b>Secret-safe setup helper.</b> Values stay in this page's memory and are not sent to this app, stored in browser storage, or committed to Git.</span></div>
      <div className="env-fields">
        <label className="env-field"><span>TELEGRAM_BOT_TOKEN <i>SECRET</i></span><div className="env-input-wrap"><input type={showToken ? "text" : "password"} autoComplete="off" spellCheck={false} placeholder="Paste token from @BotFather" value={token} onChange={e=>setToken(e.target.value)}/><button type="button" className="icon-btn" aria-label="Toggle token visibility" onClick={()=>setShowToken(v=>!v)}>{showToken?<EyeOff size={16}/>:<Eye size={16}/>}</button></div><small>Bot API credential. Never share it in chat or commit it.</small></label>
        <label className="env-field"><span>TELEGRAM_WEBHOOK_SECRET <i>SECRET</i></span><div className="env-input-wrap"><input type="password" autoComplete="off" spellCheck={false} placeholder="Generate a strong secret" value={secret} onChange={e=>setSecret(e.target.value)}/><button type="button" className="btn btn-secondary env-generate" onClick={generateSecret}><WandSparkles size={14}/> Generate</button></div><small>At least 32 characters. Telegram uses this to authenticate webhook requests.</small></label>
        <label className="env-field"><span>TELEGRAM_ALLOWED_USER_IDS <i>PREVIEW VARIABLE</i></span><input autoComplete="off" inputMode="numeric" placeholder="Example: 123456789,987654321" value={senders} onChange={e=>setSenders(e.target.value)}/><small>Numeric Telegram user IDs allowed to send videos to the bot. Get yours by messaging the bot with /id.</small></label>
        <label className="env-field"><span>TELEGRAM_TARGET_CHAT_ID <i>PREVIEW VARIABLE</i></span><input autoComplete="off" spellCheck={false} placeholder="Example: @my_channel or -1001234567890" value={target} onChange={e=>setTarget(e.target.value)}/><small>Destination channel. The bot must be an administrator with permission to post.</small></label>
      </div>
      {error && <div className="env-error" role="alert">{error}</div>}
      <div className="env-actions"><button className="btn btn-primary" onClick={copyConfig}><Copy size={15}/>{copied ? "Copied configuration" : "Copy Preview env configuration"}</button><button className="btn btn-secondary" onClick={()=>{setToken("");setSecret("");setSenders("");setTarget("");setError("");setAcknowledged(false);}}>Clear form</button></div>
      <div className="env-output-head"><div><span className="panel-kicker">GENERATED CONFIGURATION</span><h3>Copy into Cloudflare Preview variables</h3></div><Clipboard size={17}/></div>
      <textarea className="env-output" readOnly value={envText.replace(/=.*/g, match => match.length > 1 ? "=" + "•".repeat(Math.min(match.length - 1, 28)) : match)} aria-label="Masked generated environment configuration"/>
      <div className="env-manual-steps"><b>Apply these values manually</b><ol><li>Open Cloudflare Dashboard → Workers & Pages → <b>telegram-video-hub-mirror-preview</b>.</li><li>Go to Settings → Variables and Secrets → select <b>Preview</b>.</li><li>Add all four keys above. Mark BOT_TOKEN and WEBHOOK_SECRET as encrypted Secrets.</li><li>Save and create a new Preview deployment so Pages Functions receive the updated values.</li><li>Return to Auto publisher and run Test connection, then Enable bot webhook.</li></ol></div>
      <label className="env-ack"><input type="checkbox" checked={acknowledged} onChange={e=>setAcknowledged(e.target.checked)}/> I understand that copying this block does not save values to Cloudflare; I must add them to the Preview environment and redeploy.</label>
      <p className="env-footnote">This page cannot write Cloudflare's deployment environment directly. That requires an authenticated Cloudflare control-plane credential, which must never be exposed to a browser page. This helper intentionally avoids that unsafe design.</p>
    </section>
    <aside className="panel env-aside"><div className="integration-icon"><KeyRound size={23}/></div><span className="panel-kicker">CONFIGURATION CHECKLIST</span><h2>Before enabling the bot</h2><div className="env-check"><span>01</span><div><b>Bot token</b><small>Valid token from BotFather</small></div></div><div className="env-check"><span>02</span><div><b>Webhook secret</b><small>32+ random characters</small></div></div><div className="env-check"><span>03</span><div><b>Sender allowlist</b><small>Your numeric Telegram user ID</small></div></div><div className="env-check"><span>04</span><div><b>Destination channel</b><small>Bot has posting permission</small></div></div><div className="env-aside-warning">Do not use a bot token in a VITE_ variable. Client-side variables are public in the built JavaScript.</div></aside>
  </div>;
}
