import { useEffect, useRef, useState } from "react";
import Hls from "hls.js";
import { FileVideo, Link2, Play, RotateCcw, ShieldCheck } from "lucide-react";

type VerifiedAsset = { id: string; title: string; duration_seconds: number | null };

export default function VideoPlayer() {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [url, setUrl] = useState("");
  const [source, setSource] = useState("");
  const [fileName, setFileName] = useState("");
  const [error, setError] = useState("");
  const [speed, setSpeed] = useState("1");
  const [kind, setKind] = useState("—");
  const [verifiedAssets, setVerifiedAssets] = useState<VerifiedAsset[]>([]);
  const [selectedAsset, setSelectedAsset] = useState("");

  useEffect(() => {
    let live = true;
    fetch("/api/studio", { headers: { accept: "application/json" }, cache: "no-store" })
      .then(async response => response.ok ? await response.json() : null)
      .then(payload => { if (live && payload?.ok && Array.isArray(payload.assets)) setVerifiedAssets(payload.assets); })
      .catch(() => undefined);
    return () => { live = false; };
  }, []);

  useEffect(() => {
    const video = videoRef.current;
    if (!video || !source) return;
    setError("");
    const isTelegram = source.startsWith("/api/studio/media/");
    const isHls = /\.m3u8(?:$|\?)/i.test(source);
    setKind(isTelegram ? "Telegram · rights verified" : isHls ? "HLS" : "MP4 / browser-supported video");
    let hls: Hls | undefined;
    if (isHls && Hls.isSupported()) {
      hls = new Hls({ enableWorker: true, lowLatencyMode: true });
      hls.loadSource(source);
      hls.attachMedia(video);
      hls.on(Hls.Events.ERROR, (_event, data) => {
        if (data.fatal) setError("Không thể tải luồng HLS. Kiểm tra URL, CORS và quyền truy cập nguồn.");
      });
    } else if (!isHls || video.canPlayType("application/vnd.apple.mpegurl")) {
      video.src = source;
    } else {
      setError("Trình duyệt này không hỗ trợ HLS. Hãy thử Safari hoặc một URL MP4 hợp lệ.");
    }
    return () => {
      hls?.destroy();
      video.pause();
      video.removeAttribute("src");
      video.load();
      if (source.startsWith("blob:")) URL.revokeObjectURL(source);
    };
  }, [source]);

  useEffect(() => {
    if (videoRef.current) videoRef.current.playbackRate = Number(speed);
  }, [speed, source]);

  function loadUrl() {
    const value = url.trim();
    if (!/^https:\/\//i.test(value)) {
      setError("Chỉ chấp nhận URL HTTPS.");
      return;
    }
    setFileName("");
    setSource(value);
  }

  function loadTelegramAsset() {
    const asset = verifiedAssets.find(item => item.id === selectedAsset);
    if (!asset) { setError("Chưa chọn video Telegram đã xác minh."); return; }
    setError(""); setUrl(""); setFileName(asset.title); setSource("/api/studio/media/" + encodeURIComponent(asset.id));
  }

  function loadFile(file?: File) {
    if (!file) return;
    if (!file.type.startsWith("video/")) {
      setError("Tệp đã chọn không phải định dạng video.");
      return;
    }
    setError("");
    setUrl("");
    setFileName(file.name);
    setSource(URL.createObjectURL(file));
  }

  return <div className="player-lab-grid">
    <section className="panel player-lab-panel">
      <div className="panel-head">
        <div><span className="panel-kicker">VIDEO ENGINE</span><h2>Video player</h2></div>
        <span className="status-pill" data-state={source ? "ok" : "idle"}>{source ? "SOURCE LOADED" : "READY"}</span>
      </div>
      <div className="player-stage">
        {source ? <video ref={videoRef} controls playsInline preload="metadata" /> : <div className="player-empty"><Play size={30}/><b>Chưa chọn video</b><span>Chọn tệp MP4 hoặc dán đường dẫn HLS / MP4 có quyền truy cập.</span></div>}
      </div>
      {error && <div className="notice player-error" role="alert">{error}</div>}
      <div className="player-controls">
        <div><span className="panel-kicker">SOURCE TYPE</span><b>{kind}</b></div>
        <label className="speed-control">Tốc độ <select value={speed} onChange={e => setSpeed(e.target.value)}><option value="0.5">0.5×</option><option value="0.75">0.75×</option><option value="1">1×</option><option value="1.25">1.25×</option><option value="1.5">1.5×</option><option value="2">2×</option></select></label>
      </div>
      {fileName && <div className="player-file"><FileVideo size={15}/><span>{fileName}</span></div>}
    </section>
    <section className="panel player-source-panel">
      <span className="panel-kicker">ADD MEDIA</span><h2>Nạp nguồn video</h2>
      <label className="player-input-label">VIDEO TELEGRAM ĐÃ XÁC MINH QUYỀN</label>
      <div className="player-url-row"><select value={selectedAsset} onChange={e => setSelectedAsset(e.target.value)}><option value="">Chọn video từ thư viện Telegram</option>{verifiedAssets.map(asset => <option key={asset.id} value={asset.id}>{asset.title}</option>)}</select><button className="btn btn-primary" onClick={loadTelegramAsset} disabled={!verifiedAssets.length}><Play size={14}/> Mở</button></div>
      <small className="studio-muted">{verifiedAssets.length ? verifiedAssets.length + " video đã xác minh" : "Đăng nhập Telegram để xem thư viện đã xác minh."}</small>
      <div className="player-or">HOẶC URL / TỆP CỤC BỘ</div>
      <label className="player-input-label">URL video HTTPS</label>
      <div className="player-url-row"><input value={url} onChange={e => setUrl(e.target.value)} placeholder="https://example.com/video.m3u8"/><button className="btn btn-primary" onClick={loadUrl}><Link2 size={14}/> Mở</button></div>
      <div className="player-or">HOẶC</div>
      <label className="file-picker"><FileVideo size={18}/><span>Chọn video từ thiết bị</span><small>MP4 và định dạng trình duyệt hỗ trợ</small><input type="file" accept="video/*" onChange={e => loadFile(e.target.files?.[0])}/></label>
      <button className="btn btn-secondary full-btn" onClick={() => { setSource(""); setUrl(""); setFileName(""); setError(""); setKind("—"); }}><RotateCcw size={14}/> Đặt lại trình phát</button>
      <div className="safety-note"><ShieldCheck size={16}/><span>Chỉ phát tệp do bạn chọn hoặc URL HTTPS mà bạn có quyền sử dụng. Video cục bộ được phát trong trình duyệt, không tải lên máy chủ.</span></div>
    </section>
  </div>;
}
