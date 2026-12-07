import { cookie, json, random, ready, sha256, cookieName, type TelegramOidcEnv } from "../../../_lib/telegram-oidc";
export const onRequestGet = async ({request,env}:{request:Request;env:TelegramOidcEnv}) => {
 if(!ready(env)) return json({error:"Telegram Login is not configured on this Preview."},503);
 const state=random(),nonce=random(),verifier=random(48);
 const tx=btoa(JSON.stringify({state,nonce,verifier,createdAt:Date.now()})).replace(/\+/g,"-").replace(/\//g,"_").replace(/=+$/,"");
 const url=new URL("https://oauth.telegram.org/auth");
 url.searchParams.set("client_id",env.TELEGRAM_OIDC_CLIENT_ID);
 url.searchParams.set("redirect_uri",env.TELEGRAM_OIDC_REDIRECT_URI);
 url.searchParams.set("response_type","code");
 url.searchParams.set("scope","openid profile phone");
 url.searchParams.set("state",state);
 url.searchParams.set("nonce",nonce);
 url.searchParams.set("code_challenge",await sha256(verifier));
 url.searchParams.set("code_challenge_method","S256");
 return Response.redirect(url.toString(),302);
};
