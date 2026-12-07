import { useMemo, useState } from "react";
import { Activity, Archive, ArrowDownToLine, ArrowUpRight, Bot, Check, ChevronDown, CircleHelp, Clapperboard, Cloud, Command, Film, FolderOpen, Gauge, Grid2X2, HardDrive, Layers3, ListVideo, Menu, MoreHorizontal, Play, Plus, Radio, Search, Cài đặt, ShieldCheck, SlidersHorizontal, Sparkles, Video, X } from "lucide-react";
import { getTelegramStatus, type TelegramStatus, type VideoRecord } from "./lib/telegram";
import EnvSetup from "./EnvSetup";

const seed: VideoRecord[] = [
  { id: "demo:101", title: "Ra mắt sản phẩm — hướng dẫn tính năng", source: "Cập nhật Studio", category: "Sản phẩm", duration: "08:42", status: "demo", addedAt: "2026-12-06" },
  { id: "demo:102", title: "Hệ thống thiết kế: token và giao diện", source: "Ghi chú thiết kế", category: "Giáo dục", duration: "14:08", status: "demo", addedAt: "2026-12-05" },
  { id: "demo:103", title: "Tổng quan triển khai đám mây", source: "Kỹ thuật", category: "Kỹ thuật", duration: "06:21", status: "demo", addedAt: "2026-12-04" },
  { id: "demo:104", title: "Đánh giá giao diện di động", source: "Ghi chú thiết kế", category: "Thiết kế", duration: "11:36", status: "demo", addedAt: "2026-12-03" },
];
const nav = [{ label: "Không gian làm việc", items: [{ name: "Tổng quan", icon: Grid2X2 }, { name: "Thư viện video", icon: Film }, { name: "Danh sách phát", icon: ListVideo }, { name: "Danh mục", icon: Layers3 }] }, { label: "Quản lý", items: [{ name: "Nguồn Telegram", icon: Radio }, { name: "Tự động đăng", icon: Bot }, { name: "Chẩn đoán", icon: Gauge }, { name: "Cài đặt", icon: Cài đặt }] }];
const fmt = (n: number) => String(n).padStart(2, "0");

