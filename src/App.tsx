import { useEffect, useMemo, useState } from "react";
import { t, setActiveLanguage, type Language } from "./i18n";
import { Activity, Archive, ArrowDownToLine, ArrowUpRight, Bot, Check, ChevronDown, CircleHelp, Clapperboard, Cloud, Command, Film, FolderOpen, Gauge, Grid2X2, HardDrive, Layers3, ListVideo, Menu, MoreHorizontal, Play, Plus, Radio, Search, Settings, ShieldCheck, SlidersHorizontal, Sparkles, Video, X } from "lucide-react";
import { getTelegramStatus, getVideoRecords, type TelegramStatus, type VideoRecord } from "./lib/telegram";
import EnvSetup from "./EnvSetup";
import VideoPlayer from "./VideoPlayer";
import VideoStudio from "./VideoStudio";
import TelegramPublisher from "./TelegramPublisher";

const seed: VideoRecord[] = [
  { id: "demo:101", title: "Product launch — feature walkthrough", source: "Studio Updates", category: "Product", duration: "08:42", status: "demo", addedAt: "2026-12-06" },
  { id: "demo:102", title: "Design systems: tokens & theming", source: "Design Notes", category: "Education", duration: "14:08", status: "demo", addedAt: "2026-12-05" },
  { id: "demo:103", title: "Cloud deployment briefing", source: "Engineering", category: "Engineering", duration: "06:21", status: "demo", addedAt: "2026-12-04" },
  { id: "demo:104", title: "Mobile interface review", source: "Design Notes", category: "Design", duration: "11:36", status: "demo", addedAt: "2026-12-03" },
];
const nav = [{ label: "Workspace", items: [{ name: "Overview", icon: Grid2X2 }, { name: "Video library", icon: Film }, { name: "Video player", icon: Play }, { name: "Video Studio", icon: Clapperboard }, { name: "Playlists", icon: ListVideo }, { name: "Categories", icon: Layers3 }] }, { label: "Manage", items: [{ name: "Telegram sources", icon: Radio }, { name: "Auto publisher", icon: Bot }, { name: "Diagnostics", icon: Gauge }, { name: "Settings", icon: Settings }] }];
const fmt = (n: number) => String(n).padStart(2, "0");

