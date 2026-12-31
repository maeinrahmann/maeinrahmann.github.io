import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {renderPortfolio} from '../site/render.mjs';
import {upgradePortfolio} from '../site/model.mjs';
import {categories,validatePortfolio,validateUploads} from './schema.mjs';
import {configuration,OWNER_ID,LIVE_SITE,SESSION_COOKIE,LOGIN_COOKIE,SESSION_SECONDS,LOGIN_SECONDS,random,challenge,constantEqual,seal,unseal,cookie,parseCookies,authorizedSession,csrfOK} from './security.mjs';
import {ServiceError,verifyOwner,loadPortfolio,publishPortfolio,deploymentStatus} from './github.mjs';
const css=()=>readFileSync(new URL('./private/studio.css',import.meta.url),'utf8');
const script=()=>readFileSync(new URL('./private/studio.js',import.meta.url),'utf8');
const dashboard=()=>readFileSync(new URL('./private/studio.html',import.meta.url),'utf8');
const publicScriptHash=createHash('sha256').update(readFileSync(new URL('../site/main.js',import.meta.url))).digest('base64');
const noStore={'Cache-Control':'no-store, private, max-age=0','Pragma':'no-cache','X-Robots-Tag':'noindex, nofollow','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer','X-Frame-Options':'DENY','Permissions-Policy':'camera=(), microphone=(), geolocation=()','Content-Security-Policy':"default-src 'none'; script-src 'self' 'sha256-"+publicScriptHash+"'; style-src 'self' 'unsafe-inline'; img-src 'self' data: https:; connect-src 'self'; frame-src 'self' blob:; frame-ancestors 'none'; base-uri 'none'; form-action 'self'"};
const respond=(res,status,type,body,extra={})=>{res.writeHead(status,{...noStore,'Content-Type':type,...extra});res.end(body);};
const json=(res,status,body)=>respond(res,status,'application/json; charset=utf-8',JSON.stringify(body));
const redirect=(res,target,cookies=[])=>respond(res,302,'text/plain; charset=utf-8','Redirecting.',{Location:target,...(cookies.length?{'Set-Cookie':cookies}:{})});
const escape=s=>String(s).replace(/[&<>"']/g,x=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[x]));
function gate(message,canSignIn){
  return '<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Portfolio Studio</title><link rel="stylesheet" href="/studio.css"></head><body class="gate"><main class="gate-card"><div class="logo">m<span>.</span></div><h1>Portfolio Studio</h1><p>'+escape(message)+'</p>'+(canSignIn?'<a class="primary" href="/api/auth/login">Sign in with GitHub</a>':'')+'<a class="secondary" href="'+LIVE_SITE+'">Back to public portfolio</a></main></body></html>';
}
async function parseBody(req){
  if(!(req.headers['content-type']||'').startsWith('application/json'))throw new ServiceError(415,'Expected JSON.');
  if(Number(req.headers['content-length']||0)>3000000)throw new ServiceError(413,'The draft or uploads are too large.');
  let raw=req.body;
  if(raw===undefined){const chunks=[];let n=0;for await(const c of req){n+=c.length;if(n>3000000)throw new ServiceError(413,'The draft is too large.');chunks.push(c);}raw=Buffer.concat(chunks).toString('utf8');}
  try{if(Buffer.isBuffer(raw))raw=raw.toString('utf8');if(typeof raw==='string')raw=JSON.parse(raw);if(!raw||typeof raw!=='object'||Array.isArray(raw)||JSON.stringify(raw).length>3000000)throw Error();return raw;}catch{throw new ServiceError(400,'Invalid JSON request.');}
}
function method(req,expected){if(req.method!==expected)throw new ServiceError(405,'Method not allowed.');}
export default async function handler(req,res){
  const cfg=configuration();
  const url=new URL(req.url||'/',cfg?.origin||'https://invalid.local');
  const route=url.searchParams.get('route')||({'/':'home','/api/auth/login':'login','/api/auth/callback/github':'callback','/api/content':'content','/api/preview':'preview','/api/publish':'publish','/api/status':'status','/api/logout':'logout','/studio.css':'css','/studio.js':'js'}[url.pathname]);
  try{
    if(route==='css'){method(req,'GET');return respond(res,200,'text/css; charset=utf-8',css());}
    if(!cfg)return route==='home'?respond(res,503,'text/html; charset=utf-8',gate('Awaiting secure server configuration. Add the required environment variables in Vercel.',false)):json(res,503,{error:'Studio authentication is not configured.'});
    if(req.headers.host&&req.headers.host!==new URL(cfg.origin).host)return route==='home'?redirect(res,cfg.origin):json(res,421,{error:'Use the configured production origin.'});
    const session=authorizedSession(req.headers,cfg);
    if(route==='home'){
      method(req,'GET');
      return respond(res,200,'text/html; charset=utf-8',session?dashboard():gate(url.searchParams.has('error')?'Sign-in failed or this account is not authorized. Use the portfolio owner’s GitHub account.':'Your private workspace for editing and publishing your portfolio.',true));
    }
    if(route==='login'){
      method(req,'GET');
      const state=random(),verifier=random();
      const data=seal({state,verifier,exp:Date.now()+LOGIN_SECONDS*1000},cfg,'login');
      const params=new URLSearchParams({client_id:cfg.id,redirect_uri:cfg.origin+'/api/auth/callback/github',scope:'read:user public_repo',state,code_challenge:challenge(verifier),code_challenge_method:'S256'});
      return redirect(res,'https://github.com/login/oauth/authorize?'+params,[cookie(LOGIN_COOKIE,data,LOGIN_SECONDS)]);
    }
    if(route==='callback'){
      method(req,'GET');
      const login=unseal(parseCookies(req.headers.cookie)[LOGIN_COOKIE],cfg,'login');
      const clear=cookie(LOGIN_COOKIE,'',0);
      if(!login||!constantEqual(login.state,url.searchParams.get('state'))||!url.searchParams.get('code'))return redirect(res,'/?error=login',[clear]);
      try{
        const r=await fetch('https://github.com/login/oauth/access_token',{method:'POST',headers:{Accept:'application/json','Content-Type':'application/x-www-form-urlencoded'},body:new URLSearchParams({client_id:cfg.id,client_secret:cfg.secret,code:url.searchParams.get('code'),redirect_uri:cfg.origin+'/api/auth/callback/github',code_verifier:login.verifier}),signal:AbortSignal.timeout(12000)});
        const t=await r.json();
        if(!r.ok||!t.access_token||t.error||typeof t.access_token!=='string')throw Error();
        const owner=await verifyOwner(t.access_token);
        const value=seal({uid:owner.id,login:owner.login,token:t.access_token,csrf:random(),exp:Date.now()+SESSION_SECONDS*1000},cfg,'session');
        return redirect(res,'/',[clear,cookie(SESSION_COOKIE,value,SESSION_SECONDS)]);
      }catch{return redirect(res,'/?error=login',[clear,cookie(SESSION_COOKIE,'',0)]);}
    }
    if(!session)return json(res,401,{error:'Sign in with your authorized GitHub account.'});
    if(route==='js'){method(req,'GET');return respond(res,200,'text/javascript; charset=utf-8',script());}
    if(route==='content'){
      method(req,'GET');const payload=await loadPortfolio(session.token);
      return json(res,200,{...payload,data:upgradePortfolio(payload.data),categories,csrf:session.csrf,owner:session.login,publicUrl:LIVE_SITE});
    }
    if(route==='status'){method(req,'GET');return json(res,200,await deploymentStatus(session.token,url.searchParams.get('commit')));}
    if(['preview','publish','logout'].includes(route)){
      method(req,'POST');
      if(!csrfOK(req.headers,session,cfg))throw new ServiceError(403,'Invalid request origin or security token. Reload the editor.');
      if(route==='logout')return respond(res,200,'application/json; charset=utf-8','{"ok":true}',{'Set-Cookie':cookie(SESSION_COOKIE,'',0)});
      const body=await parseBody(req);
      let data,uploads;
      try{data=validatePortfolio(body.data,cfg.origin);uploads=validateUploads(body.uploads??{});}catch(e){throw new ServiceError(400,e.message);}
      if(route==='preview'){
        // Relative assets use the published site; staged images are previewed without committing.
        data.site.adminUrl='';
        const html=renderPortfolio(data,{inlineAsset:path=>uploads[path]?'data:'+uploads[path].mime+';base64,'+uploads[path].content:new URL(path,LIVE_SITE).href});
        return json(res,200,{html});
      }
      const result=await publishPortfolio(session.token,body.revision,data,uploads);
      return json(res,200,{...result,status:'committed'});
    }
    return json(res,404,{error:'Not found.'});
  }catch(e){return json(res,e instanceof ServiceError?e.status:500,{error:e instanceof ServiceError?e.message:'Unexpected error. Your unpublished draft has not been discarded.'});}
}
