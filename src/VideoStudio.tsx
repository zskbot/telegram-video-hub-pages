import { useCallback, useEffect, useMemo, useState } from "react";
import { ArrowDown, ArrowUp, CheckCircle2, Clapperboard, Film, LogIn, Plus, Save, Scissors, ShieldCheck, Trash2 } from "lucide-react";

type Asset={id:string;title:string;source_name:string;duration_seconds:number|null;mime_type:string|null;rights_status:string;created_at:string};
type Clip={videoId:string;inPoint:number;outPoint:number;transition:"cut"|"fade"|"dissolve"|"wipe";transitionDuration:number};
type Project={id:string;title:string;clips:Clip[];updatedAt?:string};
type Payload={ok?:boolean;authenticated?:boolean;error?:string;projects?:Array<{id:string;title:string;project_json:string;updated_at:string}>;assets?:Asset[];pending?:Asset[]};
const seconds=(n:number)=>{const s=Math.max(0,Math.floor(n));return String(Math.floor(s/60)).padStart(2,"0")+":"+String(s%60).padStart(2,"0");};
const parseClips=(json:string):Clip[]=>{try{const v=JSON.parse(json) as {clips?:Clip[]};return Array.isArray(v.clips)?v.clips:[];}catch{return [];}};

export default function VideoStudio(){
 const [authenticated,setAuthenticated]=useState(false),[loading,setLoading]=useState(true),[saving,setSaving]=useState(false);
 const [assets,setAssets]=useState<Asset[]>([]),[pending,setPending]=useState<Asset[]>([]),[projects,setProjects]=useState<Project[]>([]);
 const [projectId,setProjectId]=useState(""),[title,setTitle]=useState("Untitled video project"),[clips,setClips]=useState<Clip[]>([]);
 const [activeClip,setActiveClip]=useState(0),[evidence,setEvidence]=useState<Record<string,string>>({}),[error,setError]=useState(""),[notice,setNotice]=useState("");
 const active=clips[activeClip]; const activeAsset=active?assets.find(a=>a.id===active.videoId):undefined;
 const totalDuration=useMemo(()=>clips.reduce((n,c)=>n+Math.max(0,c.outPoint-c.inPoint),0),[clips]);
 const load=useCallback(async()=>{
  setLoading(true);setError("");
  try{
   const r=await fetch("/api/studio",{headers:{accept:"application/json"},cache:"no-store"});const p=await r.json() as Payload;
   if(r.status===401){setAuthenticated(false);return;}
   if(!r.ok||!p.ok)throw new Error(p.error||"Không thể tải Video Studio.");
   setAuthenticated(true);setAssets(p.assets||[]);setPending(p.pending||[]);
   const next=(p.projects||[]).map(row=>({id:row.id,title:row.title,clips:parseClips(row.project_json),updatedAt:row.updated_at}));
   setProjects(next);
   if(!projectId&&next[0]){setProjectId(next[0].id);setTitle(next[0].title);setClips(next[0].clips);}
  }catch(e){setError(e instanceof Error?e.message:"Không thể tải Video Studio.");}
  finally{setLoading(false);}
 },[projectId]);
 useEffect(()=>{void load();},[]);
 function chooseProject(id:string){const p=projects.find(x=>x.id===id);if(!p)return;setProjectId(id);setTitle(p.title);setClips(p.clips);setActiveClip(0);setNotice("");}
 async function createProject(){
  setError("");const name=window.prompt("Tên project mới","Untitled video project");if(!name?.trim())return;
  try{const r=await fetch("/api/studio",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({title:name.trim()})});const p=await r.json() as {ok?:boolean;id?:string;error?:string};if(!r.ok||!p.ok||!p.id)throw new Error(p.error||"Không tạo được project.");
   const project={id:p.id,title:name.trim(),clips:[]};setProjects(v=>[project,...v]);setProjectId(project.id);setTitle(project.title);setClips([]);setActiveClip(0);setNotice("Project mới đã tạo trong D1 Preview.");
  }catch(e){setError(e instanceof Error?e.message:"Không tạo được project.");}
 }
 function addAsset(asset:Asset){const duration=asset.duration_seconds||30;setClips(v=>[...v,{videoId:asset.id,inPoint:0,outPoint:duration,transition:"cut",transitionDuration:0}]);setActiveClip(clips.length);setNotice("Đã thêm clip vào timeline.");}
 function patchClip(index:number,patch:Partial<Clip>){setClips(v=>v.map((c,i)=>i===index?{...c,...patch}:c));}
 function moveClip(index:number,delta:number){const target=index+delta;if(target<0||target>=clips.length)return;setClips(v=>{const a=[...v];[a[index],a[target]]=[a[target],a[index]];return a;});setActiveClip(target);}
 async function save(){
  if(!projectId){setError("Hãy tạo project trước khi lưu.");return;}
  setSaving(true);setError("");setNotice("");
  try{const r=await fetch("/api/studio/"+encodeURIComponent(projectId),{method:"PUT",headers:{"content-type":"application/json"},body:JSON.stringify({title,clips})});const p=await r.json() as {ok?:boolean;error?:string;updatedAt?:string};if(!r.ok||!p.ok)throw new Error(p.error||"Lưu project thất bại.");
   setProjects(v=>v.map(x=>x.id===projectId?{...x,title,clips,updatedAt:p.updatedAt}:x));setNotice("Đã lưu timeline và metadata vào D1 Preview.");
  }catch(e){setError(e instanceof Error?e.message:"Lưu project thất bại.");}finally{setSaving(false);}
 }
 async function verifyRights(asset:Asset){
  const note=evidence[asset.id]||"";if(note.trim().length<12){setError("Hãy ghi rõ căn cứ quyền sử dụng (ít nhất 12 ký tự).");return;}
  setError("");setNotice("");
  try{const r=await fetch("/api/studio/rights",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({videoId:asset.id,evidence:note})});const p=await r.json() as {ok?:boolean;error?:string};if(!r.ok||!p.ok)throw new Error(p.error||"Không thể xác minh quyền.");
   setPending(v=>v.filter(x=>x.id!==asset.id));setAssets(v=>[{...asset,rights_status:"verified"},...v]);setEvidence(v=>({...v,[asset.id]:""}));setNotice("Đã ghi nhận xác nhận quyền sử dụng và chuyển video vào thư viện Studio.");
  }catch(e){setError(e instanceof Error?e.message:"Không thể xác minh quyền.");}
 }
 const selected=active&&activeAsset;
 return <div className="studio-layout">
  <section className="panel studio-toolbar">
   <div><span className="panel-kicker">NON-DESTRUCTIVE EDITOR</span><h2><Clapperboard size={18}/> Video Studio</h2></div>
   <div className="studio-project-controls">
    <select value={projectId} onChange={e=>chooseProject(e.target.value)} aria-label="Chọn project"><option value="">Chọn project</option>{projects.map(p=><option key={p.id} value={p.id}>{p.title}</option>)}</select>
    <button className="btn btn-secondary" onClick={createProject}><Plus size={14}/> Project mới</button>
    <button className="btn btn-primary" onClick={save} disabled={saving||!projectId}><Save size={14}/>{saving?"Đang lưu…":"Lưu project"}</button>
   </div>
  </section>
  {error&&<div className="notice studio-alert" role="alert">{error}</div>}{notice&&<div className="notice studio-notice" role="status">{notice}</div>}
  {!authenticated&&!loading?<section className="panel studio-login"><LogIn size={28}/><h3>Đăng nhập Telegram</h3><p>Video Studio cần phiên đăng nhập Telegram để bảo vệ project, quyền phát và dữ liệu D1.</p><a className="btn btn-primary" href="/api/auth/telegram/start"><LogIn size={15}/> Đăng nhập bằng Telegram</a><small>OIDC phải được cấu hình trên Preview trước khi đăng nhập hoạt động.</small></section>:loading?<section className="panel studio-login">Đang tải thư viện và project…</section>:<>
   <section className="panel studio-preview">
    <div className="panel-head"><div><span className="panel-kicker">PLAYER PREVIEW</span><h2>{selected?activeAsset?.title||"Video Telegram":"Chưa chọn clip"}</h2></div><span className="status-pill" data-state={selected?"ok":"idle"}>{selected?"VERIFIED SOURCE":"TIMELINE EMPTY"}</span></div>
    <div className="studio-video-stage">{selected?<video key={active.videoId+":"+active.inPoint+":"+active.outPoint} src={"/api/studio/media/"+encodeURIComponent(active.videoId)} controls playsInline preload="metadata" onLoadedMetadata={e=>{e.currentTarget.currentTime=active.inPoint;}} onTimeUpdate={e=>{if(e.currentTarget.currentTime>=active.outPoint)e.currentTarget.pause();}}/>:<div className="player-empty"><Film size={28}/><b>Timeline preview</b><span>Chỉ nguồn Telegram đã xác minh mới được phát. Chọn một clip trong timeline.</span></div>}</div>
    <div className="studio-preview-foot"><span>{selected?seconds(active.inPoint)+" → "+seconds(active.outPoint):"—"}</span><span>{clips.length} CLIPS · {seconds(totalDuration)} TOTAL</span></div>
   </section>
   <section className="panel studio-timeline">
    <div className="panel-head"><div><span className="panel-kicker">EDIT TIMELINE</span><h2><Scissors size={17}/> Timeline</h2></div><span className="muted-label">NON-DESTRUCTIVE · MAX 50 CLIPS</span></div>
    <div className="studio-capability-note">Preview phát từng clip đã xác minh. Timeline, điểm cắt và chuyển cảnh được lưu dưới dạng metadata dựng phim; chức năng render/xuất MP4 chưa được bật.</div>
    <label className="studio-title-field">TÊN PROJECT<input value={title} maxLength={100} onChange={e=>setTitle(e.target.value)}/></label>
    {clips.length===0?<div className="studio-empty">Chưa có clip. Thêm video đã xác minh từ Media bin bên dưới.</div>:<>
     <div className="studio-ruler"><span>00:00</span><span>{seconds(totalDuration/2)}</span><span>{seconds(totalDuration)}</span></div>
     <div className="timeline-track">{clips.map((clip,i)=>{const asset=assets.find(a=>a.id===clip.videoId);const width=Math.max(1,clip.outPoint-clip.inPoint);return <button key={clip.videoId+":"+i} className={"timeline-clip "+(i===activeClip?"selected":"")} style={{flexGrow:width,flexBasis:0}} onClick={()=>setActiveClip(i)}><b>{String(i+1).padStart(2,"0")} · {(asset?.title||"Video").slice(0,28)}</b><small>{seconds(clip.inPoint)} – {seconds(clip.outPoint)}</small><i>{clip.transition.toUpperCase()}</i></button>;})}</div>
     <div className="studio-clip-list">{clips.map((clip,i)=>{const asset=assets.find(a=>a.id===clip.videoId);const duration=asset?.duration_seconds||86400;return <div className={"studio-clip-editor "+(i===activeClip?"active":"")} key={clip.videoId+":"+i}>
      <button className="studio-clip-name" onClick={()=>setActiveClip(i)}><b>{String(i+1).padStart(2,"0")} / {asset?.title||"Telegram video"}</b><small>{asset?.source_name||"Telegram"} · {asset?.duration_seconds?seconds(asset.duration_seconds):"Duration unknown"}</small></button>
      <label>IN <input type="number" min="0" max={duration} step="0.1" value={clip.inPoint} onChange={e=>patchClip(i,{inPoint:Math.max(0,Number(e.target.value))})}/></label>
      <label>OUT <input type="number" min="0.1" max={duration} step="0.1" value={clip.outPoint} onChange={e=>patchClip(i,{outPoint:Math.min(duration,Math.max(0.1,Number(e.target.value)))})}/></label>
      <label>TRANSITION<select value={clip.transition} onChange={e=>patchClip(i,{transition:e.target.value as Clip["transition"]})}><option value="cut">Cut</option><option value="fade">Fade</option><option value="dissolve">Dissolve</option><option value="wipe">Wipe</option></select></label>
      <label>SEC<input type="number" min="0" max="3" step="0.1" value={clip.transitionDuration} onChange={e=>patchClip(i,{transitionDuration:Math.min(3,Math.max(0,Number(e.target.value)))})}/></label>
      <div className="studio-clip-actions"><button className="icon-btn" aria-label="Move up" onClick={()=>moveClip(i,-1)} disabled={i===0}><ArrowUp size={14}/></button><button className="icon-btn" aria-label="Move down" onClick={()=>moveClip(i,1)} disabled={i===clips.length-1}><ArrowDown size={14}/></button><button className="icon-btn" aria-label="Remove clip" onClick={()=>{setClips(v=>v.filter((_,j)=>j!==i));setActiveClip(Math.max(0,Math.min(activeClip,clips.length-2)));}}><Trash2 size={14}/></button></div>
     </div>;})}</div>
    </>}
   </section>
   <section className="panel studio-media-bin">
    <div className="panel-head"><div><span className="panel-kicker">MEDIA BIN</span><h2>Video đã xác minh <span className="studio-count">{assets.length}</span></h2></div><span className="status-pill" data-state="ok"><CheckCircle2 size={12}/> RIGHTS VERIFIED</span></div>
    {assets.length?assets.map(asset=><div className="studio-asset" key={asset.id}><div><b>{asset.title}</b><small>{asset.source_name} · {asset.duration_seconds?seconds(asset.duration_seconds):"Unknown duration"}</small></div><button className="btn btn-secondary" onClick={()=>addAsset(asset)}><Plus size={14}/> Add to timeline</button></div>):<p className="studio-muted">Chưa có video nào được xác minh. Xác nhận quyền ở mục cách ly phía dưới.</p>}
   </section>
   <section className="panel studio-quarantine">
    <div className="panel-head"><div><span className="panel-kicker">RIGHTS REVIEW</span><h2><ShieldCheck size={17}/> Khu cách ly · Chưa xác minh</h2></div><span className="status-pill" data-state="idle">{pending.length} PENDING</span></div>
    <p className="studio-muted">Việc xác minh ở đây là lời xác nhận của tài khoản đang đăng nhập, không phải kết luận pháp lý tự động. Chỉ xác nhận khi bạn sở hữu nội dung hoặc có giấy phép/ủy quyền sử dụng.</p>
    {pending.map(asset=><div className="studio-rights-row" key={asset.id}><div><b>{asset.title}</b><small>{asset.source_name} · {asset.duration_seconds?seconds(asset.duration_seconds):"Unknown duration"}</small></div><textarea rows={2} value={evidence[asset.id]||""} onChange={e=>setEvidence(v=>({...v,[asset.id]:e.target.value}))} placeholder="Ghi căn cứ: video tự sản xuất / giấy phép / văn bản ủy quyền…"/><button className="btn btn-secondary" onClick={()=>verifyRights(asset)}><ShieldCheck size={14}/> Xác nhận quyền</button></div>)}
    {!pending.length&&<div className="studio-empty">Không có video đang chờ xác minh.</div>}
   </section>
  </>}
 </div>;
}