export default function App() {
  const [active, setĐang hoạt động] = useState("Tổng quan");
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState("Tất cả video");
  const [mobileNav, setMobileNav] = useState(false);
  const [telegram, setTelegram] = useState<TelegramStatus | null>(null);
  const [checking, setChecking] = useState(false);
  const [notice, setNotice] = useState("");
  const videos = useMemo(() => seed.filter(v => (filter === "Tất cả video" || v.category === filter) && (v.title + v.source).toLowerCase().includes(query.toLowerCase())), [filter, query]);
  async function checkTelegram() {
    setChecking(true); setNotice("");
    try { const result = await getTelegramStatus(); setTelegram(result); setNotice(result.configured ? (result.error || "Bot Telegram đã kết nối thành công.") : "Thêm Bot Token dưới dạng Secret phía máy chủ để kết nối."); }
    catch (e) { setNotice(e instanceof Error ? e.message : "Không thể kết nối đến API."); }
    finally { setChecking(false); }
  }
  const title = active === "Tổng quan" ? "Tổng quan" : active;
  return <div className="app-shell">
    <aside className={"sidebar " + (mobileNav ? "open" : "")}>
      <div className="brand"><div className="brand-mark"><Command size={19}/></div><div><b>TELEGRAM HUB</b><span>VIDEO CONTROL PLANE</span></div><button className="icon-btn mobile-close" onClick={() => setMobileNav(false)}><X size={18}/></button></div>
      <div className="workspace-switch"><div className="workspace-avatar">TH</div><div><b>Không gian của tôi</b><span>Gói miễn phí</span></div><ChevronDown size={15}/></div>
      {nav.map(group => <div className="nav-group" key={group.label}><div className="nav-label">{group.label}</div>{group.items.map(item => <button key={item.name} className={"nav-item " + (active === item.name ? "selected" : "")} onClick={() => {setĐang hoạt động(item.name);setMobileNav(false);}}><item.icon size={17}/><span>{item.name}</span>{item.name === "Thư viện video" && <small>04</small>}</button>)}</div>)}
      <div className="sidebar-bottom"><div className="usage-head"><span>DUNG LƯỢNG LƯU TRỮ</span><span>—</span></div><div className="usage-track"><i/></div><p>Số liệu lưu trữ sẽ hiển thị khi cấu hình bộ lưu trữ media.</p><button className="profile"><div className="profile-avatar">A</div><span><b>Quản trị viên</b><small>Bản xem trước cục bộ</small></span><MoreHorizontal size={17}/></button></div>
    </aside>
    {mobileNav && <button className="scrim" aria-label="Close navigation" onClick={() => setMobileNav(false)}/>}
    <main className="main">
      <header className="topbar"><button className="icon-btn menu-btn" onClick={() => setMobileNav(true)}><Menu size={19}/></button><div className="breadcrumbs">Không gian làm việc <span>/</span> <b>{title}</b></div><div className="top-actions"><div className="global-search"><Search size={15}/><input aria-label="Search videos" placeholder="Tìm kiếm..." value={query} onChange={e => setQuery(e.target.value)}/><kbd>⌘ K</kbd></div><button className="icon-btn" title="Help"><CircleHelp size={18}/></button><div className="top-avatar">A</div></div></header>
      <div className="content">
        <div className="page-heading"><div><div className="eyebrow"><span className="live-dot"/> TRUNG TÂM ĐIỀU KHIỂN <span>/</span> DEC 07, 2026</div><h1>{title}<span className="heading-period">.</span></h1><p>Theo dõi không gian video Telegram mà bạn được cấp quyền.</p></div><div className="heading-actions"><button className="btn btn-secondary" onClick={checkTelegram} disabled={checking}><Activity size={15}/>{checking ? "Đang kiểm tra..." : "Kiểm tra kết nối"}</button><button className="btn btn-primary" onClick={() => {setĐang hoạt động("Nguồn Telegram");setNotice("Connect an authorized Telegram bot using a server-side token.");}}><Plus size={16}/> Thêm nguồn</button></div></div>
        {notice && <div className="notice"><span>{notice}</span><button className="icon-btn" onClick={() => setNotice("")}><X size={15}/></button></div>}
        {active === "Tổng quan" ? <Tổng quan videos={seed} telegram={telegram} onCheck={checkTelegram} checking={checking} onNavigate={setĐang hoạt động}/> : active === "Thư viện video" ? <Library videos={videos} filter={filter} setFilter={setFilter}/> : active === "Nguồn Telegram" ? <Sources telegram={telegram} onCheck={checkTelegram} checking={checking}/> : active === "Tự động đăng" ? <Publisher telegram={telegram} onCheck={checkTelegram} checking={checking}/> : active === "Chẩn đoán" ? <Chẩn đoán telegram={telegram} onCheck={checkTelegram} checking={checking}/> : active === "Cài đặt" ? <EnvSetup/> : <Placeholder name={active}/>}
        <footer><span>TELEGRAM VIDEO HUB <b>0.1.0</b></span><span>CHỈ MEDIA ĐƯỢC CẤP QUYỀN <span className="footer-sep">·</span> BẢN PREVIEW</span></footer>
      </div>
    </main>
  </div>;
}
function Tổng quan({videos, telegram, onCheck, checking, onNavigate}: {videos: VideoRecord[]; telegram: TelegramStatus|null; onCheck:()=>void; checking:boolean; onNavigate:(s:string)=>void}) {
  return <>
    <div className="stats-grid"><Stat icon={Video} label="TOTAL VIDEOS" value="04" note="Sample metadata" trend="neutral"/><Stat icon={FolderOpen} label="ĐÃ KẾT NỐI NGUỒNS" value={telegram?.configured && !telegram.error ? "01" : "00"} note="Telegram Bot API" trend="neutral"/><Stat icon={ListVideo} label="PLAYLISTS" value="02" note="Local workspace" trend="neutral"/><Stat icon={HardDrive} label="STORAGE USED" value="—" note="Not configured" trend="neutral"/></div>
    <div className="dashboard-grid"><section className="panel recent-panel"><div className="panel-head"><div><span className="panel-kicker">THƯ VIỆN</span><h2>Mới thêm gần đây</h2></div><button className="text-action" onClick={()=>onNavigate("Thư viện video")}>Xem thư viện <ArrowUpRight size={14}/></button></div><div className="video-list">{videos.slice(0,4).map((v,i)=><div className="video-row" key={v.id}><div className={"thumb thumb-"+i}><Play size={17}/><span>{v.duration}</span></div><div className="video-meta"><b>{v.title}</b><span>{v.source} <i>·</i> {v.category}</span></div><span className="status-pill demo-pill">DEMO</span><button className="icon-btn"><MoreHorizontal size={17}/></button></div>)}</div></section>
      <section className="panel connection-panel"><div className="panel-head"><div><span className="panel-kicker">TÍCH HỢP</span><h2>Tình trạng nguồn</h2></div><span className="status-pill" data-state={telegram?.configured && !telegram.error ? "ok" : "idle"}>{telegram?.configured && !telegram.error ? "ĐÃ KẾT NỐI" : "CHƯA THIẾT LẬP"}</span></div><div className="integration-icon"><Bot size={25}/></div><h3>Telegram Bot API</h3><p>Kết nối bot có quyền truy cập kênh hoặc nhóm Telegram được cấp phép.</p><div className="connection-detail"><span>Thông tin xác thực</span><b>{telegram?.configured ? "Đã cấu hình" : "Còn thiếu"}</b></div><div className="connection-detail"><span>Webhook</span><b>{telegram?.webhook?.url ? "Đang hoạt động" : "Chưa phát hiện"}</b></div><button className="btn btn-secondary full-btn" onClick={onCheck} disabled={checking}>{checking ? "Đang kiểm tra..." : "Kiểm tra kết nối"} <ArrowUpRight size={14}/></button></section></div>
    <div className="bottom-grid"><section className="panel activity-panel"><div className="panel-head"><div><span className="panel-kicker">KHÔNG GIAN LÀM VIỆC</span><h2>Tổng quan hoạt động</h2></div><span className="muted-label">7 NGÀY QUA</span></div><div className="chart-placeholder"><div className="chart-lines"><i/><i/><i/><i/></div><div className="chart-bars">{[28,42,35,58,45,72,52,86,64,48,76,59,91,68].map((v,i)=><i key={i} style={{height:v+"%"}}/>)}</div></div><div className="chart-legend"><span><i/> Hoạt động thư viện</span><span>Biểu đồ minh họa · chưa thu thập dữ liệu đo lường</span></div></section><section className="panel quick-panel"><div className="panel-head"><div><span className="panel-kicker">LỐI TẮT</span><h2>Thao tác nhanh</h2></div></div><button className="quick-action" onClick={()=>onNavigate("Nguồn Telegram")}><span><Radio size={16}/></span><div><b>Kết nối Telegram</b><small>Cấu hình Bot Token</small></div><ArrowUpRight size={15}/></button><button className="quick-action" onClick={()=>onNavigate("Thư viện video")}><span><Clapperboard size={16}/></span><div><b>Duyệt thư viện</b><small>Tìm kiếm và lọc video</small></div><ArrowUpRight size={15}/></button><button className="quick-action" onClick={()=>onNavigate("Chẩn đoán")}><span><Gauge size={16}/></span><div><b>Chẩn đoán phát video</b><small>Review player readiness</small></div><ArrowUpRight size={15}/></button></section></div>
    <div className="safety-note"><ShieldCheck size={17}/><span><b>Chế độ ưu tiên bản quyền đang bật.</b> Dữ liệu mẫu chỉ chứa metadata. Nguồn chưa xác minh được cách ly; ứng dụng không tải hoặc phát media.</span></div>
  </>;
}
function Stat({icon:Icon,label,value,note}:any){return <div className="stat-card"><div className="stat-top"><span>{label}</span><Icon size={17}/></div><div className="stat-value">{value}</div><div className="stat-note">{note}</div></div>}
function Library({videos,filter,setFilter}:any){return <section className="panel library-panel"><div className="panel-head"><div><span className="panel-kicker">CHỈ MỤC MEDIA</span><h2>Thư viện video</h2></div><button className="btn btn-secondary" onClick={()=>setFilter("Tất cả video")}><SlidersHorizontal size={15}/> Đặt lại bộ lọc</button></div><div className="filter-row"><div className="filter-tabs">{["Tất cả video","Sản phẩm","Giáo dục","Kỹ thuật","Thiết kế"].map(f=><button className={filter===f?"active":""} key={f} onClick={()=>setFilter(f)}>{f}</button>)}</div><span className="muted-label">{videos.length} BẢN GHI</span></div><div className="table-wrap"><table><thead><tr><th>VIDEO</th><th>NGUỒN</th><th>DANH MỤC</th><th>THỜI LƯỢNG</th><th>TRẠNG THÁI BẢN QUYỀN</th></tr></thead><tbody>{videos.map((v:VideoRecord)=><tr key={v.id}><td><div className="table-title"><span className="table-thumb"><Film size={15}/></span><b>{v.title}</b></div></td><td>{v.source}</td><td>{v.category}</td><td>{v.duration}</td><td><span className="status-pill demo-pill">CHỈ LÀ DỮ LIỆU MẪU</span></td></tr>)}</tbody></table></div>{videos.length===0&&<div className="empty-state">Không tìm thấy video phù hợp. Hãy thử từ khóa hoặc danh mục khác.</div>}<div className="table-foot">Đang hiển thị {videos.length} bản ghi metadata mẫu <span>Tính năng phát bị tắt cho đến khi quyền nguồn và URL media được xác minh.</span></div></section>}
function Sources({telegram,onCheck,checking}:any){return <div className="settings-layout"><section className="panel source-card"><div className="panel-head"><div><span className="panel-kicker">NGUỒN ADAPTER</span><h2>Telegram Bot API</h2></div><span className="status-pill" data-state={telegram?.configured&&!telegram.error?"ok":"idle"}>{telegram?.configured&&!telegram.error?"ĐÃ KẾT NỐI":"CHƯA CẤU HÌNH"}</span></div><div className="source-hero"><div className="integration-icon"><Bot size={28}/></div><div><h3>Tích hợp Telegram chính thức</h3><p>Sử dụng bot do bạn quản lý, thêm bot vào kênh hoặc nhóm mà bạn có quyền truy cập nội dung.</p></div></div><div className="config-block"><label>SECRET MÁY CHỦ</label><div className="secret-field"><span>TELEGRAM_BOT_TOKEN</span><span className="secret-mask">••••••••••••••••</span></div><small>Set this in Cloudflare Pages → Cài đặt → Variables and Secrets. Never paste tokens into the browser or source code.</small></div><div className="source-facts"><div><span>Chế độ API</span><b>Bot API</b></div><div><span>Quyền phiên</span><b>Chỉ bot được cấp quyền</b></div><div><span>Tiếp nhận dữ liệu</span><b>Bộ tiếp nhận metadata · đang chờ</b></div></div><button className="btn btn-primary" onClick={onCheck} disabled={checking}><Activity size={15}/>{checking?"Testing...":"Kiểm tra kết nối Telegram"}</button></section><section className="panel info-card"><span className="panel-kicker">LƯU Ý QUAN TRỌNG</span><h2>Giới hạn quyền truy cập</h2><ul><li>Bot API không thể liệt kê tùy ý các cuộc trò chuyện thuộc tài khoản cá nhân.</li><li>Thêm bot vào đúng kênh hoặc nhóm và chỉ cấp các quyền cần thiết.</li><li>Phiên người dùng MTProto không thuộc phạm vi triển khai này.</li><li>Nguồn chưa được cấp phép hoặc xác minh sẽ tiếp tục bị cách ly.</li></ul></section></div>}
function Publisher({telegram,onCheck,checking}:any){
  const [settingUp,setSettingUp]=useState(false);
  const [message,setMessage]=useState("");
  async function setupWebhook(){
    setSettingUp(true);setMessage("");
    try{
      const response=await fetch("/api/telegram/webhook/setup",{method:"POST",headers:{accept:"application/json"}});
      const result=await response.json();
      if(!response.ok||!result.ok) throw new Error(result.error||"Thiết lập Webhook thất bại");
      setMessage("Đã cấu hình Webhook. Mở bot trong Telegram và gửi /start, sau đó gửi /id.");
      await onCheck();
    }catch(error){setMessage(error instanceof Error?error.message:"Không thể cấu hình Webhook.");}
    finally{setSettingUp(false);}
  }
  return <div className="settings-layout">
    <section className="panel source-card">
      <div className="panel-head"><div><span className="panel-kicker">TỰ ĐỘNG HÓA</span><h2>Gửi video → đăng lên kênh</h2></div><span className="status-pill" data-state={telegram?.configured&&telegram?.publisher?.targetĐã cấu hình&&telegram?.publisher?.webhookSecretĐã cấu hình?"ok":"idle"}>{telegram?.publisher?.targetĐã cấu hình?"ĐÃ CÓ KÊNH ĐÍCH":"CẦN THIẾT LẬP"}</span></div>
      <div className="source-hero"><div className="integration-icon"><Bot size={28}/></div><div><h3>Hộp thư riêng của bot</h3><p>Gửi video cho bot. Bot sẽ sao chép tin nhắn sang kênh Telegram đã cấu hình mà không lưu media trên ứng dụng.</p></div></div>
      <div className="source-facts">
        <div><span>Bot Token</span><b>{telegram?.configured?"ĐÃ KẾT NỐI":"CÒN THIẾU"}</b></div>
        <div><span>Webhook</span><b>{telegram?.webhook?.url?"ACTIVE":"CHƯA THIẾT LẬP"}</b></div>
        <div><span>Kênh đích</span><b>{telegram?.publisher?.targetĐã cấu hình?"ĐÃ CẤU HÌNH":"CÒN THIẾU"}</b></div>
        <div><span>Người gửi được phép</span><b>{telegram?.publisher?.allowedSenders??0}</b></div>
        <div><span>Chữ ký Webhook</span><b>{telegram?.publisher?.webhookSecretĐã cấu hình?"ĐÃ CẤU HÌNH":"CÒN THIẾU"}</b></div>
      </div>
      {message&&<div className="notice"><span>{message}</span></div>}
      <div className="heading-actions">
        <button className="btn btn-primary" onClick={setupWebhook} disabled={settingUp||!telegram?.configured||!telegram?.publisher?.webhookSecretĐã cấu hình}>{settingUp?"Đang cấu hình...":"Bật Webhook cho bot"}</button>
        <button className="btn btn-secondary" onClick={onCheck} disabled={checking}>{checking?"Đang kiểm tra...":"Làm mới trạng thái"}</button>
      </div>
      <div className="config-block"><label>SECRET MÔI TRƯỜNG PREVIEW</label>
        <div className="source-facts">
          <div><span>TELEGRAM_BOT_TOKEN</span><b>Token từ BotFather</b></div>
          <div><span>TELEGRAM_WEBHOOK_SECRET</span><b>Chuỗi ngẫu nhiên từ 32 ký tự trở lên</b></div>
          <div><span>TELEGRAM_ALLOWED_USER_IDS</span><b>ID Telegram dạng số của bạn</b></div>
          <div><span>TELEGRAM_TARGET_CHAT_ID</span><b>@tenkenh hoặc ID kênh riêng dạng -100…</b></div>
        </div>
        <small>Set these in Cloudflare Pages → telegram-video-hub-mirror-preview → Cài đặt → Variables and Secrets → Preview. Never paste secret values into chat or the dashboard.</small>
      </div>
    </section>
    <section className="panel info-card"><span className="panel-kicker">THIẾT LẬP MỘT LẦN</span><h2>Cách kích hoạt</h2><ul>
      <li>Thêm bot vào kênh đích với vai trò quản trị viên và quyền đăng tin.</li>
      <li>Mở trò chuyện riêng với bot, gửi /start rồi /id. Thêm ID dạng số nhận được vào TELEGRAM_ALLOWED_USER_IDS.</li>
      <li>Set all four Preview variables, then return here and press Bật Webhook cho bot.</li>
      <li>Gửi thử một video ngắn cho bot. Bot sẽ sao chép video và chú thích sang kênh đích.</li>
    </ul><p className="muted-copy">Chỉ ID người gửi được cấp quyền mới có thể đăng. Với kênh riêng tư, bot phải là thành viên/quản trị viên và ID kênh có định dạng -100…</p></section>
  </div>;
}
function Chẩn đoán({telegram,onCheck,checking}:any){return <div className="diagnostic-grid"><section className="panel"><div className="panel-head"><div><span className="panel-kicker">MÔI TRƯỜNG CHẠY</span><h2>Kiểm tra hệ thống</h2></div><button className="btn btn-secondary" onClick={onCheck} disabled={checking}>{checking?"Running...":"Chạy kiểm tra"}</button></div>{[["Dashboard runtime","SẴN SÀNG"],["Telegram credentials",telegram?.configured?"ĐÃ CẤU HÌNH":"CÒN THIẾU"],["Webhook",telegram?.webhook?.url?"ACTIVE":"CHƯA THIẾT LẬP"],["Kênh đích posting",telegram?.channel?.canPostMessages?"PERMITTED":telegram?.channel?.error?"UNVERIFIED":"NOT VERIFIED"],["Bộ kết nối phát video","ĐÃ TẮT"],["HLS / MP4 fixtures","CHƯA CÀI ĐẶT"],["Safari iOS validation","ĐANG CHỜ"]].map(([a,b])=><div className="check-row" key={a}><span>{a}</span><b>{b}</b></div>)}</section><section className="panel"><span className="panel-kicker">TRÌNH PHÁT</span><h2>Khả năng sẵn sàng phát</h2><div className="player-placeholder"><Play size={27}/><b>Tính năng phát đang tắt</b><span>Chưa cấu hình luồng phát có bản quyền được xác minh.</span></div><p className="muted-copy">Bộ kết nối chỉ chấp nhận URL HTTPS HLS (.m3u8) và MP4 sau khi kiểm tra quyền. Bản Preview này không tải media từ xa.</p></section></div>}
function Placeholder({name}: {name:string}){return <section className="panel placeholder-panel"><div className="integration-icon"><Sparkles size={24}/></div><span className="panel-kicker">KHÔNG GIAN LÀM VIỆC MODULE</span><h2>{name}</h2><p>This module is scaffolded for the next implementation pass. Không gian làm việc data stays local until a secure backend is configured.</p></section>}
