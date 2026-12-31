import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createServer,request} from 'node:http';
import {readFileSync} from 'node:fs';
import {configuration,random,seal,unseal,authorizedSession,csrfOK,cookie,SESSION_COOKIE,LOGIN_COOKIE,OWNER_ID} from '../admin-backend/security.mjs';
import {validatePortfolio,validateUploads,categories} from '../admin-backend/schema.mjs';
import {renderPortfolio,safeHref} from '../site/render.mjs';
import {publishPortfolio,verifyOwner} from '../admin-backend/github.mjs';
import handler from '../admin-backend/handler.mjs';
const origin='https://studio.example.com';
const fakeEnv={AUTH_GITHUB_ID:'unit-client',AUTH_GITHUB_SECRET:'unit-secret-not-real',AUTH_SECRET:random(),APP_ORIGIN:origin};
const cfg=configuration(fakeEnv);
// Fixed test fixture: published profiles are editable and must never be treated as test baselines.
const base=JSON.parse(readFileSync(new URL('./fixtures/portfolio.json',import.meta.url),'utf8'));
const sha='a'.repeat(40),next='b'.repeat(40);
const session={uid:OWNER_ID,login:'owner',token:'unit-test-token',csrf:random(),exp:Date.now()+60000};
const sign=(x=session)=>SESSION_COOKIE+'='+seal(x,cfg,'session');

