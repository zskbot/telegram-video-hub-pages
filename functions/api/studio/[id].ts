import { studioJson, studioUser, type StudioEnv } from "../../_lib/studio-auth";
interface Env extends StudioEnv {}
type Clip={videoId:string;inPoint:number;outPoint:number;transition:"cut"|"fade"|"dissolve"|"wipe";transitionDuration:number};
const transitions=new Set(["cut","fade","dissolve","wipe"]);
export const onRequestPut=async({request,env,params}:{request:Request;env:Env;params:Record<string,string>})=>{
 if(!env.TELEGRAM_CONFIG_DB)return studioJson({ok:false,error:"Preview D1 is unavailable."},503);
 const userId=await studioUser(request,env);if(!userId)return studioJson({ok:false,error:"Sign in with Telegram first."},401);
 if(request.headers.get("Origin")!==new URL(request.url).origin)return studioJson({ok:false,error:"Invalid request origin."},403);
 let body:{title?:unknown;clips?:unknown};try{body=await request.json() as typeof body;}catch{return studioJson({ok:false,error:"Invalid JSON."},400);}
 const title=typeof body.title==="string"?body.title.trim().slice(0,100):"";
 if(!title||!Array.isArray(body.clips)||body.clips.length>50)return studioJson({ok:false,error:"A title and at most 50 clips are required."},400);
 const clips:Clip[]=[];
 for(const raw of body.clips){
  if(!raw||typeof raw!=="object")return studioJson({ok:false,error:"Invalid clip."},400);
  const c=raw as Record<string,unknown>,videoId=typeof c.videoId==="string"?c.videoId:"",inPoint=Number(c.inPoint),outPoint=Number(c.outPoint),transition=c.transition,transitionDuration=Number(c.transitionDuration);
  if(!videoId||!Number.isFinite(inPoint)||!Number.isFinite(outPoint)||inPoint<0||outPoint<=inPoint||outPoint>86400||typeof transition!=="string"||!transitions.has(transition)||!Number.isFinite(transitionDuration)||transitionDuration<0||transitionDuration>3)return studioJson({ok:false,error:"Invalid clip timing or transition."},400);
  const asset=await env.TELEGRAM_CONFIG_DB.prepare("SELECT duration_seconds FROM video_records WHERE id=? AND source='telegram_bot' AND rights_status='verified' AND EXISTS (SELECT 1 FROM video_rights_reviews r WHERE r.video_id=video_records.id AND r.decision='verified')").bind(videoId).first<{duration_seconds:number|null}>();
  if(!asset||(asset.duration_seconds&&outPoint>asset.duration_seconds))return studioJson({ok:false,error:"Every clip must reference a verified Telegram video and stay within its duration."},400);
  clips.push({videoId,inPoint,outPoint,transition:transition as Clip["transition"],transitionDuration});
 }
 try{
  const result=await env.TELEGRAM_CONFIG_DB.prepare("UPDATE studio_projects SET title=?,project_json=?,updated_at=CURRENT_TIMESTAMP WHERE id=? AND owner_telegram_user_id=?").bind(title,JSON.stringify({version:1,clips}),params.id,userId).run() as {meta?:{changes?:number}};
  if(result.meta?.changes===0)return studioJson({ok:false,error:"Project not found."},404);
  return studioJson({ok:true,id:params.id,title,clips,updatedAt:new Date().toISOString()});
 }catch{return studioJson({ok:false,error:"Project could not be saved."},503);}
};
export const onRequestDelete=async({request,env,params}:{request:Request;env:Env;params:Record<string,string>})=>{
 if(!env.TELEGRAM_CONFIG_DB)return studioJson({ok:false,error:"Preview D1 is unavailable."},503);
 const userId=await studioUser(request,env);if(!userId)return studioJson({ok:false,error:"Sign in with Telegram first."},401);
 if(request.headers.get("Origin")!==new URL(request.url).origin)return studioJson({ok:false,error:"Invalid request origin."},403);
 const result=await env.TELEGRAM_CONFIG_DB.prepare("DELETE FROM studio_projects WHERE id=? AND owner_telegram_user_id=?").bind(params.id,userId).run() as {meta?:{changes?:number}};
 if(result.meta?.changes===0)return studioJson({ok:false,error:"Project not found."},404);return studioJson({ok:true});
};