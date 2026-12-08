import { studioJson, studioUser, type StudioEnv } from "../../_lib/studio-auth";
interface Env extends StudioEnv {}
export const onRequestGet=async({request,env}:{request:Request;env:Env})=>{
 if(!env.TELEGRAM_CONFIG_DB)return studioJson({ok:false,error:"Preview D1 is unavailable."},503);
 const userId=await studioUser(request,env); if(!userId)return studioJson({ok:false,authenticated:false,error:"Sign in with Telegram to use Video Studio."},401);
 try{
  const [projects,assets,pending]=await Promise.all([
   env.TELEGRAM_CONFIG_DB.prepare("SELECT id,title,project_json,created_at,updated_at FROM studio_projects WHERE owner_telegram_user_id=? ORDER BY updated_at DESC LIMIT 50").bind(userId).all<Record<string,unknown>>(),
   env.TELEGRAM_CONFIG_DB.prepare("SELECT id,title,source_name,duration_seconds,mime_type,rights_status,created_at FROM video_records WHERE source IN ('telegram_bot','telegram_channel') AND rights_status='verified' AND EXISTS (SELECT 1 FROM video_rights_reviews r WHERE r.video_id=video_records.id AND r.decision='verified') ORDER BY created_at DESC LIMIT 100").bind().all<Record<string,unknown>>(),
   env.TELEGRAM_CONFIG_DB.prepare("SELECT id,title,source_name,duration_seconds,mime_type,rights_status,created_at FROM video_records WHERE rights_status='quarantined' AND ((source='telegram_bot' AND json_extract(metadata_json,'$.senderId')=?) OR (source='telegram_channel' AND chat_id IN (SELECT chat_id FROM telegram_sources WHERE added_by_telegram_user_id=? AND status='active'))) ORDER BY created_at DESC LIMIT 100").bind(userId,userId).all<Record<string,unknown>>()
  ]);
  return studioJson({ok:true,userId,projects:projects.results||[],assets:assets.results||[],pending:pending.results||[]});
 }catch{return studioJson({ok:false,error:"Video Studio data could not be read from Preview D1."},503);}
};
export const onRequestPost=async({request,env}:{request:Request;env:Env})=>{
 if(!env.TELEGRAM_CONFIG_DB)return studioJson({ok:false,error:"Preview D1 is unavailable."},503);
 const userId=await studioUser(request,env);if(!userId)return studioJson({ok:false,error:"Sign in with Telegram first."},401);
 if(request.headers.get("Origin")!==new URL(request.url).origin)return studioJson({ok:false,error:"Invalid request origin."},403);
 let body:{title?:unknown};try{body=await request.json() as {title?:unknown};}catch{return studioJson({ok:false,error:"Invalid JSON."},400);}
 const title=typeof body.title==="string"?body.title.trim().slice(0,100):"";if(!title)return studioJson({ok:false,error:"Project title is required."},400);
 const id=crypto.randomUUID();
 try{await env.TELEGRAM_CONFIG_DB.prepare("INSERT INTO studio_projects(id,owner_telegram_user_id,title,project_json) VALUES(?,?,?,?)").bind(id,userId,title,JSON.stringify({version:1,clips:[]})).run();return studioJson({ok:true,id,title,clips:[]},201);}
 catch{return studioJson({ok:false,error:"Project could not be created."},503);}
};