export default function App() {
  const telegramLoginSucceeded = new URLSearchParams(window.location.search).get("telegram_login") === "success";
  const [active, setActive] = useState(() => new URLSearchParams(window.location.search).get("section") === "publisher" ? "Auto publisher" : "Overview");
  const [language, setLanguage] = useState<Language>(() => (localStorage.getItem("tvh-language") as Language) || "vi");
  useEffect(() => { localStorage.setItem("tvh-language", language); setActiveLanguage(language); }, [language]);
  setActiveLanguage(language);
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState("All videos");
  const [mobileNav, setMobileNav] = useState(false);
  const [telegram, setTelegram] = useState<TelegramStatus | null>(null);
  const [records, setRecords] = useState<VideoRecord[]>(seed);
  const [checking, setChecking] = useState(false);
  const [notice, setNotice] = useState(telegramLoginSucceeded ? "Đăng nhập Telegram thành công. Phiên đã được lưu; đang khôi phục trạng thái tài khoản..." : "");
  const videos = useMemo(() => records.filter(v => (filter === "All videos" || v.category === filter) && (v.title + v.source).toLowerCase().includes(query.toLowerCase())), [records, filter, query]);
  async function checkTelegram() {
    setChecking(true); setNotice("");
    try { const result = await getTelegramStatus(); setTelegram(result); setNotice(result.error || (result.configured ? "Telegram bot connected successfully." : "Add the bot token as a server-side secret to connect.")); }
    catch (e) { setNotice(e instanceof Error ? e.message : "Unable to reach the API."); }
    finally { setChecking(false); }
  }
  useEffect(() => { if (telegramLoginSucceeded) { const url = new URL(window.location.href); url.searchParams.delete("telegram_login"); url.searchParams.delete("section"); window.history.replaceState({}, "", url.pathname + url.search + url.hash); } }, []);
  useEffect(() => { void checkTelegram(); getVideoRecords().then(rows => { if (rows.length) setRecords(rows); }).catch(e => setNotice(e instanceof Error ? e.message : "Unable to load Preview D1 records.")); }, []);
  const title = t(active === "Overview" ? "Overview" : active);
  return <div className="app-shell">
    <aside className={"sidebar " + (mobileNav ? "open" : "")}>
      <div className="brand"><div className="brand-mark"><Command size={19}/></div><div><b>TELEGRAM HUB</b><span>VIDEO CONTROL PLANE</span></div><button className="icon-btn mobile-close" onClick={() => setMobileNav(false)}><X size={18}/></button></div>
      <div className="workspace-switch"><div className="workspace-avatar">TH</div><div><b>{t("My workspace")}</b><span>{t("Free workspace")}</span></div><ChevronDown size={15}/></div>
      {nav.map(group => <div className="nav-group" key={group.label}><div className="nav-label">{t(group.label)}</div>{group.items.map(item => <button key={item.name} className={"nav-item " + (active === item.name ? "selected" : "")} onClick={() => {setActive(item.name);setMobileNav(false);}}><item.icon size={17}/><span>{t(item.name)}</span>{item.name === "Video library" && <small>04</small>}</button>)}</div>)}
      <div className="sidebar-bottom"><div className="usage-head"><span>{t("STORAGE USAGE")}</span><span>—</span></div><div className="usage-track"><i/></div><p>Storage metrics appear when a media backend is configured.</p><button className="profile"><div className="profile-avatar">A</div><span><b>{t("Administrator")}</b><small>{t("Local preview")}</small></span><MoreHorizontal size={17}/></button></div>
    </aside>
    {mobileNav && <button className="scrim" aria-label="Close navigation" onClick={() => setMobileNav(false)}/>}
    <main className="main">
      <header className="topbar"><button className="icon-btn menu-btn" onClick={() => setMobileNav(true)}><Menu size={19}/></button><div className="breadcrumbs">{t("Workspace")} <span>/</span> <b>{title}</b></div><div className="top-actions"><div className="global-search"><Search size={15}/><input aria-label="Search videos" placeholder="Search anything..." value={query} onChange={e => setQuery(e.target.value)}/><kbd>⌘ K</kbd></div><button className="icon-btn" title="Help"><CircleHelp size={18}/></button><div className="top-avatar">A</div></div></header>
      <div className="content">
        <div className="page-heading"><div><div className="eyebrow"><span className="live-dot"/> {t("CONTROL ROOM")} <span>/</span> DEC 07, 2026</div><h1>{title}<span className="heading-period">.</span></h1><p>{t("Monitor your authorized Telegram video workspace.")}</p></div><div className="heading-actions"><button className="btn btn-secondary" onClick={checkTelegram} disabled={checking}><Activity size={15}/>{checking ? t("Checking...") : t("Test connection")}</button><button className="btn btn-primary" onClick={() => {setActive("Telegram sources");setNotice("Connect an authorized Telegram bot using a server-side token.");}}><Plus size={16}/> {t("Add source")}</button></div></div>
        {notice && <div className="notice"><span>{notice}</span><button className="icon-btn" onClick={() => setNotice("")}><X size={15}/></button></div>}
        {active === "Overview" ? <Overview videos={videos} telegram={telegram} onCheck={checkTelegram} checking={checking} onNavigate={setActive}/> : active === "Video library" ? <Library videos={videos} filter={filter} setFilter={setFilter}/> : active === "Video player" ? <VideoPlayer/> : active === "Video Studio" ? <VideoStudio/> : active === "Telegram sources" ? <Sources telegram={telegram} onCheck={checkTelegram} checking={checking}/> : active === "Auto publisher" ? <TelegramPublisher telegram={telegram} onCheck={checkTelegram} checking={checking}/> : active === "Diagnostics" ? <Diagnostics telegram={telegram} onCheck={checkTelegram} checking={checking}/> : active === "Settings" ? <SettingsPage language={language} onLanguageChange={setLanguage}/> : <Placeholder name={active}/> }
        <footer><span>TELEGRAM VIDEO HUB <b>0.1.0</b></span><span>AUTHORIZED MEDIA ONLY <span className="footer-sep">·</span> PREVIEW BUILD</span></footer>
      </div>
    </main>
  </div>;
}
function Overview({videos, telegram, onCheck, checking, onNavigate}: {videos: VideoRecord[]; telegram: TelegramStatus|null; onCheck:()=>void; checking:boolean; onNavigate:(s:string)=>void}) {
  return <>
    <div className="stats-grid"><Stat icon={Video} label="TOTAL VIDEOS" value="04" note="Sample metadata" trend="neutral"/><Stat icon={FolderOpen} label="CONNECTED SOURCES" value={telegram?.configured && !telegram.error ? "01" : "00"} note="Telegram Bot API" trend="neutral"/><Stat icon={ListVideo} label="PLAYLISTS" value="02" note="Local workspace" trend="neutral"/><Stat icon={HardDrive} label="STORAGE USED" value="—" note="Not configured" trend="neutral"/></div>
    <div className="dashboard-grid"><section className="panel recent-panel"><div className="panel-head"><div><span className="panel-kicker">{t("LIBRARY")}</span><h2>{t("Recently added")}</h2></div><button className="text-action" onClick={()=>onNavigate("Video library")}>{t("View library")} <ArrowUpRight size={14}/></button></div><div className="video-list">{videos.slice(0,4).map((v,i)=><div className="video-row" key={v.id}><div className={"thumb thumb-"+i}><Play size={17}/><span>{v.duration}</span></div><div className="video-meta"><b>{v.title}</b><span>{v.source} <i>·</i> {v.category}</span></div><span className="status-pill demo-pill">DEMO</span><button className="icon-btn"><MoreHorizontal size={17}/></button></div>)}</div></section>
      <section className="panel connection-panel"><div className="panel-head"><div><span className="panel-kicker">{t("INTEGRATIONS")}</span><h2>{t("Source health")}</h2></div><span className="status-pill" data-state={telegram?.configured && !telegram.error ? "ok" : "idle"}>{telegram?.error ? "CHECK FAILED" : telegram?.configured ? "BOT VERIFIED" : "NOT CONFIGURED"}</span></div><div className="integration-icon"><Bot size={25}/></div><h3>Telegram Bot API</h3><p>Connect a bot that has access to your authorized channel or group.</p><div className="connection-detail"><span>Credentials</span><b>{telegram?.configured ? "Configured" : "Missing"}</b></div><div className="connection-detail"><span>Webhook</span><b>{telegram?.error ? "Check bot token" : telegram?.webhook?.url ? "Active" : telegram?.configured ? "Not detected" : "Not checked"}</b></div><button className="btn btn-secondary full-btn" onClick={onCheck} disabled={checking}>{checking ? "Checking..." : "Check connection"} <ArrowUpRight size={14}/></button></section></div>
    <div className="bottom-grid"><section className="panel activity-panel"><div className="panel-head"><div><span className="panel-kicker">{t("WORKSPACE")}</span><h2>{t("Activity overview")}</h2></div><span className="muted-label">LAST 7 DAYS</span></div><div className="chart-placeholder"><div className="chart-lines"><i/><i/><i/><i/></div><div className="chart-bars">{[28,42,35,58,45,72,52,86,64,48,76,59,91,68].map((v,i)=><i key={i} style={{height:v+"%"}}/>)}</div></div><div className="chart-legend"><span><i/> Library activity</span><span>Sample visualization · no telemetry collected</span></div></section><section className="panel quick-panel"><div className="panel-head"><div><span className="panel-kicker">{t("SHORTCUTS")}</span><h2>{t("Quick actions")}</h2></div></div><button className="quick-action" onClick={()=>onNavigate("Telegram sources")}><span><Radio size={16}/></span><div><b>{t("Connect Telegram")}</b><small>{t("Configure a bot token")}</small></div><ArrowUpRight size={15}/></button><button className="quick-action" onClick={()=>onNavigate("Video library")}><span><Clapperboard size={16}/></span><div><b>{t("Browse library")}</b><small>{t("Search and filter videos")}</small></div><ArrowUpRight size={15}/></button><button className="quick-action" onClick={()=>onNavigate("Diagnostics")}><span><Gauge size={16}/></span><div><b>{t("Playback diagnostics")}</b><small>{t("Review player readiness")}</small></div><ArrowUpRight size={15}/></button></section></div>
    <div className="safety-note"><ShieldCheck size={17}/><span><b>{t("Rights-first mode enabled.")}</b> {t("Demo entries contain metadata only. Unverified sources are quarantined and no media is fetched or played.")}</span></div>
  </>;
}
function Stat({icon:Icon,label,value,note}:any){return <div className="stat-card"><div className="stat-top"><span>{label}</span><Icon size={17}/></div><div className="stat-value">{value}</div><div className="stat-note">{note}</div></div>}
function Library({videos,filter,setFilter}:any){return <section className="panel library-panel"><div className="panel-head"><div><span className="panel-kicker">MEDIA INDEX</span><h2>Video library</h2></div><button className="btn btn-secondary" onClick={()=>setFilter("All videos")}><SlidersHorizontal size={15}/> Reset filters</button></div><div className="filter-row"><div className="filter-tabs">{["All videos","Product","Education","Engineering","Design"].map(f=><button className={filter===f?"active":""} key={f} onClick={()=>setFilter(f)}>{f}</button>)}</div><span className="muted-label">{videos.length} RECORDS</span></div><div className="table-wrap"><table><thead><tr><th>VIDEO</th><th>SOURCE</th><th>CATEGORY</th><th>DURATION</th><th>RIGHTS STATUS</th></tr></thead><tbody>{videos.map((v:VideoRecord)=><tr key={v.id}><td><div className="table-title"><span className="table-thumb"><Film size={15}/></span><b>{v.title}</b></div></td><td>{v.source}</td><td>{v.category}</td><td>{v.duration}</td><td><span className="status-pill demo-pill">DEMO ONLY</span></td></tr>)}</tbody></table></div>{videos.length===0&&<div className="empty-state">No matching videos. Try another search or category.</div>}<div className="table-foot">Showing {videos.length} sample metadata records <span>Playback disabled until source rights and media URLs are verified.</span></div></section>}
function Sources({telegram,onCheck,checking}:any){
  const [sources,setSources]=useState<Array<{id:string;chat_id:string;title:string;username:string|null;status:string;last_message_at:string|null}>>([]);
  const [channelId,setChannelId]=useState("");
  const [busy,setBusy]=useState(false);
  const [loading,setLoading]=useState(true);
  const [message,setMessage]=useState("");
  const refreshSources=async()=>{
    setLoading(true);
    try{
      const response=await fetch("/api/telegram/sources",{cache:"no-store",credentials:"same-origin"});
      const result=await response.json();
      if(!response.ok) throw new Error(result.error||"Không tải được danh sách channel.");
      setSources(result.items||[]);
    }catch(error){setMessage(error instanceof Error?error.message:"Không tải được danh sách channel.");}
    finally{setLoading(false);}
  };
  useEffect(()=>{void refreshSources();},[]);
  async function addSource(){
    setBusy(true);setMessage("");
    try{
      const response=await fetch("/api/telegram/sources",{method:"POST",credentials:"same-origin",headers:{"content-type":"application/json",accept:"application/json"},body:JSON.stringify({chatId:channelId.trim()})});
      const result=await response.json();
      if(!response.ok||!result.ok) throw new Error(result.error||"Không thể thêm channel.");
      setChannelId("");
      setMessage("Đã thêm nguồn "+(result.source?.username?"@"+result.source.username:result.source?.title||result.source?.chat_id)+". Video mới sẽ được nhận qua webhook.");
      await refreshSources();
      await onCheck();
    }catch(error){setMessage(error instanceof Error?error.message:"Không thể thêm channel.");}
    finally{setBusy(false);}
  }
  async function pauseSource(chatId:string){
    setBusy(true);setMessage("");
    try{
      const response=await fetch("/api/telegram/sources",{method:"DELETE",credentials:"same-origin",headers:{"content-type":"application/json",accept:"application/json"},body:JSON.stringify({chatId})});
      const result=await response.json();
      if(!response.ok||!result.ok) throw new Error(result.error||"Không thể tạm dừng nguồn.");
      await refreshSources();
    }catch(error){setMessage(error instanceof Error?error.message:"Không thể tạm dừng nguồn.");}
    finally{setBusy(false);}
  }
  return <div className="settings-layout">
    <section className="panel source-card">
      <div className="panel-head"><div><span className="panel-kicker">TELEGRAM CHANNEL INGESTION</span><h2>Quản lý kênh nguồn</h2></div><span className="status-pill" data-state={telegram?.configured&&!telegram.error?"ok":"idle"}>{telegram?.configured&&!telegram.error?"BOT CONNECTED":"BOT NOT READY"}</span></div>
      <div className="source-hero"><div className="integration-icon"><Bot size={28}/></div><div><h3>Thu thập video gần thời gian thực</h3><p>Thêm bot vào từng channel với quyền Administrator. Webhook sẽ nhận bài đăng video mới và lưu metadata vào Preview D1.</p></div></div>
      <div className="config-block"><label>THÊM CHANNEL NGUỒN</label>
        <div className="env-field"><label htmlFor="telegram-source-channel">PUBLIC USERNAME / PRIVATE CHANNEL ID</label><input id="telegram-source-channel" autoComplete="off" spellCheck={false} placeholder="@tenkenh hoặc -100..." value={channelId} onChange={e=>setChannelId(e.target.value)}/></div>
        <div className="heading-actions"><button className="btn btn-primary" onClick={addSource} disabled={busy||!channelId.trim()||!telegram?.configured}> {busy?"Đang xác minh...":"Thêm và xác minh channel"} </button><button className="btn btn-secondary" onClick={()=>void refreshSources()} disabled={busy||loading}>Làm mới danh sách</button></div>
      </div>
      {message&&<div className="notice" role="status">{message}</div>}
      <div className="config-block"><label>CHANNELS ĐÃ ĐĂNG KÝ · {sources.length}</label>
        {loading?<p className="muted-copy">Đang tải danh sách nguồn...</p>:sources.length===0?<p className="muted-copy">Chưa có channel nguồn. Đăng nhập Telegram, thêm bot làm quản trị viên kênh rồi nhập @username hoặc ID.</p>:sources.map(source=><div className="check-row" key={source.id}><span><b>{source.username?"@"+source.username:source.title}</b><small> {source.chat_id} · {source.last_message_at?"Đã nhận bài đăng":"Chưa nhận video"} </small></span><span className="heading-actions"><b>{source.status==="active"?"ACTIVE":"PAUSED"}</b>{source.status==="active"&&<button className="btn btn-secondary" disabled={busy} onClick={()=>void pauseSource(source.chat_id)}>Tạm dừng</button>}</span></div>)}
      </div>
      <div className="source-facts"><div><span>Ingestion</span><b>CHANNEL POST WEBHOOK</b></div><div><span>Storage</span><b>PREVIEW D1</b></div><div><span>Rights</span><b>QUARANTINED</b></div></div>
      <button className="btn btn-secondary" onClick={onCheck} disabled={checking}>{checking?"Đang kiểm tra...":"Kiểm tra kết nối bot"}</button>
    </section>
    <section className="panel info-card"><span className="panel-kicker">ACCESS BOUNDARIES</span><h2>Điều kiện thu thập</h2><ul><li>Bot API chỉ nhận bài đăng mới sau khi bot được thêm vào channel và webhook đã bật.</li><li>Bot phải là quản trị viên trong từng channel nguồn; tài khoản đăng nhập phải là chủ kênh hoặc quản trị viên.</li><li>Không tự đọc được lịch sử video cũ hoặc mọi kênh công khai mà bot chưa tham gia.</li><li>Video được ghi metadata và file_id; nội dung chưa tự động tải về kho media.</li><li>Nguồn mới được cách ly quyền sử dụng cho đến khi kiểm tra bản quyền.</li></ul><p className="muted-copy">Muốn quét lịch sử kênh công khai và đồng bộ nguồn mà bot không thể tham gia, cần connector MTProto riêng được ủy quyền; không thể giả lập bằng Bot API.</p></section>
  </div>;
}
function Publisher({telegram,onCheck,checking}:any){
  const [settingUp,setSettingUp]=useState(false);
  const [message,setMessage]=useState("");
  async function setupWebhook(){
    setSettingUp(true);setMessage("");
    try{
      const response=await fetch("/api/telegram/webhook/setup",{method:"POST",headers:{accept:"application/json"}});
      const result=await response.json();
      if(!response.ok||!result.ok) throw new Error(result.error||"Webhook setup failed");
      setMessage("Webhook configured. Open your bot in Telegram and send /start, then /id.");
      await onCheck();
    }catch(error){setMessage(error instanceof Error?error.message:"Unable to configure webhook.");}
    finally{setSettingUp(false);}
  }
  return <div className="settings-layout">
    <section className="panel source-card">
      <div className="panel-head"><div><span className="panel-kicker">AUTOMATION</span><h2>Send video → publish to channel</h2></div><span className="status-pill" data-state={telegram?.configured&&telegram?.publisher?.targetConfigured&&telegram?.publisher?.webhookSecretConfigured?"ok":"idle"}>{telegram?.publisher?.targetConfigured?"TARGET SET":"SETUP REQUIRED"}</span></div>
      <div className="source-hero"><div className="integration-icon"><Bot size={28}/></div><div><h3>Private bot inbox</h3><p>Send a video to your bot. It copies the message to your configured Telegram channel without storing the media on this app.</p></div></div>
      <div className="source-facts">
        <div><span>Bot token</span><b>{telegram?.configured?"CONNECTED":"MISSING"}</b></div>
        <div><span>Webhook</span><b>{telegram?.webhook?.url?"ACTIVE":"NOT SET"}</b></div>
        <div><span>Destination channel</span><b>{telegram?.publisher?.targetConfigured?"CONFIGURED":"MISSING"}</b></div>
        <div><span>Authorized senders</span><b>{telegram?.publisher?.allowedSenders??0}</b></div>
        <div><span>Webhook signature</span><b>{telegram?.publisher?.webhookSecretConfigured?"CONFIGURED":"MISSING"}</b></div>
      </div>
      {message&&<div className="notice"><span>{message}</span></div>}
      <div className="heading-actions">
        <button className="btn btn-primary" onClick={setupWebhook} disabled={settingUp||!telegram?.configured||!telegram?.publisher?.webhookSecretConfigured}>{settingUp?"Configuring...":"Enable bot webhook"}</button>
        <button className="btn btn-secondary" onClick={onCheck} disabled={checking}>{checking?"Checking...":"Refresh status"}</button>
      </div>
      <div className="config-block"><label>PREVIEW ENVIRONMENT SECRETS</label>
        <div className="source-facts">
          <div><span>TELEGRAM_BOT_TOKEN</span><b>BotFather token</b></div>
          <div><span>TELEGRAM_WEBHOOK_SECRET</span><b>Random 32+ character value</b></div>
          <div><span>TELEGRAM_ALLOWED_USER_IDS</span><b>Your numeric Telegram ID</b></div>
          <div><span>TELEGRAM_TARGET_CHAT_ID</span><b>@publicchannel or -100… private channel ID</b></div>
        </div>
        <small>Set these in Cloudflare Pages → telegram-video-hub-mirror-preview → Settings → Variables and Secrets → Preview. Never paste secret values into chat or the dashboard.</small>
      </div>
    </section>
    <section className="panel info-card"><span className="panel-kicker">ONE-TIME SETUP</span><h2>How to activate</h2><ul>
      <li>Add the bot to the destination channel as an administrator with permission to post messages.</li>
      <li>Open a private chat with the bot and send /start, then /id. Add the returned numeric ID to TELEGRAM_ALLOWED_USER_IDS.</li>
      <li>Set all four Preview variables, then return here and press Enable bot webhook.</li>
      <li>Send a short test video to the bot. It will copy the video and caption to the destination channel.</li>
    </ul><p className="muted-copy">Only authorized sender IDs can publish. Private channels require the bot to be a member/admin and the channel ID in -100… format.</p></section>
  </div>;
}
function Diagnostics({telegram,onCheck,checking}:any){return <div className="diagnostic-grid"><section className="panel"><div className="panel-head"><div><span className="panel-kicker">RUNTIME</span><h2>System checks</h2></div><button className="btn btn-secondary" onClick={onCheck} disabled={checking}>{checking?"Running...":"Run checks"}</button></div>{[["Dashboard runtime","READY"],["Telegram credentials",telegram?.configured?"CONFIGURED":"MISSING"],["Playback adapter","HLS.js + HTML5"],["HLS / MP4 fixtures","LOCAL / HTTPS INPUT"],["Safari iOS validation","PENDING"]].map(([a,b])=><div className="check-row" key={a}><span>{a}</span><b>{b}</b></div>)}</section><section className="panel"><span className="panel-kicker">PLAYER</span><h2>Playback readiness</h2><div className="player-placeholder"><Play size={27}/><b>Playback is disabled</b><span>No verified licensed stream is configured.</span></div><p className="muted-copy">The adapter accepts HTTPS HLS (.m3u8) and MP4 URLs only after authorization checks. No remote media is loaded in this preview.</p></section></div>}
function SettingsPage({language,onLanguageChange}:{language:Language;onLanguageChange:(value:Language)=>void}) {
  const choices:[Language,string,string][] = [["vi","🇻🇳","Tiếng Việt"],["en","🇺🇸","English"],["zh-CN","🇨🇳","简体中文"],["ja","🇯🇵","日本語"],["ko","🇰🇷","한국어"],["th","🇹🇭","ไทย"],["fr","🇫🇷","Français"],["es","🇪🇸","Español"]];
  return <div className="settings-layout">
    <section className="panel source-card">
      <div className="panel-head"><div><span className="panel-kicker">{t("PREFERENCES")}</span><h2>{t("General settings")}</h2></div><span className="status-pill" data-state="ok">{t("SAVED LOCALLY")}</span></div>
      <div className="source-hero"><div className="integration-icon"><Settings size={26}/></div><div><h3>{t("Interface language")}</h3><p>{t("Choose the language used throughout the dashboard. Your choice is saved on this device.")}</p></div></div>
      <div className="language-list" role="group" aria-label={t("Interface language")}>
        {choices.map(([code,flag,name])=><button key={code} className={"language-option "+(language===code?"selected":"")} onClick={()=>onLanguageChange(code)} aria-pressed={language===code}><span className="language-flag">{flag}</span><span className="language-name">{name}</span><span className="language-code">{code}</span>{language===code&&<Check size={16}/>}</button>)}
      </div>
      <div className="safety-note"><Check size={16}/><span>{t("Language preference is stored locally in this browser. It does not change Telegram bot settings or server secrets.")}</span></div>
    </section>
    <TelegramLoginCard />
    <EnvSetup botId="primary" />
    <EnvSetup botId="demo" />
    <EnvSetup botId="admin" />
    <section className="panel info-card"><span className="panel-kicker">{t("LANGUAGE SUPPORT")}</span><h2>{t("Available languages")}</h2><p className="muted-copy">{t("Vietnamese is the default language. English, Chinese, Japanese, Korean, Thai, French and Spanish are also available.")}</p><div className="source-facts"><div><span>{t("Current language")}</span><b>{choices.find(([code])=>code===language)?.[2]}</b></div><div><span>{t("Preference")}</span><b>{t("Saved automatically")}</b></div></div></section>
  </div>;
}

