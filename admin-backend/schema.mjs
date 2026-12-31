import {safeHref,safeUrl} from '../site/render.mjs';
import {upgradePortfolio} from '../site/model.mjs';

const field=(key,label,type='text',extra={})=>({key,label,type,...extra});
const text=(key,label,extra={})=>field(key,label,'text',extra);
const area=(key,label,extra={})=>field(key,label,'textarea',extra);
const bool=(key,label)=>field(key,label,'boolean');
const url=(key,label,kind='href')=>field(key,label,'url',{kind});
const asset=(key,label,kind='image')=>field(key,label,'asset',{kind});
const select=(key,label,options)=>field(key,label,'select',{options});
const list=(key,label,fields,extra={})=>field(key,label,'list',{fields,...extra});
const strings=(key,label)=>field(key,label,'strings');
const group=(key,label,fields)=>field(key,label,'group',{fields});
const arrowOptions=['arrow','down','up','right','left','external','none'];
const actionFields=[text('label','Button label'),select('mode','Destination type',['link','email','call','resume','section']),url('url','Custom URL / page anchor'),select('style','Style',['solid','outline','primary']),select('icon','Icon',[...arrowOptions,'email','calendar']),bool('visible','Show button'),text('ariaLabel','Accessible label')];
const entryFields=[text('title','Title'),text('subtitle','Subtitle / date'),area('description','Description'),strings('tags','Tags'),asset('image','Image'),text('imageAlt','Image description'),select('art','Illustration',['','shipping','social','retail','approach']),url('url','Link'),text('linkLabel','Link label'),select('linkIcon','Link icon',arrowOptions),url('githubUrl','Project / GitHub link'),text('githubLabel','Project link label'),select('githubIcon','Project link icon',arrowOptions),bool('visible','Show entry')];
const sectionFields=[text('id','Section anchor',{kind:'id'}),select('type','Layout',['experience','skills','about','cards']),text('navLabel','Navigation label'),text('label','Small section heading'),area('heading','Main section heading'),bool('visible','Show section'),bool('navVisible','Show in navigation'),area('description','Section introduction'),strings('tags','Tags'),text('bioHeading','Biography heading'),strings('paragraphs','Biography paragraphs'),list('entries','Entries',entryFields,{max:30,itemLabel:'Entry'})];
export const categories=[
 {id:'profile',label:'Profile',description:'Manage your name, headline, introduction, photo, CV and areas of focus.',fields:[group('profile','Personal profile',[
   bool('showHero','Show hero section'),bool('showRole','Show role badge'),bool('showIdentity','Show name, location and education under portrait'),bool('showFocusAreas','Show areas of focus strip'),text('name','Full name'),text('shortName','Short name'),text('brand','Brand / logo text'),asset('brandImage','Logo image'),text('role','Professional role'),strings('headline','Hero headline lines'),area('introduction','Hero introduction'),text('location','Location'),text('educationSummary','Education summary'),asset('portrait','Profile / About portrait'),text('portraitAlt','Portrait alternative text'),bool('showHeroPortrait','Show large hero portrait'),asset('heroPortrait','Hero portrait override (blank uses profile portrait)'),text('heroPortraitAlt','Hero portrait alternative text'),select('heroPortraitShape','Hero portrait shape',['circle','rounded','square']),select('heroPortraitSize','Hero portrait maximum diameter (px)',['360','180','200','220','240','260','280','300','320','340','380','400','420','440']),select('heroPortraitPosition','Hero portrait side',['right','left']),select('heroPortraitCrop','Hero portrait vertical crop (%)',['30','0','5','10','15','20','25','35','40','45','50','55','60','65','70','75','80','85','90','95','100']),select('heroCopyAlignment','Hero text alignment',['left','center','right']),asset('avatar','Legacy avatar (not displayed in new hero)'),text('avatarAlt','Legacy avatar alternative text'),asset('resumeUrl','Resume / CV','document'),strings('focusAreas','Areas of focus')])]},
 {id:'sections',label:'Sections & Projects',description:'Add, rename, rearrange and hide sections, and manage their entries.',fields:[list('sections','Website sections',sectionFields,{max:16,itemLabel:'Section'})]},
 {id:'buttons',label:'Buttons & Navigation',description:'Edit the navigation, hero buttons, page anchors, footer buttons and floating contact dock.',fields:[group('ui','Navigation and buttons',[
   bool('showNavigation','Show navigation'),url('brandUrl','Brand link'),text('brandAccent','Brand suffix / accent'),text('navigationLabel','Navigation accessible label'),text('menuOpenLabel','Open menu label'),text('menuCloseLabel','Close menu label'),text('skipLabel','Skip-to-content label'),group('navContact','Mobile contact navigation link',actionFields),group('navButton','Navigation button',actionFields),list('heroActions','Hero buttons',actionFields,{max:6,itemLabel:'Button'}),group('footerEmail','Footer primary button',actionFields),group('backTop','Back to top link',actionFields),text('detailLinkLabel','Default entry link label'),select('detailLinkIcon','Default entry link icon',arrowOptions),text('projectLinkLabel','Default project link label'),select('projectLinkIcon','Default project link icon',arrowOptions),group('dock','Floating contact dock',[bool('visible','Show dock'),text('title','Dock title'),text('subtitle','Dock subtitle'),text('ariaLabel','Accessible dock label'),list('actions','Dock buttons',actionFields,{max:3,itemLabel:'Button'})])])]},
 {id:'contact',label:'Contact & Links',description:'Edit public contact details, footer message, social links and the request-a-call email.',fields:[group('contact','Contact content',[
   bool('visible','Show contact section'),text('label','Small contact heading'),text('heading','Contact headline'),text('subheading','Second headline'),area('description','Contact message'),text('email','Email address',{kind:'email'}),bool('showEmail','Display email address in footer'),text('aboutLink','Social link label used on profile card'),text('callSubject','Call request email subject'),area('callBody','Call request email body'),list('links','Social and contact links',[text('label','Link label'),url('url','Link URL'),select('icon','Link icon',arrowOptions),bool('visible','Show link')],{max:12,itemLabel:'Link'})])]},
 {id:'settings',label:'Site Settings',description:'Update search identity, page title, description, favicon, sharing image and footer copyright.',fields:[group('site','Site settings',[text('title','Page title'),area('description','Search description'),text('searchName','Full public name for search'),strings('alternateNames','Alternate public names (one per line)'),text('searchEmployer','Current employer for search (keep in sync with your public bio)'),text('googleSiteVerification','Google Search Console verification token (optional)',{kind:'googleVerification'}),asset('favicon','Favicon'),asset('socialImage','Social sharing image'),text('copyright','Footer copyright')])]}
];
const knownRoot=categories.flatMap(c=>c.fields);
export function validatePortfolio(raw, origin=''){
  if(!raw||typeof raw!=='object'||Array.isArray(raw)||raw.schemaVersion!==1) throw new Error('Unsupported portfolio format.');
  const allowed=['schemaVersion',...knownRoot.map(f=>f.key)];
  if(Object.keys(raw).some(k=>!allowed.includes(k))) throw new Error('Unsupported portfolio field.');
  if(JSON.stringify(raw).length>240000) throw new Error('Portfolio content is too large.');
  if(!raw.site||!raw.profile||!raw.contact||!Array.isArray(raw.sections)) throw new Error('Missing core portfolio fields.');
  let d;
  try{d=upgradePortfolio(raw)}catch{throw new Error('Invalid portfolio data.');}
  // Fixed deployment addresses cannot be changed via browser inputs.
  d.site.canonicalUrl='https://maeinrahmann.github.io/';
  d.site.adminUrl=origin||'';
  if(typeof d.profile.name!=='string'||!d.profile.name.trim()) throw new Error('A name is required.');
  if(typeof d.site.title!=='string'||!d.site.title.trim()) throw new Error('A site title is required.');
  validateGroup(d,knownRoot,'Portfolio',['schemaVersion']);
  const ids=d.sections.map(s=>s.id);
  if(ids.some(x=>!x||['home','contact','navlinks'].includes(x))||new Set(ids).size!==ids.length) throw new Error('Section anchors must be unique and cannot be home, contact or navlinks.');
  return d;
}
function validateGroup(obj,fields,path,extras=[]){
  if(!obj||typeof obj!=='object'||Array.isArray(obj)) throw new Error(path+' must be an object.');
  const keys=fields.map(f=>f.key);
  const allowed=[...keys,...extras,...(path==='Portfolio.Site settings'?['canonicalUrl','adminUrl']:[])];
  if(Object.keys(obj).some(k=>!allowed.includes(k))) throw new Error(path+' contains an unsupported field.');
  for(const f of fields){
    const v=obj[f.key];if(v===undefined) continue;
    const name=path+'.'+f.label;
    if(f.type==='group') validateGroup(v,f.fields,name);
    else if(f.type==='list'){
      if(!Array.isArray(v)||v.length>(f.max??30)) throw new Error(name+' has too many entries.');
      v.forEach((x,i)=>validateGroup(x,f.fields,name+' '+(i+1)));
    }else if(f.type==='strings'){
      if(!Array.isArray(v)||v.length>30||v.some(x=>typeof x!=='string'||x.length>2000)) throw new Error(name+' contains invalid text.');
    }else if(f.type==='boolean'){if(typeof v!=='boolean')throw new Error(name+' must be true or false.');}
    else{
      if(typeof v!=='string'||v.length>(f.type==='textarea'?4000:2048)) throw new Error(name+' is invalid or too long.');
      if(f.type==='select'&&!f.options.includes(v)) throw new Error(name+' is not a supported option.');
      if(f.kind==='id'&&!/^[a-z][a-z0-9-]{0,60}$/.test(v)) throw new Error(name+' needs a lowercase URL-friendly anchor.');
      if(f.kind==='googleVerification'&&v&&!/^[A-Za-z0-9_-]{1,256}$/.test(v)) throw new Error(name+' must be the verification token only, not the entire HTML tag.');
      if(f.kind==='email'&&v&&!/^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(v)) throw new Error(name+' must be a valid email.');
      if(f.type==='url'&&v&&!(f.kind==='https'?safeUrl(v):safeHref(v))) throw new Error(name+' must use a safe HTTPS, mailto, tel, asset or anchor URL.');
      if(f.type==='asset'&&v){if(!safeUrl(v,{asset:true}))throw new Error(name+' must be an HTTPS URL or public assets/ path.');if(v.startsWith('assets/')&&!(f.kind==='document'?/\.pdf$/i:/\.(webp|png|jpe?g|svg|ico)$/i).test(v))throw new Error(name+' has the wrong file type.');}
    }
  }
}

