import { studioJson, studioUser, type StudioEnv } from "../../_lib/studio-auth";
interface Env extends StudioEnv {}
export const onRequestPost=async({request,env}:{request:Request;env:Env})=>{
 if(!env.TELEGRAM_CONFIG_DB)return studioJson({ok:false,error:"Preview D1 is unavailable."},503);
 const userId=await studioUser(request,env);if(!userId)return studioJson({ok:false,error:"Sign in with Telegram first."},401);
 if(request.headers.get("Origin")!==new URL(request.url).origin)return studioJson({ok:false,error:"Invalid request origin."},403);
 let body:{videoId?:unknown;evidence?:unknown};try{body=await request.json() as typeof body;}catch{return studioJson({ok:false,error:"Invalid JSON."},400);}
 const videoId=typeof body.videoId==="string"?body.videoId:"",evidence=typeof body.evidence==="string"?body.evidence.trim().slice(0,2000):"";
 if(!videoId||evidence.length<12)return studioJson({ok:false,error:"Video ID and a rights/permission note of at least 12 characters are required."},400);
 try{
  const asset=await env.TELEGRAM_CONFIG_DB.prepare("SELECT id FROM video_records WHERE id=? AND rights_status='quarantined' AND ((source='telegram_bot' AND json_extract(metadata_json,'$.senderId')=?) OR (source='telegram_channel' AND EXISTS (SELECT 1 FROM telegram_sources s WHERE s.chat_id=video_records.chat_id AND s.added_by_telegram_user_id=? AND s.status='active')))").bind(videoId,userId,userId).first<{id:string}>();
  if(!asset)return studioJson({ok:false,error:"Video not found, already reviewed, or not submitted by this Telegram account."},404);
  await env.TELEGRAM_CONFIG_DB.batch([
   env.TELEGRAM_CONFIG_DB.prepare("INSERT INTO video_rights_reviews(id,video_id,reviewer_telegram_user_id,decision,evidence_note) VALUES(?,?,?,'verified',?) ON CONFLICT(video_id) DO UPDATE SET reviewer_telegram_user_id=excluded.reviewer_telegram_user_id,decision='verified',evidence_note=excluded.evidence_note,reviewed_at=CURRENT_TIMESTAMP").bind(crypto.randomUUID(),videoId,userId,evidence),
   env.TELEGRAM_CONFIG_DB.prepare("UPDATE video_records SET rights_status='verified',updated_at=CURRENT_TIMESTAMP WHERE id=? AND rights_status='quarantined'").bind(videoId)
  ]);
  return studioJson({ok:true,videoId,rightsStatus:"verified",attestedBy:userId});
 }catch{return studioJson({ok:false,error:"Rights verification could not be saved to Preview D1."},503);}
};
