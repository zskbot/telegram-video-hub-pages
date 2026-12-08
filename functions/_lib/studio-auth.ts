import { getCookie, sessionCookie } from "./telegram-oidc";
export interface StudioStatement { bind(...values:unknown[]):StudioStatement; first<T>():Promise<T|null>; run():Promise<unknown>; all<T>():Promise<{results:T[]}> }
export interface StudioDb { prepare(sql:string):StudioStatement; batch(statements:StudioStatement[]):Promise<unknown> }
export interface StudioEnv { TELEGRAM_CONFIG_DB?: StudioDb }
export async function studioUser(request:Request,env:StudioEnv):Promise<string|null>{
 const session=getCookie(request,sessionCookie); if(!session||!env.TELEGRAM_CONFIG_DB)return null;
 const row=await env.TELEGRAM_CONFIG_DB.prepare("SELECT telegram_user_id, expires_at FROM telegram_login_sessions WHERE session_id = ?").bind(session).first<{telegram_user_id:string;expires_at:number}>();
 if(!row||Number(row.expires_at)<=Date.now()){if(row)await env.TELEGRAM_CONFIG_DB.prepare("DELETE FROM telegram_login_sessions WHERE session_id = ?").bind(session).run();return null;}
 return String(row.telegram_user_id);
}
export function studioJson(body:unknown,status=200){return Response.json(body,{status,headers:{"Cache-Control":"no-store","X-Content-Type-Options":"nosniff"}});}
