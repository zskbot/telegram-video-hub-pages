import { clearCookie,cookie,cookieName,getCookie,json,ready,sessionCookie,verifyIdToken,type TelegramOidcEnv } from "../../../_lib/telegram-oidc";
export const onRequestGet = async ({request,env}:{request:Request;env:TelegramOidcEnv}) => {
 if(!ready(env)) return json({error:"Telegram Login is not configured."},503);
 const u=new URL(request.url),code=u.searchParams.get("code"),state=u.searchParams.get("state"),error=u.searchParams.get("error");
 const txValue=getCookie(request,cookieName);
 const headers=new Headers({"Cache-Control":"no-store","Set-Cookie":clearCookie(cookieName)});
 if(error||!code||!state||!txValue) return new Response("Telegram login was cancelled or the authorization state is missing.",{status:400,headers});
 try {
  const tx=JSON.parse(atob(txValue.replace(/-/g,"+").replace(/_/g,"/"))) as {state:string;nonce:string;verifier:string;createdAt:number};
  if(tx.state!==state||Date.now()-tx.createdAt>600000) throw new Error("Login state expired or mismatched");
  const basic=btoa(env.TELEGRAM_OIDC_CLIENT_ID+":"+env.TELEGRAM_OIDC_CLIENT_SECRET);
  const body=new URLSearchParams({grant_type:"authorization_code",code,redirect_uri:env.TELEGRAM_OIDC_REDIRECT_URI,client_id:env.TELEGRAM_OIDC_CLIENT_ID,code_verifier:tx.verifier});
  const response=await fetch("https://oauth.telegram.org/token",{method:"POST",headers:{"Content-Type":"application/x-www-form-urlencoded",Authorization:"Basic "+basic},body});
  if(!response.ok) throw new Error("Telegram token exchange failed");
  const tokens=await response.json() as {id_token?:string};
  if(!tokens.id_token) throw new Error("Telegram did not return an ID token");
  const c=await verifyIdToken(tokens.id_token,env.TELEGRAM_OIDC_CLIENT_ID,tx.nonce);
  const userId=String(c.sub),session=crypto.randomUUID()+crypto.randomUUID();
  await env.TELEGRAM_CONFIG_DB.prepare("INSERT INTO telegram_login_sessions (session_id, telegram_user_id, username, display_name, phone_number, phone_verified, created_at, expires_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)").bind(session,userId,c.preferred_username||null,c.name||null,c.phone_number||null,c.phone_number_verified===true?1:0,Date.now(),Date.now()+604800000).run();
  headers.append("Set-Cookie",cookie(sessionCookie,session,604800));
  const returnUrl=new URL("/",env.TELEGRAM_OIDC_REDIRECT_URI); returnUrl.searchParams.set("section","publisher"); returnUrl.searchParams.set("telegram_login","success");
  headers.set("Location",returnUrl.toString()); return new Response(null,{status:302,headers});
 } catch(e) { return new Response("Telegram login could not be verified: "+(e instanceof Error?e.message:"unknown error"),{status:400,headers}); }
};
