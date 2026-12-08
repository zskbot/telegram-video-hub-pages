import { readTelegramConfig, type ConfigEnv } from "../../../_lib/telegram-config";
import { studioJson, studioUser, type StudioEnv } from "../../../_lib/studio-auth";
type Env = ConfigEnv & StudioEnv;
export const onRequestGet=async({request,env,params}:{request:Request;env:Env;params:Record<string,string>})=>{
 if(!env.TELEGRAM_CONFIG_DB)return studioJson({ok:false,error:"Preview D1 is unavailable."},503);
 if(!(await studioUser(request,env)))return studioJson({ok:false,error:"Sign in with Telegram first."},401);
 const row=await env.TELEGRAM_CONFIG_DB.prepare("SELECT file_id,mime_type FROM video_records WHERE id=? AND source IN ('telegram_bot','telegram_channel') AND rights_status='verified' AND EXISTS (SELECT 1 FROM video_rights_reviews r WHERE r.video_id=video_records.id AND r.decision='verified')").bind(params.id).first<{file_id:string|null;mime_type:string|null}>();
 if(!row?.file_id)return studioJson({ok:false,error:"Only verified Telegram media can be played."},404);
 let config;try{config=await readTelegramConfig(env,"primary");}catch{return studioJson({ok:false,error:"Telegram source credentials are unavailable."},503);}
 if(!config?.botToken)return studioJson({ok:false,error:"Primary Telegram bot is not configured."},503);
 try{
  const infoResponse=await fetch("https://api.telegram.org/bot"+config.botToken+"/getFile",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({file_id:row.file_id}),signal:AbortSignal.timeout(10000)});
  const info=await infoResponse.json() as {ok?:boolean;result?:{file_path?:string};description?:string};
  if(!infoResponse.ok||!info.ok||!info.result?.file_path)return studioJson({ok:false,error:info.description||"Telegram could not resolve this file."},502);
  const headers=new Headers(),range=request.headers.get("Range");if(range)headers.set("Range",range);
  const media=await fetch("https://api.telegram.org/file/bot"+config.botToken+"/"+info.result.file_path,{headers,signal:AbortSignal.timeout(20000)});
  if(!media.ok&&media.status!==206)return studioJson({ok:false,error:"Telegram media stream is unavailable."},502);
  const responseHeaders=new Headers({"Content-Type":row.mime_type||media.headers.get("Content-Type")||"video/mp4","Content-Disposition":"inline","Cache-Control":"private, no-store","X-Content-Type-Options":"nosniff","Accept-Ranges":media.headers.get("Accept-Ranges")||"bytes"});
  for(const name of ["Content-Length","Content-Range"]){const value=media.headers.get(name);if(value)responseHeaders.set(name,value);}
  return new Response(media.body,{status:media.status,headers:responseHeaders});
 }catch{return studioJson({ok:false,error:"Telegram media stream request failed."},502);}
};