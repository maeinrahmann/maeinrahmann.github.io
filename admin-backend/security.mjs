import {createCipheriv,createDecipheriv,createHash,randomBytes,timingSafeEqual} from 'node:crypto';
export const OWNER_ID=178643448;
export const REPO='maeinrahmann/maeinrahmann.github.io';
export const BRANCH='main';
export const LIVE_SITE='https://maeinrahmann.github.io/';
export const SESSION_COOKIE='__Host-portfolio_session';
export const LOGIN_COOKIE='__Host-portfolio_login';
export const SESSION_SECONDS=4*60*60;
export const LOGIN_SECONDS=600;
export function configuration(env=process.env){
  const {AUTH_GITHUB_ID:id,AUTH_GITHUB_SECRET:secret,AUTH_SECRET:sessionSecret,APP_ORIGIN:origin}=env;
  if(!id||!secret||!sessionSecret||sessionSecret.length<43||!origin) return null;
  try{const url=new URL(origin);if(url.protocol!=='https:'||url.origin!==origin||url.username||url.password)return null;}catch{return null;}
  return {id,secret,origin,key:createHash('sha256').update(sessionSecret).digest()};
}
export const random=()=>randomBytes(32).toString('base64url');
export const challenge=verifier=>createHash('sha256').update(verifier).digest('base64url');
export function constantEqual(a,b){
  if(typeof a!=='string'||typeof b!=='string')return false;
  const x=Buffer.from(a),y=Buffer.from(b);
  return x.length===y.length&&timingSafeEqual(x,y);
}
export function seal(payload,cfg,purpose){
  const iv=randomBytes(12),cipher=createCipheriv('aes-256-gcm',cfg.key,iv);
  cipher.setAAD(Buffer.from('portfolio-studio/v1/'+purpose));
  const enc=Buffer.concat([cipher.update(JSON.stringify(payload),'utf8'),cipher.final()]);
  return Buffer.concat([iv,cipher.getAuthTag(),enc]).toString('base64url');
}
export function unseal(value,cfg,purpose,now=Date.now()){
  try{
    if(typeof value!=='string'||value.length>3800||! /^[A-Za-z0-9_-]+$/.test(value))return null;
    const raw=Buffer.from(value,'base64url');
    const decipher=createDecipheriv('aes-256-gcm',cfg.key,raw.subarray(0,12));
    decipher.setAAD(Buffer.from('portfolio-studio/v1/'+purpose));
    decipher.setAuthTag(raw.subarray(12,28));
    const data=JSON.parse(Buffer.concat([decipher.update(raw.subarray(28)),decipher.final()]).toString());
    return Number.isFinite(data.exp)&&data.exp>now?data:null;
  }catch{return null;}
}
export function cookie(name,value,seconds){return name+'='+value+'; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age='+seconds;}
export function parseCookies(header=''){
  return Object.fromEntries(String(header).split(';').map(p=>p.trim()).filter(p=>p.includes('=')).map(p=>[p.slice(0,p.indexOf('=')),p.slice(p.indexOf('=')+1)]));
}
export function authorizedSession(headers,cfg,now=Date.now()){
  const s=unseal(parseCookies(headers.cookie)[SESSION_COOKIE],cfg,'session',now);
  return s?.uid===OWNER_ID&&typeof s.token==='string'&&typeof s.csrf==='string'?s:null;
}
export function csrfOK(headers,s,cfg){
  return headers.origin===cfg.origin&&constantEqual(headers['x-csrf-token'],s.csrf);
}
