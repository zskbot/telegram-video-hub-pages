import {clearCookie,getCookie,json,sessionCookie,type TelegramOidcEnv} from "../../../_lib/telegram-oidc";
export const onRequestPost=async({request,env}:{request:Request;env:TelegramOidcEnv})=>{
 const session=getCookie(request,sessionCookie); if(session&&env.TELEGRAM_CONFIG_DB)await env.TELEGRAM_CONFIG_DB.prepare("DELETE FROM telegram_login_sessions WHERE session_id = ?").bind(session).run();
 return json({ok:true},200,{"Set-Cookie":clearCookie(sessionCookie)});
};
