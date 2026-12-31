import {OWNER_ID,REPO,BRANCH,LIVE_SITE} from './security.mjs';
import {referencedAssets} from './schema.mjs';
const root='/repos/'+REPO;
const shaOK=x=>typeof x==='string'&&/^[a-f0-9]{40}$/.test(x);
export class ServiceError extends Error{constructor(status,message){super(message);this.status=status;}}
export async function github(token,endpoint,method='GET',body){
  let r;try{
    r=await fetch('https://api.github.com'+endpoint,{method,headers:{Authorization:'Bearer '+token,Accept:'application/vnd.github+json','X-GitHub-Api-Version':'2022-11-28','User-Agent':'Portfolio-Studio',...(body?{'Content-Type':'application/json'}:{})},body:body?JSON.stringify(body):undefined,signal:AbortSignal.timeout(12000)});
  }catch{throw new ServiceError(503,'GitHub is temporarily unavailable. Your draft is safe.');}
  if(!r.ok){
    if(r.status===401)throw new ServiceError(401,'GitHub authorization expired. Sign in again.');
    if(r.status===403)throw new ServiceError(403,'GitHub denied this request. Check the OAuth permissions.');
    if(r.status===409||r.status===422)throw new ServiceError(409,'GitHub rejected the change. Reload and review the latest revision.');
    if(r.status===404)throw new ServiceError(404,'The repository or requested content was not found.');
    throw new ServiceError(502,'GitHub returned an unexpected error.');
  }
  return r.json();
}
export async function verifyOwner(token){
  const who=await github(token,'/user');
  if(who.id!==OWNER_ID)throw new ServiceError(403,'This GitHub account is not authorized.');
  const repo=await github(token,root);
  if(repo.owner?.id!==OWNER_ID||repo.full_name!==REPO||repo.permissions?.push!==true)
    throw new ServiceError(403,'The connected GitHub account does not have permission to publish this portfolio.');
  return {id:who.id,login:who.login};
}
export async function currentRevision(token){
  const ref=await github(token,root+'/git/ref/heads/'+BRANCH);
  if(!shaOK(ref.object?.sha))throw new ServiceError(502,'Unable to read the repository revision.');
  return ref.object.sha;
}
async function contentAt(token,rev){
  const content=await github(token,root+'/contents/content/portfolio.json?ref='+rev);
  if(content.encoding!=='base64'||!shaOK(content.sha)||content.size>240000)throw new ServiceError(502,'Portfolio content has an unexpected format.');
  let data;try{data=JSON.parse(Buffer.from(content.content,'base64').toString('utf8'));}catch{throw new ServiceError(502,'Portfolio content could not be parsed.');}
  return {data,blob:content.sha};
}
async function treeAt(token,rev){
  const commit=await github(token,root+'/git/commits/'+rev);
  const tree=await github(token,root+'/git/trees/'+commit.tree.sha+'?recursive=1');
  if(tree.truncated)throw new ServiceError(502,'The repository is too large for safe asset validation.');
  return {sha:commit.tree.sha,assets:tree.tree.filter(x=>x.type==='blob'&&/^assets\/[\w.-]+(?:\/[\w.-]+)*$/.test(x.path)).map(x=>x.path)};
}
export async function loadPortfolio(token){
  const revision=await currentRevision(token);
  const [{data,blob},tree]=await Promise.all([contentAt(token,revision),treeAt(token,revision)]);
  return {data,revision,blob,assets:tree.assets};
}
export async function publishPortfolio(token,revision,data,uploads){
  if(!shaOK(revision))throw new ServiceError(400,'Invalid or missing baseline revision.');
  const head=await currentRevision(token);
  if(head!==revision)throw new ServiceError(409,'The repository changed since this editor loaded. Export your draft, reload, then review and reapply changes.');
  const tree=await treeAt(token,head);
  const paths=referencedAssets(data);
  const existing=new Set(tree.assets), selected=Object.entries(uploads).filter(([p])=>paths.has(p));
  for(const p of paths)if(!existing.has(p)&&!uploads[p])throw new ServiceError(400,'An asset referenced in the portfolio is missing: '+p);
  for(const [p] of selected)if(existing.has(p))throw new ServiceError(409,'A staged asset already exists; re-upload it with a fresh filename.');
  const payload=Buffer.from(JSON.stringify(data,null,2)+'\n').toString('base64');
  const content=await github(token,root+'/git/blobs','POST',{content:payload,encoding:'base64'});
  const newEntries=[{path:'content/portfolio.json',mode:'100644',type:'blob',sha:content.sha}];
  for(const [path,v] of selected){
    const blob=await github(token,root+'/git/blobs','POST',{content:v.content,encoding:'base64'});
    newEntries.push({path,mode:'100644',type:'blob',sha:blob.sha});
  }
  const newTree=await github(token,root+'/git/trees','POST',{base_tree:tree.sha,tree:newEntries});
  const commit=await github(token,root+'/git/commits','POST',{message:'Update portfolio content from Portfolio Studio',tree:newTree.sha,parents:[head]});
  if(await currentRevision(token)!==head)throw new ServiceError(409,'The repository changed during publication. No ref update was made.');
  try{await github(token,root+'/git/refs/heads/'+BRANCH,'PATCH',{sha:commit.sha,force:false});}
  catch(error){
    // A request may time out after GitHub accepted it. Reconcile, never retry automatically.
    try{if(await currentRevision(token)===commit.sha)return {revision:commit.sha,blob:content.sha,committedAssets:selected.map(([p])=>p)};}catch{}
    throw new ServiceError(error.status===409?409:503,'The commit could not be confirmed. Reload the repository before trying again; your draft is preserved.');
  }
  return {revision:commit.sha,blob:content.sha,committedAssets:selected.map(([p])=>p)};
}
export async function deploymentStatus(token,rev){
  if(!shaOK(rev))throw new ServiceError(400,'Invalid revision.');
  const p=await github(token,root+'/actions/runs?head_sha='+rev+'&event=push&per_page=5');
  const run=p.workflow_runs?.find(x=>x.path==='.github/workflows/pages.yml'||x.name==='Build and deploy portfolio');
  if(!run)return {status:'pending'};
  const result={status:run.status==='completed'?(run.conclusion==='success'?'deployed':'failed'):'pending',url:run.html_url};
  if(result.status==='deployed'){
    try{
      const page=await fetch(LIVE_SITE+'?revision='+rev,{cache:'no-store',signal:AbortSignal.timeout(7000)});
      const html=await page.text();
      if(page.ok&&html.includes('name="portfolio-revision" content="'+rev+'"'))result.status='live';
    }catch{}
  }
  return result;
}