function TelegramLoginCard(){
 const [user,setUser]=useState<any>(null); const [loading,setLoading]=useState(true); const [error,setError]=useState("");
 async function refresh(){setLoading(true);try{const r=await fetch("/api/auth/telegram/me",{cache:"no-store"});const d=await r.json();setUser(d.authenticated?d.user:null);}catch{setError("Không thể kiểm tra phiên Telegram.");}finally{setLoading(false);}}
 useEffect(()=>{void refresh();},[]);
 async function logout(){await fetch("/api/auth/telegram/logout",{method:"POST"});setUser(null);}
 return <section className="panel source-card"><div className="panel-head"><div><span className="panel-kicker">IDENTITY PROVIDER</span><h2>Telegram Login</h2></div><span className="status-pill" data-state={user?"ok":"idle"}>{user?"CONNECTED":"NOT CONNECTED"}</span></div><div className="source-hero"><div className="integration-icon"><Bot size={26}/></div><div><h3>Đăng nhập bằng Telegram</h3><p>Đăng nhập an toàn bằng Telegram. Số điện thoại chỉ được chia sẻ nếu bạn đồng ý trong màn hình xác nhận của Telegram.</p></div></div>{loading?<p>Đang kiểm tra phiên...</p>:user?<><div className="source-facts"><div><span>Telegram ID</span><b>{user.id}</b></div><div><span>Tài khoản</span><b>{user.username?"@"+user.username:user.name||"Telegram user"}</b></div><div><span>Số điện thoại</span><b>{user.phoneNumberVerified?user.phoneNumber:"Chưa chia sẻ"}</b></div></div><button className="btn btn-secondary" onClick={logout}>Ngắt kết nối</button></>:<><a className="btn btn-primary" href="/api/auth/telegram/start">Continue with Telegram <ArrowUpRight size={15}/></a><small>Yêu cầu quyền hồ sơ và số điện thoại; Telegram sẽ hỏi quyền đồng ý. Không nhập OTP vào ứng dụng này.</small></>}{error&&<p role="alert">{error}</p>}</section>;
}
function Placeholder({name}: {name:string}){return <section className="panel placeholder-panel"><div className="integration-icon"><Sparkles size={24}/></div><span className="panel-kicker">WORKSPACE MODULE</span><h2>{name}</h2><p>This module is scaffolded for the next implementation pass. Workspace data stays local until a secure backend is configured.</p></section>}