export function validateUploads(raw={}){
  if(!raw||typeof raw!=='object'||Array.isArray(raw)||Object.keys(raw).length>8)throw new Error('Too many staged assets.');
  let total=0;const out={};
  for(const [path,data] of Object.entries(raw)){
    if(!/^assets\/uploads\/[a-f0-9-]{36}\.(webp|png|jpg|pdf)$/.test(path)||typeof data!=='string'||data.length>1900000||!/^[A-Za-z0-9+/]+={0,2}$/.test(data))throw new Error('Invalid staged asset.');
    const buffer=Buffer.from(data,'base64');total+=buffer.length;
    const ext=path.split('.').pop(),head=buffer.subarray(0,16);
    const valid=ext==='webp'&&head.subarray(0,4).toString()==='RIFF'&&head.subarray(8,12).toString()==='WEBP'||ext==='png'&&head.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10]))||ext==='jpg'&&head[0]===255&&head[1]===216&&head[2]===255||ext==='pdf'&&head.subarray(0,5).toString()==='%PDF-';
    if(!valid||buffer.length<16||buffer.length>1200000||total>1800000)throw new Error('Unsupported asset type or upload size exceeded.');
    out[path]={content:data,mime:{webp:'image/webp',png:'image/png',jpg:'image/jpeg',pdf:'application/pdf'}[ext]};
  }
  return out;
}
export function referencedAssets(value,result=new Set()){
  if(typeof value==='string'&&/^assets\/[\w.-]+(?:\/[\w.-]+)*$/.test(value))result.add(value);
  else if(value&&typeof value==='object')for(const v of Object.values(value))referencedAssets(v,result);
  return result;
}