test('fails closed without complete configuration; invalid origins rejected',()=>{
 assert.equal(configuration({}),null);
 assert.equal(configuration({...fakeEnv,APP_ORIGIN:'https://example.com/path'}),null);
 assert.equal(configuration({...fakeEnv,APP_ORIGIN:'http://localhost:3000'}),null);
});
test('authenticated cookie is encrypted, verified, expires, rejects wrong owner and tampering',()=>{
 const raw=seal(session,cfg,'session');
 assert.ok(!raw.includes(session.token));
 assert.deepEqual(unseal(raw,cfg,'session'),session);
 assert.equal(unseal(raw,cfg,'login'),null);
 const mutated=(raw[0]==='a'?'b':'a')+raw.slice(1);assert.equal(unseal(mutated,cfg,'session'),null);
 assert.equal(authorizedSession({cookie:sign({...session,uid:12})},cfg),null);
 assert.equal(authorizedSession({cookie:sign({...session,exp:Date.now()-1})},cfg),null);
 assert.equal(authorizedSession({cookie:sign()},cfg).uid,OWNER_ID);
 assert.match(cookie(SESSION_COOKIE,'sample',4),/HttpOnly; Secure; SameSite=Lax/);
});
test('state-changing request must have exact origin and matching CSRF',()=>{
 assert.ok(csrfOK({origin,'x-csrf-token':session.csrf},session,cfg));
 assert.equal(csrfOK({origin:'https://evil.test','x-csrf-token':session.csrf},session,cfg),false);
 assert.equal(csrfOK({origin,'x-csrf-token':'wrong'},session,cfg),false);
});
test('migration and every visitor-facing content category remain editable',()=>{
 const d=validatePortfolio(base,origin);assert.equal(d.site.adminUrl,origin);
 assert.equal(d.ui.heroActions.length,3);
 assert.ok(categories.some(c=>c.id==='buttons'));
 d.ui.heroActions[0].label='Custom action';d.ui.heroActions[0].url='https://example.com/';
 d.profile.introduction='Custom introduction';d.contact.heading='Custom contact';d.site.title='Custom title';
 d.ui.dock.actions[0].label='Custom dock';d.profile.showRole=false;d.sections[0].navLabel='Custom navigation';
 const html=renderPortfolio(validatePortfolio(d,origin),{revision:sha});
 for(const x of ['Custom action','https://example.com/','Custom introduction','Custom contact','Custom title','Custom dock','Custom navigation','name="portfolio-revision" content="'+sha+'"'])assert.ok(html.includes(x),x);
 assert.ok(!html.includes('<div class="pill">'));
});
test('validation rejects unsafe URLs, reserved anchors, unknown paths and malformed uploads',()=>{
 const d=validatePortfolio(base,origin);d.ui.heroActions[0].url='javascript:alert(1)';
 assert.throws(()=>validatePortfolio(d,origin),/safe HTTPS/);
 const duplicate=validatePortfolio(base,origin);duplicate.sections[0].id='contact';assert.throws(()=>validatePortfolio(duplicate,origin),/unique/);
 assert.equal(safeHref('javascript:alert(1)'),'');
 assert.equal(safeHref('#education'),'#education');
 assert.throws(()=>validateUploads({'../secret':'AAAA'}),/Invalid/);
 assert.throws(()=>validateUploads({'assets/uploads/00000000-0000-4000-8000-000000000000.pdf':'AAAA'}),/Unsupported/);
});
test('wrong GitHub numeric identity rejected before repository access and stale revisions prevent writes',async()=>{
 const orig=global.fetch;let calls=[];
 global.fetch=async(url,options)=>{calls.push([url,options?.method]);return Response.json(url.endsWith('/user')?{id:99}:{object:{sha:next}})};
 try{
   await assert.rejects(verifyOwner('test'),e=>e.status===403);
   assert.equal(calls.length,1);
   await assert.rejects(publishPortfolio('test',sha,base,{}),e=>e.status===409);
   assert.equal(calls.length,2);assert.ok(calls.every(x=>x[1]==='GET'));
 }finally{global.fetch=orig;}
});
test('authenticated server gates editor and APIs; invalid callback and CSRF are rejected',async()=>{
 const oldEnv=Object.fromEntries(Object.keys(fakeEnv).map(k=>[k,process.env[k]]));Object.assign(process.env,fakeEnv);
 const server=createServer(handler);await new Promise(r=>server.listen(0,'127.0.0.1',r));
 const send=(path,opts={})=>new Promise((resolve,reject)=>{
   const body=opts.body?JSON.stringify(opts.body):undefined;
   const req=request({host:'127.0.0.1',port:server.address().port,path,method:opts.method||'GET',headers:{host:'studio.example.com',...(body?{'Content-Type':'application/json','Content-Length':Buffer.byteLength(body)}:{}),...opts.headers}},res=>{let text='';res.on('data',c=>text+=c);res.on('end',()=>resolve({status:res.statusCode,headers:res.headers,text}));});req.on('error',reject);req.end(body);
 });
 try{
   const home=await send('/');assert.equal(home.status,200);assert.match(home.text,/Sign in with GitHub/);assert.doesNotMatch(home.text,/id="fields"/);
   const data=await send('/api/content');assert.equal(data.status,401);assert.equal(data.headers['cache-control'],'no-store, private, max-age=0');
   assert.equal((await send('/studio.js')).status,401);
   const login=await send('/api/auth/login');assert.equal(login.status,302);const loc=new URL(login.headers.location);assert.equal(loc.searchParams.get('code_challenge_method'),'S256');assert.ok(loc.searchParams.get('state'));assert.match(login.headers['set-cookie'][0],/HttpOnly; Secure; SameSite=Lax/);
   const bad=await send('/api/auth/callback/github?state=wrong&code=fake',{headers:{cookie:login.headers['set-cookie'][0].split(';')[0]}});assert.equal(bad.status,302);assert.equal(bad.headers.location,'/?error=login');
   assert.equal((await send('/api/publish',{method:'POST',headers:{cookie:sign(),origin:'https://evil.test','x-csrf-token':session.csrf},body:{data:base}})).status,403);
   const valid=await send('/api/preview',{method:'POST',headers:{cookie:sign(),origin,'x-csrf-token':session.csrf},body:{data:base}});assert.equal(valid.status,200);assert.match(JSON.parse(valid.text).html,/<!doctype html>/);
   const dashboard=await send('/',{headers:{cookie:sign()}});assert.match(dashboard.text,/id="fields"/);
   const out=await send('/api/logout',{method:'POST',headers:{cookie:sign(),origin,'x-csrf-token':session.csrf},body:{}});assert.equal(out.status,200);assert.match(out.headers['set-cookie'][0],/Max-Age=0/);
 }finally{await new Promise(r=>server.close(r));for(const [k,v] of Object.entries(oldEnv)){if(v===undefined)delete process.env[k];else process.env[k]=v;}}
});
test('publishing performs one fast-forward commit and only writes referenced approved assets',async()=>{
 const orig=global.fetch;const requests=[];let ref=sha;
 const tree='c'.repeat(40),blob='d'.repeat(40),newTree='e'.repeat(40);
 const d=validatePortfolio(base,origin);
 const uploadPath='assets/uploads/12345678-1234-1234-1234-123456789012.webp';
 d.profile.portrait=uploadPath;
 const extra='assets/uploads/12345678-1234-1234-1234-123456789013.webp';
 const staged={[uploadPath]:{content:'fake-validated-unit-test',mime:'image/webp'},[extra]:{content:'unused',mime:'image/webp'}};
 global.fetch=async(url,options)=>{
   const method=options.method,body=options.body?JSON.parse(options.body):null;
   requests.push({url,method,body});
   if(url.includes('/git/ref/heads/'))return Response.json({object:{sha:ref}});
   if(url.includes('/git/commits/')&&method==='GET')return Response.json({tree:{sha:tree}});
   if(url.includes('/git/trees/')&&method==='GET')return Response.json({tree:[{type:'blob',path:'assets/portrait.webp'},{type:'blob',path:'assets/avatar.webp'},{type:'blob',path:'assets/favicon.svg'}]});
   if(url.endsWith('/git/blobs'))return Response.json({sha:blob});
   if(url.endsWith('/git/trees'))return Response.json({sha:newTree});
   if(url.endsWith('/git/commits'))return Response.json({sha:next});
   if(url.includes('/git/refs/heads/')&&method==='PATCH'){ref=next;return Response.json({object:{sha:next}});}
   throw Error('unexpected mock request');
 };
 try{
  const result=await publishPortfolio('test',sha,d,staged);
  assert.equal(result.revision,next);assert.deepEqual(result.committedAssets,[uploadPath]);
  const patch=requests.filter(r=>r.method==='PATCH');assert.equal(patch.length,1);assert.equal(patch[0].body.force,false);
  const t=requests.find(r=>r.url.endsWith('/git/trees'));assert.deepEqual(t.body.tree.map(v=>v.path),['content/portfolio.json',uploadPath]);
  assert.equal(requests.filter(r=>r.url.endsWith('/git/blobs')).length,2);
 }finally{global.fetch=orig;}
});

