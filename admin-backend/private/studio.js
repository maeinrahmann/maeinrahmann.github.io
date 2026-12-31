(() => {
'use strict';
const $=id=>document.getElementById(id);
const DRAFT='portfolio-studio-draft-v1',CHECKPOINT='portfolio-studio-checkpoint-v1';
let baseline='',published=null,data=null,uploads={},csrf='',categories=[],assets=[],active='profile',dirty=false,stale=false,busy=false,previewTimer,sequence=0,previewMode='desktop';
let serverOrigin=location.origin;
const expandedItems=new WeakMap();
const panelStates=new Map();
const categoryLabels={profile:'Profile',sections:'Website content',buttons:'Buttons & menu',contact:'Contact & links',settings:'Site settings',drafts:'Backups',analytics:'Analytics'};
const categoryDescriptions={profile:'Update the information and photo visitors see first.',sections:'Choose a section to edit its content or add an entry.',buttons:'Manage your website navigation and action buttons.',contact:'Update contact information and social links.',settings:'Manage search information and other website settings.'};
const status=(text,kind='')=>{$('status').textContent=text;$('status').parentElement.className='status-wrap '+kind;};
const alert=message=>{$('alert').hidden=!message;$('alert').textContent=message||'';};
const el=(tag,cls,text)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text!==undefined)n.textContent=text;return n;};
const button=(text,fn,cls='secondary')=>{const b=el('button',cls,text);b.type='button';b.addEventListener('click',fn);return b;};
const get=(key)=>{try{return JSON.parse(localStorage.getItem(key)||'null')}catch{return null}};
const set=(key,value)=>{try{localStorage.setItem(key,JSON.stringify(value));return true}catch{status('Draft is in this tab only — export a backup','error');return false}};
const clear=key=>{try{localStorage.removeItem(key)}catch{}};
const draft=()=>({schema:1,revision:baseline,data,uploads,savedAt:new Date().toISOString()});
function updatePublish(){$('publish').disabled=!data||busy||stale||!dirty;}
function edited(){
  dirty=true;const saved=set(DRAFT,draft());
  if(saved)status(stale?'Conflict — review before publishing':'Draft saved · not published',stale?'error':'');
  updatePublish();schedulePreview();
}
async function api(path,opts={}){
  const r=await fetch(path,{...opts,headers:{...(opts.body?{'Content-Type':'application/json','X-CSRF-Token':csrf}:{}),...opts.headers},cache:'no-store'});
  const v=await r.json().catch(()=>({error:'Unexpected response.'}));
  if(!r.ok){if(r.status===401){status('Session expired — sign in again','error');alert('Your local draft is preserved. Refresh this page and sign in again.');}
    const error=new Error(v.error||'Request failed.');error.status=r.status;throw error;}
  return v;
}
function schedulePreview(){clearTimeout(previewTimer);previewTimer=setTimeout(updatePreview,600);}
async function updatePreview(){
  if(!data)return;
  const id=++sequence;$('previewStatus').textContent='Updating draft preview…';
  try{
    const p=await api('/api/preview',{method:'POST',body:JSON.stringify({data,uploads})});
    if(id!==sequence)return;
    $('frame').srcdoc=p.html;$('previewStatus').textContent='Draft preview';
  }catch(e){if(id===sequence)$('previewStatus').textContent=e.message;}
}
function newItem(fields,kind){
  const obj={};
  for(const f of fields){
    if(f.type==='boolean')obj[f.key]=true;
    else if(f.type==='list'||f.type==='strings')obj[f.key]=[];
    else if(f.type==='select')obj[f.key]=f.options[0];
    else if(f.type==='group')obj[f.key]=newItem(f.fields);
    else obj[f.key]='';
  }
  if(kind==='Section'){obj.id='section-'+Date.now().toString(36);obj.type='cards';obj.heading='New section';obj.navLabel='New section';obj.label='New section';}
  if(kind==='Entry')obj.title='New entry';
  if(kind==='Button'){obj.label='New button';obj.mode='link';obj.url='#contact';}
  if(kind==='Link')obj.label='New link';
  return obj;
}
function disclosure(title,description,body,key,open=false,advanced=false){
  const card=el('details',advanced?'advanced-panel':'form-group editor-panel');
  card._studioPanel=key;card.open=panelStates.has(key)?panelStates.get(key):open;
  const summary=el('summary','panel-summary'),heading=el('div','panel-heading');
  heading.append(el('strong','',title));if(description)heading.append(el('small','',description));
  summary.append(heading);card.append(summary,body);card.addEventListener('toggle',()=>panelStates.set(key,card.open));return card;
}
function fieldSet(fields,obj){const body=el('div','group-body');fields.forEach(f=>body.append(renderField(f,obj)));return body;}
function renderGrouped(root,group,obj,blocks){
  if(!obj[group.key]||typeof obj[group.key]!=='object'||Array.isArray(obj[group.key]))obj[group.key]={};
  const model=obj[group.key],used=new Set();
  for(const [title,description,keys,open] of blocks){const fields=keys.map(key=>group.fields.find(f=>f.key===key)).filter(Boolean);fields.forEach(f=>used.add(f.key));if(fields.length)root.append(disclosure(title,description,fieldSet(fields,model),active+':'+title,open));}
  const rest=group.fields.filter(f=>!used.has(f.key));if(rest.length)root.append(disclosure('Advanced settings','Optional display and accessibility controls',fieldSet(rest,model),active+':advanced',false,true));
}
function itemFields(f,item){
  const basicKeys={Section:['heading','navLabel','description','visible','navVisible','entries','bioHeading','paragraphs','tags'],Entry:['title','subtitle','description','tags','image','url','githubUrl','visible'],Button:['label','mode','url','visible'],Link:['label','url','visible']};
  const keys=basicKeys[f.itemLabel];if(!keys)return fieldSet(f.fields,item);
  let basic=keys.map(key=>f.fields.find(x=>x.key===key)).filter(Boolean);
  if(f.itemLabel==='Section'){
    if(item.type==='about')basic=basic.filter(x=>x.key!=='tags');
    else if(item.type==='skills')basic=basic.filter(x=>!['bioHeading','paragraphs'].includes(x.key));
    else basic=basic.filter(x=>!['bioHeading','paragraphs','tags'].includes(x.key));
  }
  const advanced=f.fields.filter(x=>!basic.includes(x)),wrap=el('div','item-fields');
  basic.forEach(x=>wrap.append(renderField(x,item)));
  if(advanced.length){const panel=el('details','advanced-panel');panel.append(el('summary','panel-summary','More options'),fieldSet(advanced,item));wrap.append(panel);}
  return wrap;
}
function fieldGroup(f,obj,top=false){
  const g=el(top?'div':'details',top?'form-group':'subgroup');g.append(el(top?'div':'summary','group-head',f.label));
  const body=el('div','group-body');
  if(!obj[f.key]||typeof obj[f.key]!=='object'||Array.isArray(obj[f.key]))obj[f.key]={};
  f.fields.forEach(x=>body.append(renderField(x,obj[f.key])));g.append(body);return g;
}
function fieldLabel(w,text,control){const label=el('label','',text);control.id='field-'+Math.random().toString(36).slice(2);label.htmlFor=control.id;w.append(label,control);}
function renderField(f,obj){
  const wrap=el('div','field');
  if(f.type==='group')return fieldGroup(f,obj);
  if(f.type==='list'){
    if(!Array.isArray(obj[f.key]))obj[f.key]=[];
    const arr=obj[f.key], head=el('div','array-title');head.append(el('span','field-title',f.label));head.append(button('Add '+(f.itemLabel||'item'),()=>{if(arr.length>=(f.max||30)){alert('This list is full.');return;}const fresh=newItem(f.fields,f.itemLabel);arr.push(fresh);expandedItems.set(fresh,true);edited();renderEditor();},'secondary'));wrap.append(head);
    const list=el('div','repeat-list');
    if(!arr.length)list.append(el('small','hint','No items yet.'));
    arr.forEach((item,i)=>{
      const details=el('details','entry'),title=()=>item.title||item.navLabel||item.label||item.heading||(f.itemLabel||'Item')+' '+(i+1);
      const summary=el('summary'),name=el('span','entry-name',title()),visibility=el('small','entry-visibility',item.visible===false?'Hidden':'');summary.append(name,visibility);details.append(summary);
      details._studioItem=item;details.open=expandedItems.get(item)??false;details.addEventListener('toggle',()=>expandedItems.set(item,details.open));
      const body=el('div','entry-body');const tools=el('div','entry-tools');
      const move=delta=>{const next=i+delta;if(next<0||next>=arr.length)return;[arr[i],arr[next]]=[arr[next],arr[i]];edited();renderEditor();};
      const up=button('Up',()=>move(-1));up.disabled=i===0;const down=button('Down',()=>move(1));down.disabled=i===arr.length-1;
      tools.append(up,down,button('Duplicate',()=>{if(arr.length>=(f.max||30))return;const copy=structuredClone(item);if(f.itemLabel==='Section')copy.id=item.id+'-'+Date.now().toString(36);arr.splice(i+1,0,copy);expandedItems.set(copy,true);edited();renderEditor();}),button('Remove',()=>{if(confirm('Remove this '+(f.itemLabel||'item').toLowerCase()+' from the draft?')){arr.splice(i,1);edited();renderEditor();}},'quiet danger'));
      body.append(itemFields(f,item),tools);body.addEventListener('input',()=>{name.textContent=title();visibility.textContent=item.visible===false?'Hidden':'';});details.append(body);list.append(details);
    });wrap.append(list);return wrap;
  }
  if(f.type==='boolean'){
    const lab=el('label','check-row'),check=el('input');check.type='checkbox';check.checked=obj[f.key]!==false;check.addEventListener('change',()=>{obj[f.key]=check.checked;edited()});lab.append(check,document.createTextNode(f.label));wrap.append(lab);return wrap;
  }
  if(f.type==='asset'){
    const input=el('input');input.type='text';input.value=obj[f.key]||'';input.placeholder='assets/image.webp or https://…';input.addEventListener('input',()=>{obj[f.key]=input.value;edited()});fieldLabel(wrap,f.label,input);
    const row=el('div','asset-row'),picker=el('select','asset-select');picker.setAttribute('aria-label','Choose an existing public asset');const start=el('option','', 'Choose an existing asset…');start.value='';picker.append(start);
    [...new Set([...assets,...Object.keys(uploads)])].filter(x=>f.kind==='document'?/\.(pdf)$/i.test(x):/\.(svg|png|jpg|jpeg|webp|ico)$/i.test(x)).forEach(x=>{const o=el('option','',x);o.value=x;picker.append(o)});
    picker.addEventListener('change',()=>{if(picker.value){obj[f.key]=picker.value;input.value=picker.value;edited();}});row.append(picker);
    const file=el('input');file.type='file';file.accept=f.kind==='document'?'application/pdf,.pdf':'image/png,image/jpeg,image/webp';file.hidden=true;file.addEventListener('change',async()=>{if(!file.files?.[0])return;try{status('Optimizing and staging upload…');const path=await stageFile(file.files[0],f.kind);obj[f.key]=path;input.value=path;edited();renderEditor();alert('');}catch(e){alert(e.message);status('Upload not staged','error');}finally{file.value='';}});
    row.append(button('Upload '+(f.kind==='document'?'PDF':'image'),()=>file.click()),button('Remove',()=>{obj[f.key]='';input.value='';edited();},'quiet danger'),file);
    wrap.append(row,el('small','hint','New uploads are saved in the local draft until you publish. Existing assets are never deleted automatically.'));
    return wrap;
  }
  let input;
  if(f.type==='select'){
    input=el('select');for(const option of f.options){const o=el('option','',option||'None');o.value=option;input.append(o)}input.value=obj[f.key]??f.options[0];
  }else if(f.type==='textarea'||f.type==='strings'){
    input=el('textarea');input.rows=f.type==='strings'?4:3;input.value=f.type==='strings'?(obj[f.key]||[]).join('\n'):obj[f.key]||'';input.maxLength=f.type==='strings'?40000:4000;
  }else{input=el('input');input.type=f.kind==='email'?'email':'text';input.value=obj[f.key]??'';input.maxLength=2048;if(f.type==='url')input.placeholder='https://… or #section';}
  fieldLabel(wrap,f.label,input);
  if(f.type==='strings')wrap.append(el('small','hint','One item per line.'));
  if(f.type==='url')wrap.append(el('small','hint',f.kind==='https'?'Use a trusted HTTPS address.':'Use HTTPS, a page anchor such as #contact, mailto:, tel:, or a public asset path.'));
  input.addEventListener('input',()=>{obj[f.key]=f.type==='strings'?input.value.split('\n').map(v=>v.trim()).filter(Boolean):input.value;edited();});
  return wrap;
}
function stageFile(file,kind){
  return new Promise(async(resolve,reject)=>{try{
    let blob=file,ext='pdf';
    if(kind==='document'){if(file.type!=='application/pdf'||file.size>1200000)throw Error('Choose a PDF under 1.2 MB.');}
    else{
      if(!['image/jpeg','image/png','image/webp'].includes(file.type)||file.size>15000000)throw Error('Choose a JPEG, PNG or WebP image under 15 MB.');
      const image=await createImageBitmap(file);const scale=Math.min(1,1400/Math.max(image.width,image.height));const canvas=el('canvas');canvas.width=Math.max(1,Math.round(image.width*scale));canvas.height=Math.max(1,Math.round(image.height*scale));canvas.getContext('2d').drawImage(image,0,0,canvas.width,canvas.height);image.close();
      blob=await new Promise(r=>canvas.toBlob(r,'image/webp',.82));if(!blob||blob.type!=='image/webp'||blob.size>1200000)throw Error('Could not optimize image to the upload limit. Use a smaller image.');ext='webp';
    }
    const raw=new Uint8Array(await blob.arrayBuffer());let content='';for(let i=0;i<raw.length;i+=16384)content+=String.fromCharCode(...raw.subarray(i,i+16384));content=btoa(content);
    const total=Object.values(uploads).reduce((n,s)=>n+s.length*3/4,0)+blob.size;
    if(total>1800000||Object.keys(uploads).length>=8)throw Error('The draft upload limit is reached. Remove unused staged assets in Drafts & Backup or publish first.');
    const path='assets/uploads/'+crypto.randomUUID()+'.'+ext;uploads[path]=content;resolve(path);
  }catch(e){reject(e)}})
}
function exportDraft(){const blob=new Blob([JSON.stringify(draft(),null,2)],{type:'application/json'}),url=URL.createObjectURL(blob);const a=el('a');a.href=url;a.download='portfolio-studio-backup.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)}
function card(title,description,actions){const c=el('div','action-card');c.append(el('h2','',title),el('p','',description));const row=el('div','backup-actions');actions.forEach(a=>row.append(a));c.append(row);return c;}
function backupPanel(){
  const wrap=el('div');
  wrap.append(card('Draft backup','Export a JSON backup, including unpublished staged assets. Keep this file private.',[button('Export backup',exportDraft),button('Import backup',()=>$('backupInput').click())]));
  wrap.append(card('Local checkpoint','Save a recoverable draft snapshot in this browser, then restore it when needed.',[button('Save checkpoint',()=>{if(set(CHECKPOINT,draft()))alert('Checkpoint saved.');}),button('Restore checkpoint',()=>{const cp=get(CHECKPOINT);if(!cp){alert('There is no checkpoint yet.');return;}if(confirm('Restore the saved checkpoint and replace the current draft?')){data=cp.data;uploads=cp.uploads||{};stale=cp.revision!==baseline;edited();renderEditor();}})]));
  wrap.append(card('Reload from GitHub',stale?'The repository changed. Export your draft, reload the published version, and import the draft for review before publishing.':'Discard local unpublished changes and reload the latest repository version.',[button('Discard & reload',()=>{if(confirm('Discard the current draft and reload the published version?')){clear(DRAFT);load(false);}},'quiet danger')]));
  wrap.append(card('Staged uploads',Object.keys(uploads).length+' staged assets. Removing unreferenced staged files frees local storage.',[button('Remove unused staged assets',()=>{let refs=JSON.stringify(data);for(const p of Object.keys(uploads))if(!refs.includes(p))delete uploads[p];edited();renderEditor();})]));
  return wrap;
}
function renderEditor(){
  if(!data)return;
  // Retain open panels while adding, moving, deleting or uploading entries.
  for(const details of $('fields').querySelectorAll('details')){if(details._studioItem)expandedItems.set(details._studioItem,details.open);if(details._studioPanel)panelStates.set(details._studioPanel,details.open);}
  const root=$('fields');root.replaceChildren();alert(stale?'The repository changed since this draft was saved. Export your draft, reload from GitHub, and import it for review. Publishing is disabled.':'');
  for(const b of $('categories').querySelectorAll('button')){const is=b.dataset.category===active;b.classList.toggle('selected',is);b.setAttribute('aria-current',is?'page':'false');}
  if(active==='drafts'){$('sectionTitle').textContent='Drafts & Backup';$('sectionDescription').textContent='Protect unpublished edits before committing them.';root.append(backupPanel());return;}
  if(active==='analytics'){$('sectionTitle').textContent='Analytics';$('sectionDescription').textContent='Google Search Console is not connected.';root.append(card('No analytics connected','Search performance will appear here when you authorize your Search Console property. No metrics are simulated.',[button('Open Search Console',()=>window.open('https://search.google.com/search-console/','_blank','noopener'))]));return;}
  const c=categories.find(x=>x.id===active);if(!c)return;
  $('sectionTitle').textContent=categoryLabels[c.id]||c.label;$('sectionDescription').textContent=categoryDescriptions[c.id]||c.description;
  const groups={
    profile:[
      ['Personal information','Name, role and introduction',['name','role','headline','introduction','location','educationSummary'],true],
      ['Photo & CV','Upload or replace your portrait and resume',['portrait','heroPortrait','resumeUrl'],false],
      ['Areas of focus','Skills and interests shown on your homepage',['focusAreas'],false],
      ['Brand & layout','Logo, hero photo placement and visibility',['shortName','brand','brandImage','showHero','showHeroPortrait','heroPortraitShape','heroPortraitSize','heroPortraitPosition','heroPortraitCrop','heroCopyAlignment'],false]
    ],
    buttons:[
      ['Homepage buttons','Edit the main buttons on your hero section',['heroActions'],true],
      ['Header & navigation','Manage your menu and navigation action',['showNavigation','navButton','navContact','brandUrl'],false],
      ['Footer & contact dock','Manage the footer actions and floating contact buttons',['footerEmail','backTop','dock'],false]
    ],
    contact:[
      ['Contact information','Manage your public email and contact message',['heading','subheading','description','email','visible','showEmail'],true],
      ['Social links','Edit your GitHub, LinkedIn and other links',['links'],false],
      ['Call request','Customize the message sent by your call button',['callSubject','callBody'],false]
    ],
    settings:[
      ['Search & sharing','Control how your website appears in search and links',['title','description','favicon','socialImage'],true],
      ['Search identity','Help search engines recognize your name variations and employer',['searchName','alternateNames','searchEmployer'],false],
      ['Google Search Console','Optional website ownership verification',['googleSiteVerification'],false],
      ['Footer','Update the copyright text',['copyright'],false]
    ]
  };
  if(groups[active]&&c.fields[0]?.type==='group'){renderGrouped(root,c.fields[0],data,groups[active]);return;}
  c.fields.forEach(f=>{if(f.type==='group')root.append(fieldGroup(f,data,true));else{const g=el('div','form-group');const body=el('div','group-body');body.append(renderField(f,data));g.append(body);root.append(g);}});
}
function buildNav(){const nav=$('categories');nav.replaceChildren();const selectCategory=c=>{active=c.id;renderEditor();if(phoneScreen.matches){mobileSidebarVisible=false;applyLayout();$('sectionTitle').setAttribute('tabindex','-1');$('sectionTitle').focus({preventScroll:true});}window.scrollTo({top:0,behavior:'auto'});};
  for(const c of [...categories,{id:'drafts',label:'Drafts & Backup'},{id:'analytics',label:'Analytics'}]){
    if(c.id==='settings')nav.append(el('span','nav-divider','Manage'));
    const b=button(categoryLabels[c.id]||c.label,()=>selectCategory(c),'nav-item');b.dataset.category=c.id;nav.append(b);
  }
}
async function load(restore=true){
  busy=true;updatePublish();status('Loading portfolio…');alert('');
  try{
    const p=await api('/api/content');csrf=p.csrf;published=structuredClone(p.data);data=structuredClone(p.data);baseline=p.revision;assets=p.assets;categories=p.categories;$('owner').textContent=p.owner;uploads={};stale=false;dirty=false;
    const saved=restore?get(DRAFT):null;
    if(saved?.data&&saved.schema===1){data=saved.data;uploads=saved.uploads||{};stale=saved.revision!==baseline;dirty=true;}
    if(!saved&&data.site.adminUrl!==serverOrigin){dirty=true;set(DRAFT,draft());}
    buildNav();renderEditor();status(stale?'Stale draft — review needed':dirty?'Restored local draft':'Up to date',stale?'error':dirty?'':'saved');schedulePreview();
  }catch(e){alert(e.message);status('Could not load portfolio','error');}
  finally{busy=false;updatePublish();}
}
$('backupInput').addEventListener('change',async()=>{
  const file=$('backupInput').files?.[0];if(!file)return;
  try{if(file.size>3000000)throw Error('Backup is too large.');const b=JSON.parse(await file.text());const candidate=b.data||b;if(candidate.schemaVersion!==1)throw Error('This is not a supported portfolio backup.');const newUploads=b.uploads||{};
   await api('/api/preview',{method:'POST',body:JSON.stringify({data:candidate,uploads:newUploads})});
   if(!confirm('Import this backup into your current draft? It will not publish until you explicitly confirm publishing.'))return;
   data=candidate;uploads=newUploads;stale=false;edited();renderEditor();alert('Backup imported into the current revision. Review the draft before publishing.');
  }catch(e){alert(e.message)}finally{$('backupInput').value=''}
});
$('publish').addEventListener('click',async()=>{
  if(!data||stale||busy||!dirty)return;
  if(!confirm('Publish these changes to your PUBLIC GitHub portfolio? The edited content and referenced uploads will be visible to anyone and retained in Git history.'))return;
  busy=true;updatePublish();$('fields').inert=true;$('categories').inert=true;$('signout').disabled=true;status('Publishing to GitHub…');alert('');
  try{
    const r=await api('/api/publish',{method:'POST',body:JSON.stringify({data,uploads,revision:baseline})});
    baseline=r.revision;assets=[...new Set([...assets,...(r.committedAssets||[])])];uploads={};data.site.adminUrl=serverOrigin;published=structuredClone(data);dirty=false;stale=false;clear(DRAFT);status('Commit saved — Pages deploying','saved');renderEditor();
    pollDeployment(r.revision);
  }catch(e){if(e.status===409)stale=true;set(DRAFT,draft());alert(e.message);status('Publish not confirmed — draft saved','error');}
  finally{busy=false;$('fields').inert=false;$('categories').inert=false;$('signout').disabled=false;updatePublish();}
});
async function pollDeployment(commit){
  for(let i=0;i<25;i++){
    try{const r=await api('/api/status?commit='+encodeURIComponent(commit));if(r.status==='live'){if(!dirty)status('Published and verified live','saved');return;}if(r.status==='failed'){alert('GitHub accepted the commit, but Pages deployment failed. Check GitHub Actions.');if(!dirty)status('Deployment failed','error');return;}if(r.status==='deployed'&&!dirty)status('Pages deployed — verifying live site','saved');}
    catch(e){if(e.status===401)return;}
    await new Promise(r=>setTimeout(r,10000));
  }
  if(!dirty)status('Commit saved — check Pages status','saved');
}
$('signout').addEventListener('click',async()=>{if(!csrf){location.reload();return;}try{await api('/api/logout',{method:'POST',body:'{}'});location.replace('/');}catch(e){alert(e.message);}});
// Keep layout preferences separate from content drafts and publishing.
const LAYOUT='portfolio-studio-layout-v1',wideScreen=window.matchMedia('(min-width: 1024px)'),phoneScreen=window.matchMedia('(max-width: 660px)');
const layoutPrefs=get(LAYOUT)||{};
let sidebarVisible=layoutPrefs.sidebar!==false,mobileSidebarVisible=false,dockedPreviewVisible=layoutPrefs.preview!==false,fullPreviewVisible=false;
const workspace=document.querySelector('.workspace'),pane=$('previewPane'),topbar=document.querySelector('.topbar'),editor=document.querySelector('.editor'),sidebar=$('studioSidebar');
function saveLayout(){try{localStorage.setItem(LAYOUT,JSON.stringify({sidebar:sidebarVisible,preview:dockedPreviewVisible}));}catch{}}
function applyLayout(){
  const showSidebar=phoneScreen.matches?mobileSidebarVisible:sidebarVisible;
  const docked=wideScreen.matches&&dockedPreviewVisible;
  const showPreview=docked||fullPreviewVisible;
  workspace.classList.toggle('sidebar-collapsed',!showSidebar);
  workspace.classList.toggle('preview-docked',docked);
  $('sidebarToggle').setAttribute('aria-expanded',String(showSidebar));
  $('sidebarToggle').setAttribute('aria-label',showSidebar?'Hide navigation':'Show navigation');
  $('sidebarToggle').title=showSidebar?'Hide navigation':'Show navigation';
  $('previewOpen').setAttribute('aria-expanded',String(showPreview));
  $('previewToggleLabel').textContent=showPreview?'Hide preview':'Show preview';
  pane.classList.toggle('full',fullPreviewVisible);
  topbar.inert=fullPreviewVisible;editor.inert=fullPreviewVisible;sidebar.inert=fullPreviewVisible;
  document.body.classList.toggle('preview-open',fullPreviewVisible);
  if(fullPreviewVisible){pane.setAttribute('role','dialog');pane.setAttribute('aria-modal','true');pane.setAttribute('aria-label','Website preview');}
  else{pane.removeAttribute('role');pane.removeAttribute('aria-modal');pane.setAttribute('aria-label','Website preview');}
  $('closePreview').textContent=fullPreviewVisible?(docked?'Exit full screen':'Close'):'Hide';
  $('closePreview').setAttribute('aria-label',fullPreviewVisible?(docked?'Exit full screen':'Close preview'):'Hide preview');
  requestAnimationFrame(resizePreview);
}
function toggleSidebar(){
  if(phoneScreen.matches)mobileSidebarVisible=!mobileSidebarVisible;
  else{sidebarVisible=!sidebarVisible;saveLayout();}
  applyLayout();
}
function openFullPreview(){fullPreviewVisible=true;applyLayout();$('closePreview').focus();updatePreview();}
function closePreview(){
  if(fullPreviewVisible){
    fullPreviewVisible=false;applyLayout();
    (wideScreen.matches&&dockedPreviewVisible?$('expandPreview'):$('previewOpen')).focus();
  }else{
    dockedPreviewVisible=false;saveLayout();applyLayout();$('previewOpen').focus();
  }
}
$('sidebarToggle').addEventListener('click',toggleSidebar);
$('previewOpen').addEventListener('click',()=>{
  if(!wideScreen.matches){openFullPreview();return;}
  dockedPreviewVisible=!dockedPreviewVisible;saveLayout();applyLayout();if(dockedPreviewVisible)updatePreview();
});
$('expandPreview').addEventListener('click',openFullPreview);
$('closePreview').addEventListener('click',closePreview);
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&fullPreviewVisible){e.preventDefault();closePreview();}});
wideScreen.addEventListener('change',applyLayout);phoneScreen.addEventListener('change',applyLayout);
$('refreshPreview').addEventListener('click',updatePreview);
function resizePreview(){const wrap=$('frameWrap');const w=wrap.clientWidth;if(w>0)wrap.style.setProperty('--desktop-scale',String(Math.max(.05,Math.min(1,(w-30)/1100))));}
new ResizeObserver(resizePreview).observe($('frameWrap'));
function mode(m){previewMode=m;$('frameWrap').className='frame-wrap '+m;for(const key of ['desktop','mobile']){const b=$(key+'View');b.classList.toggle('selected',m===key);b.setAttribute('aria-pressed',String(m===key));}resizePreview();}
$('desktopView').addEventListener('click',()=>mode('desktop'));$('mobileView').addEventListener('click',()=>mode('mobile'));
mode('desktop');applyLayout();load();
})();
