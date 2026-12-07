import {getCookie,json,sessionCookie,type TelegramOidcEnv} from "../../../_lib/telegram-oidc";
export const onRequestGet=async({request,env}:{request:Request;env:TelegramOidcEnv})=>{
 const session=getCookie(request,sessionCookie); if(!session||!env.TELEGRAM_CONFIG_DB)return json({authenticated:false},401);
 const row=await env.TELEGRAM_CONFIG_DB.prepare("SELECT telegram_user_id, username, display_name, phone_number, phone_verified, expires_at FROM telegram_login_sessions WHERE session_id = ?").bind(session).first<Record<string,unknown>>();
 if(!row||Number(row.expires_at)<Date.now()){if(row)await env.TELEGRAM_CONFIG_DB.prepare("DELETE FROM telegram_login_sessions WHERE session_id = ?").bind(session).run();return json({authenticated:false},401);}
 return json({authenticated:true,user:{id:row.telegram_user_id,username:row.username,name:row.display_name,phoneNumber:row.phone_number,phoneNumberVerified:Boolean(row.phone_verified)}});
};