test('hero layout and Lucide icon settings validate and render through the shared dashboard schema',()=>{
 const d=validatePortfolio(base,origin);
 assert.equal(d.profile.heroPortraitSize,'360');
 assert.equal(d.profile.heroPortraitPosition,'right');
 const initial=renderPortfolio(d);
 assert.match(initial,/<header class="hero position-right align-left"/);
 assert.match(initial,/<img class="hero-portrait shape-circle" src="assets\/portrait.webp"/);
 assert.match(initial,/<div class="hero-profile-caption"><strong>Example Person<\/strong>/);
 assert.match(initial,/<svg class="arrow icon-arrow"/);
 assert.match(initial,/<svg class="arrow icon-down"/);
 assert.match(initial,/<svg class="arrow icon-up"/);
 assert.doesNotMatch(initial,/[↗↑↓→←]/);
 Object.assign(d.profile,{heroPortraitPosition:'left',heroPortraitShape:'rounded',heroPortraitSize:'320',heroPortraitCrop:'55',heroCopyAlignment:'center',heroPortrait:'assets/avatar.webp',heroPortraitAlt:'Alternative photo',showIdentity:false,showRole:false});
 d.ui.heroActions[0].label='Custom CTA';d.ui.heroActions[0].icon='right';d.contact.links[0].icon='none';
 const edited=renderPortfolio(validatePortfolio(d,origin));
 assert.match(edited,/hero position-left align-center/);
 assert.match(edited,/--portrait-size:320px;--portrait-crop:55%/);
 assert.match(edited,/hero-portrait shape-rounded" src="assets\/avatar.webp" alt="Alternative photo"/);
 assert.match(edited,/Custom CTA <svg class="arrow icon-right"/);
 assert.doesNotMatch(edited,/<div class="hero-profile-caption">|<div class="pill">/);
 d.profile.showHeroPortrait=false;
 assert.match(renderPortfolio(validatePortfolio(d,origin)),/without-profile/);
 d.profile.showHero=false;
 assert.doesNotMatch(renderPortfolio(validatePortfolio(d,origin)),/<header class="hero/);
 d.profile.heroPortraitSize='9999';
 assert.throws(()=>validatePortfolio(d,origin),/not a supported option/);
});

// Production content should pass schema/render validation without requiring any particular
// name, section, layout, button label, or visibility setting.
test('current portfolio content passes schema validation and renders',()=>{
 const current=JSON.parse(readFileSync(new URL('../content/portfolio.json',import.meta.url),'utf8'));
 const data=validatePortfolio(current,origin);
 const html=renderPortfolio(data,{revision:sha});
 assert.match(html,/<!doctype html>/i);
 assert.ok(html.includes('name="portfolio-revision" content="'+sha+'"'));
});
