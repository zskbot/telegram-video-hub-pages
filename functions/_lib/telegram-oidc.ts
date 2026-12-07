export interface TelegramOidcEnv {
  TELEGRAM_OIDC_CLIENT_ID?: string;
  TELEGRAM_OIDC_CLIENT_SECRET?: string;
  TELEGRAM_OIDC_REDIRECT_URI?: string;
  TELEGRAM_CONFIG_DB?: { prepare(sql:string): { bind(...values:unknown[]): { run():Promise<unknown>; first<T>():Promise<T|null> } } };
}
export const cookieName = "tg_login_tx";
export const sessionCookie = "tg_login_session";
const enc = new TextEncoder();
const b64 = (b:Uint8Array) => btoa(String.fromCharCode(...b)).replace(/\\+/g,"-").replace(/\\//g,"_").replace(/=+$/,"");
const unb64 = (s:string) => {
 const normalized=s.replace(/-/g,"+").replace(/_/g,"/");
 return Uint8Array.from(atob(normalized+"=".repeat((4-normalized.length%4)%4)),c=>c.charCodeAt(0));
};
export const random = (n=32) => { const b=new Uint8Array(n); crypto.getRandomValues(b); return b64(b); };
export const sha256 = async (s:string) => b64(new Uint8Array(await crypto.subtle.digest("SHA-256",enc.encode(s))));
export const cookie = (name:string,value:string,maxAge:number) => `${name}=${value}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${maxAge}`;
export const clearCookie = (name:string) => `${name}=; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=0`;
export const getCookie = (request:Request,name:string) => request.headers.get("Cookie")?.split(";").map(x=>x.trim()).find(x=>x.startsWith(name+"="))?.slice(name.length+1);
export const json = (body:unknown,status=200,headers:HeadersInit={}) => Response.json(body,{status,headers:{"Cache-Control":"no-store",...headers}});
export function ready(env:TelegramOidcEnv): env is Required<Pick<TelegramOidcEnv,"TELEGRAM_OIDC_CLIENT_ID"|"TELEGRAM_OIDC_CLIENT_SECRET"|"TELEGRAM_OIDC_REDIRECT_URI"|"TELEGRAM_CONFIG_DB">> {
 return Boolean(env.TELEGRAM_OIDC_CLIENT_ID&&env.TELEGRAM_OIDC_CLIENT_SECRET&&env.TELEGRAM_OIDC_REDIRECT_URI&&env.TELEGRAM_CONFIG_DB);
}
export async function verifyIdToken(token:string,clientId:string,nonce:string) {
 const parts=token.split(".");
 if(parts.length!==3) throw new Error("Malformed ID token");
 const header=JSON.parse(new TextDecoder().decode(unb64(parts[0]))) as {alg:string;kid:string};
 const claims=JSON.parse(new TextDecoder().decode(unb64(parts[1]))) as Record<string,unknown>;
 if(header.alg!=="RS256"||!header.kid) throw new Error("Unsupported ID token signing algorithm");
 const keys=await fetch("https://oauth.telegram.org/.well-known/jwks.json").then(r=>{if(!r.ok)throw new Error("Unable to load Telegram signing keys");return r.json()}) as {keys:(JsonWebKey & {kid?:string})[]};
 const jwk=keys.keys.find(k=>k.kid===header.kid);
 if(!jwk) throw new Error("Unknown Telegram signing key");
 const key=await crypto.subtle.importKey("jwk",jwk,{name:"RSASSA-PKCS1-v1_5",hash:"SHA-256"},false,["verify"]);
 const valid=await crypto.subtle.verify("RSASSA-PKCS1-v1_5",key,unb64(parts[2]),enc.encode(parts[0]+"."+parts[1]));
 const now=Math.floor(Date.now()/1000);
 const audience=claims.aud;
 const audienceValid=audience===clientId||(Array.isArray(audience)&&audience.includes(clientId));
 const exp=typeof claims.exp==="number"?claims.exp:0;
 const iat=typeof claims.iat==="number"?claims.iat:Number.POSITIVE_INFINITY;
 const nbf=typeof claims.nbf==="number"?claims.nbf:0;
 if(!valid||claims.iss!=="https://oauth.telegram.org"||!audienceValid||(Array.isArray(audience)&&claims.azp!==undefined&&claims.azp!==clientId)||typeof claims.sub!=="string"||!claims.sub||exp<=now||iat>now+60||nbf>now||claims.nonce!==nonce) throw new Error("Telegram ID token validation failed");
 return claims;
}
