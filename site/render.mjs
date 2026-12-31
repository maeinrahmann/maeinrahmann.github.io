import { readFileSync } from 'node:fs';
import { upgradePortfolio } from './model.mjs';

const esc = (s = '') => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const lines = s => esc(s).replaceAll('\n','<br>');
const safeId = s => /^[a-z][a-z0-9-]{0,60}$/.test(s ?? '') ? s : '';
export function safeUrl(value, { asset = false } = {}) {
  if (!value || typeof value !== 'string' || /[\x00-\x20\\]/.test(value)) return '';
  if(asset && /^assets\/[\w.-]+(?:\/[\w.-]+)*$/.test(value) && !value.split('/').some(x=>x==='..'||x==='.')) return value;
  try { const u = new URL(value); if(u.protocol === 'https:' && !u.username && !u.password) return u.href; } catch {}
  return '';
}
const emailLink = email => /^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(email || '') ? 'mailto:'+encodeURIComponent(email).replaceAll('%40','@') : '';
export function safeHref(value) {
  if(typeof value!=='string'||value.length>2048||/[\x00-\x20\\]/.test(value)) return '';
  if(/^#[a-z][a-z0-9-]{0,60}$/.test(value)) return value;
  if(/^mailto:[^<>\s]+$/i.test(value)||/^tel:[+0-9().-]{3,30}$/i.test(value)) return value;
  return safeUrl(value,{asset:true});
}
// Lucide arrow paths rendered inline, without a client library.
const arrowPaths = {
  arrow:'<path d="M7 7h10v10"/><path d="M7 17 17 7"/>',
  down:'<path d="M12 5v14"/><path d="m19 12-7 7-7-7"/>',
  up:'<path d="m5 12 7-7 7 7"/><path d="M12 19V5"/>',
  right:'<path d="M5 12h14"/><path d="m12 5 7 7-7 7"/>',
  left:'<path d="m12 19-7-7 7-7"/><path d="M19 12H5"/>',
  external:'<path d="M15 3h6v6"/><path d="M10 14 21 3"/><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/>'
};
const arrowIcon = (name='arrow') => Object.hasOwn(arrowPaths,name)
  ? '<svg class="arrow icon-'+name+'" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">'+arrowPaths[name]+'</svg>' : '';
const choice = (value, options, fallback) => options.includes(value) ? value : fallback;
const bounded = (value,min,max,fallback) => /^\d+$/.test(String(value)) ? Math.max(min,Math.min(max,Number(value))) : fallback;
const drawings = {
  shipping:'<path d="M20 105h200l-30 35H50z M55 105V65h45v40 M105 105V65h45v40 M155 105V65h45v40 M10 155q25 -15 50 0t50 0t50 0t50 0"/>',
  social:'<rect x="55" y="15" width="130" height="150" rx="18"/><path d="M75 110l30 -30 25 15 35 -45 M75 135h90 M105 30h30"/>',
  retail:'<rect x="35" y="45" width="170" height="110" rx="12"/><path d="M35 75h170 M60 105h50 M60 125h30 M155 110h25"/>'
};
const svg = art => drawings[art] ? '<div class="art '+art+'"><svg viewBox="0 0 240 180" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+drawings[art]+'</svg></div>' : '';
const glyph = name => '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+(name==='email'?'<rect x="2" y="4" width="20" height="16" rx="2"/><path d="m3 6 9 7 9-7"/>':'<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M7 2v5M17 2v5M3 9h18m-13 5 3 3 5-5"/>')+'</svg>';
const actionIcon = name => name==='email'||name==='calendar'?glyph(name):arrowIcon(name);
const entries = section => Array.isArray(section.entries) ? section.entries.filter(x=>x.visible!==false) : [];
const tags = a => a?.length ? '<div class="tags">'+a.map(x=>'<span>'+esc(x)+'</span>').join('')+'</div>' : '';
const links = a => (a||[]).filter(x=>x.visible!==false&&safeHref(x.url));
const outside = (link,cl='') => '<a class="'+cl+'" href="'+esc(safeHref(link.url))+'"'+(safeUrl(link.url)?' target="_blank" rel="noopener noreferrer"':'')+'>'+esc(link.label)+' '+arrowIcon(link.icon)+'</a>';
function renderSection(section, p, c, u, assetUrl){
  const list = entries(section);
  const extras = x => {
    const im=assetUrl(x.image), link=safeHref(x.url), gh=safeHref(x.githubUrl);
    return (im?'<img class="entry-image" src="'+esc(im)+'" alt="'+esc(x.imageAlt||x.title)+'" loading="lazy" decoding="async">':'')+
      tags(x.tags)+(link?'<p><a class="entry-link" href="'+esc(link.startsWith('assets/')?assetUrl(link):link)+'">'+esc(x.linkLabel||u.detailLinkLabel)+' '+arrowIcon(x.linkIcon??u.detailLinkIcon)+'</a></p>':'')+
      (gh?'<p><a class="entry-link" href="'+esc(gh)+'">'+esc(x.githubLabel||u.projectLinkLabel)+' '+arrowIcon(x.githubIcon??u.projectLinkIcon)+'</a></p>':'');
  };

  const block = '<div class="section-head"><div class="eyebrow">'+esc(section.label||section.navLabel)+'</div><h2>'+lines(section.heading)+'</h2></div>';
  let inner = '';
  if(section.type==='skills'){
    inner='<div class="skills-layout"><div><p>'+esc(section.description)+'</p>'+tags(section.tags)+'</div><div class="accordion">'+list.map((x,i)=>'<details '+(i===0?'open':'')+'><summary>'+esc(x.title)+'</summary>'+(x.subtitle?'<p class="meta">'+esc(x.subtitle)+'</p>':'')+'<p>'+lines(x.description)+'</p>'+extras(x)+'</details>').join('')+'</div></div>';
  } else if(section.type==='about'){
    const portrait = assetUrl(p.portrait);
    const primary = links(c.links).find(x=>x.label===c.aboutLink);
    inner='<div class="about"><div class="portrait">'+(portrait?'<img src="'+esc(portrait)+'" alt="'+esc(p.portraitAlt)+'" width="760" height="950" loading="lazy" decoding="async">':'')+'<div class="portrait-caption"><h3>'+esc(p.shortName||p.name)+'</h3><p>'+esc(p.role)+'</p>'+(primary?outside(primary):'')+'</div></div><div class="bio"><h3>'+esc(section.bioHeading)+'</h3>'+(section.paragraphs||[]).map(x=>'<p>'+lines(x)+'</p>').join('')+(section.description?'<p>'+lines(section.description)+'</p>':'')+tags(section.tags)+'<div class="history">'+list.map(x=>x.description||x.image||x.tags?.length||x.url||x.githubUrl?'<div class="history-entry"><div class="history-row"><strong>'+esc(x.title)+'</strong><small>'+esc(x.subtitle)+'</small></div>'+(x.description?'<p>'+lines(x.description)+'</p>':'')+extras(x)+'</div>':'<div><strong>'+esc(x.title)+'</strong><small>'+esc(x.subtitle)+'</small></div>').join('')+'</div></div></div>';
  } else {
    inner=(section.description?'<p class="section-note">'+lines(section.description)+'</p>':'')+'<div class="grid">'+list.map(x=>{
      if(x.art==='approach'&&!x.image) return '<article class="card approach"><div class="eyebrow">'+esc(x.subtitle)+'</div><h3>'+lines(x.title)+'</h3><p>'+lines(x.description)+'</p></article>';
      const im = assetUrl(x.image), link=safeHref(x.url), gh=safeHref(x.githubUrl);
      return '<article class="card">'+(im?'<img src="'+esc(im)+'" alt="'+esc(x.imageAlt||x.title)+'" loading="lazy" decoding="async">':svg(x.art))+'<div class="content">'+(x.subtitle?'<div class="meta">'+esc(x.subtitle)+'</div>':'')+'<h3>'+esc(x.title)+'</h3><p>'+lines(x.description)+'</p>'+tags(x.tags)+(link?'<p><a href="'+esc(link.startsWith('assets/')?assetUrl(link):link)+'" rel="noopener">'+esc(x.linkLabel||u.detailLinkLabel)+' '+arrowIcon(x.linkIcon??u.detailLinkIcon)+'</a></p>':'')+(gh?'<p><a href="'+esc(gh)+'" rel="noopener">'+esc(x.githubLabel||u.projectLinkLabel)+' '+arrowIcon(x.githubIcon??u.projectLinkIcon)+'</a></p>':'')+'</div></article>';
    }).join('')+'</div>'+tags(section.tags);
  }
  return '<section id="'+safeId(section.id)+'" class="'+(section.id==='education'?'education':'')+'">'+block+inner+'</section>';
}

// JSON-LD must be valid JSON without allowing any data to close the script element.
const scriptJson = value => JSON.stringify(value).replace(/[<>&\u2028\u2029]/g,c=>'\\u'+c.charCodeAt(0).toString(16).padStart(4,'0'));
function searchMetadata(s,p,c,sections,canonical,socialImage,opts){
  // Studio previews are never search landing pages or verification documents.
  if(opts.inlineAsset) return '<meta name="robots" content="noindex,nofollow">';
  const verification = /^[A-Za-z0-9_-]{1,256}$/.test(s.googleSiteVerification||'')
    ? '<meta name="google-site-verification" content="'+esc(s.googleSiteVerification)+'">' : '';
  const meta = '<meta name="robots" content="index,follow,max-image-preview:large">'+verification+
    '<meta property="og:site_name" content="'+esc(p.shortName||p.name)+'">'+
    '<meta name="twitter:card" content="summary"><meta name="twitter:title" content="'+esc(s.title)+'"><meta name="twitter:description" content="'+esc(s.description)+'">'+
    (socialImage?'<meta name="twitter:image" content="'+esc(socialImage)+'">':'');
  if(!canonical) return meta;
  const name=(s.searchName||p.shortName||p.name||'').trim();
  if(!name) return meta;
  const aliases=[...new Set((s.alternateNames||[]).map(x=>x.trim()).filter(x=>x&&x.toLowerCase()!==name.toLowerCase()))];
  const about=sections.find(x=>x.type==='about');
  const profilePhoto=p.showHero!==false&&p.showHeroPortrait!==false
    ? safeUrl(p.heroPortrait||p.portrait,{asset:true}) : about?safeUrl(p.portrait,{asset:true}):'';
  // Only link actual, visible profile URLs, never private contact details.
  const sameAs=[...new Set(links(c.links).filter(x=>c.visible!==false||(about&&x.label===c.aboutLink))
    .map(x=>safeUrl(x.url)).filter(Boolean).filter(x=>{
      const u=new URL(x);
      return (['linkedin.com','www.linkedin.com'].includes(u.hostname)&&/^\/in\/[^/]+\/?$/.test(u.pathname))
        || (u.hostname==='github.com'&&/^\/[^/]+\/?$/.test(u.pathname));
    }))];
  const id=canonical+'#person';
  const siteId=canonical+'#website';
  const person={'@type':'Person','@id':id,name,url:canonical,
    ...(aliases.length?{alternateName:aliases}:{}),
    ...(s.description?{description:s.description}:{}),
    ...(p.showHero!==false&&p.showRole!==false&&p.role?{jobTitle:p.role}:{}),
    ...(s.searchEmployer?.trim()?{worksFor:{'@type':'Organization',name:s.searchEmployer.trim()}}:{}),
    ...(profilePhoto?{image:new URL(profilePhoto,canonical).href}:{}),
    ...(sameAs.length?{sameAs}:{})};
  const graph=[
    {'@type':'WebSite','@id':siteId,url:canonical,name:p.shortName||name},
    {'@type':'ProfilePage','@id':canonical+'#profile',url:canonical,name:s.title,description:s.description,isPartOf:{'@id':siteId},mainEntity:{'@id':id}},
    person
  ];
  return meta+'<script type="application/ld+json">'+scriptJson({'@context':'https://schema.org','@graph':graph})+'</script>';
}

export function renderPortfolio(data, opts={}){
  data=upgradePortfolio(data);
  const {site:s,profile:p,contact:c,ui:u}=data;
  const sections = (data.sections||[]).filter(x=>x.visible!==false&&safeId(x.id));
  const assetUrl = value => {
    const url=safeUrl(value,{asset:true});
    return url && opts.inlineAsset && url.startsWith('assets/') ? opts.inlineAsset(url) : url;
  };
  const canonical=safeUrl(s.canonicalUrl), admin=safeUrl(s.adminUrl), mail=emailLink(c.email), resume=safeUrl(p.resumeUrl,{asset:true});
  const primarySection=sections.find(x=>x.type==='experience')||sections[0];
  const headline=p.headline||[];
  const second=headline.slice(1).join(' ');
  const secondFormatted=second.endsWith('.')?esc(second.slice(0,-1))+'<span class="hero-period">.</span>':esc(second);
  const css=opts.css ?? readFileSync(new URL('./styles.css',import.meta.url),'utf8');
  const js=opts.js ?? readFileSync(new URL('./main.js',import.meta.url),'utf8');
  const socialAsset=safeUrl(s.socialImage,{asset:true});
  const socialImage = socialAsset ? new URL(socialAsset,canonical||'https://maeinrahmann.github.io/').href : '';
  const contactLinks = links(c.links);
  const actionHref = a => {
    if(!a||a.visible===false) return '';
    if(a.mode==='email') return mail;
    if(a.mode==='call') return mail?mail+'?subject='+encodeURIComponent(c.callSubject)+'&body='+encodeURIComponent(c.callBody):'';
    if(a.mode==='resume') return resume;
    if(a.mode==='section') return primarySection?'#'+safeId(primarySection.id):'';
    return safeHref(a.url);
  };
  const action = (a, classes='btn') => {
    const href=actionHref(a); if(!href||!a.label) return '';
    const src=href.startsWith('assets/')?assetUrl(href):href;
    return '<a class="'+classes+(a.style==='outline'?' outline':'')+'" href="'+esc(src)+'">'+esc(a.label)+' '+actionIcon(a.icon)+'</a>';
  };
  const navContact=actionHref(u.navContact), back=actionHref(u.backTop);
  const dock = u.dock?.visible!==false?(u.dock.actions||[]).filter(a=>actionHref(a)&&a.label):[];
  const favicon=assetUrl(s.favicon)||assetUrl('assets/favicon.svg');
  const brandImage=assetUrl(p.brandImage);
  const portrait=p.showHeroPortrait!==false && assetUrl(p.heroPortrait||p.portrait);
  const hasProfile=Boolean(portrait || p.showIdentity!==false);
  const position=choice(p.heroPortraitPosition,['left','right'],'right');
  const alignment=choice(p.heroCopyAlignment,['left','center','right'],'left');
  const shape=choice(p.heroPortraitShape,['circle','rounded','square'],'circle');
  const size=bounded(p.heroPortraitSize,180,440,360);
  const crop=bounded(p.heroPortraitCrop,0,100,30);
  const heroMarkup = p.showHero===false ? '' :
    '<header class="hero position-'+position+' align-'+alignment+(hasProfile?'':' without-profile')+'" style="--portrait-size:'+size+'px;--portrait-crop:'+crop+'%">'+
    '<div class="hero-copy">'+(p.showRole!==false && p.role?'<div class="pill"><span class="dot" aria-hidden="true"></span>'+esc(p.role)+'</div>':'')+
    '<h1>'+esc(headline[0]||p.name)+(second?'<span>'+secondFormatted+'</span>':'')+'</h1>'+
    '<p class="hero-description">'+esc(p.introduction)+'</p><div class="hero-actions">'+(u.heroActions||[]).map(a=>action(a)).join('')+'</div></div>'+
    (hasProfile?'<div class="hero-profile">'+(portrait?'<img class="hero-portrait shape-'+shape+'" src="'+esc(portrait)+'" alt="'+esc(p.heroPortraitAlt||p.portraitAlt)+'" width="760" height="950" fetchpriority="high" decoding="async">':'')+
      (p.showIdentity!==false?'<div class="hero-profile-caption"><strong>'+esc(p.name)+'</strong><p>'+esc([p.location,p.educationSummary].filter(Boolean).join(' · '))+'</p></div>':'')+'</div>':'')+'</header>';


  return '<!doctype html>\n<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>'+esc(s.title)+'</title><meta name="description" content="'+esc(s.description)+'"><meta name="theme-color" content="#f8f8f6"><meta name="portfolio-admin" content="'+esc(admin)+'">'+(/^[a-f0-9]{40}$/.test(opts.revision||'')?'<meta name="portfolio-revision" content="'+opts.revision+'">':'')+''+(canonical?'<link rel="canonical" href="'+esc(canonical)+'"><meta property="og:url" content="'+esc(canonical)+'">':'')+'<meta property="og:type" content="website"><meta property="og:title" content="'+esc(s.title)+'"><meta property="og:description" content="'+esc(s.description)+'">'+(socialImage?'<meta property="og:image" content="'+esc(socialImage)+'">':'')+searchMetadata(s,p,c,sections,canonical,socialImage,opts)+'<link rel="icon" href="'+esc(favicon)+'"><style>'+css+'</style></head><body><a class="skip" href="#home">'+esc(u.skipLabel)+'</a>'+
  (u.showNavigation!==false?'<nav class="nav" aria-label="'+esc(u.navigationLabel)+'"><a class="brand" href="'+esc(safeHref(u.brandUrl)||'#home')+'" aria-label="'+esc(p.shortName)+' home">'+(brandImage?'<img class="brand-image" width="36" height="36" src="'+esc(brandImage)+'" alt="">':'')+esc(p.brand)+'<span>'+esc(u.brandAccent)+'</span></a><button class="menu-toggle" type="button" data-close-label="'+esc(u.menuCloseLabel)+'" data-open-label="'+esc(u.menuOpenLabel)+'" aria-label="'+esc(u.menuOpenLabel)+'" aria-expanded="false" aria-controls="navlinks">☰</button><div class="navlinks" id="navlinks">'+sections.filter(x=>x.navVisible!==false).map(x=>'<a href="#'+safeId(x.id)+'">'+esc(x.navLabel)+'</a>').join('')+(navContact?'<a class="mobile-contact" href="'+esc(navContact)+'">'+esc(u.navContact.label)+'</a>':'')+'</div>'+action(u.navButton)+'</nav>':'')+
  '<main id="home">'+heroMarkup+
  (p.showFocusAreas!==false&&(p.focusAreas||[]).length?'<div class="focus-strip" aria-label="Areas of focus">'+p.focusAreas.map(x=>'<span>'+esc(x)+'</span>').join('')+'</div>':'')+
  sections.map(x=>renderSection(x,p,c,u,assetUrl)).join('')+'</main>'+
  (c.visible!==false?'<footer class="footer" id="contact"><div class="eyebrow">'+esc(c.label)+'</div><h2><span>'+esc(c.heading)+'</span><br>'+esc(c.subheading)+'</h2><p>'+esc(c.description)+'</p><div class="footlinks">'+action(u.footerEmail)+contactLinks.map(x=>outside(x,'btn outline')).join('')+'</div>'+(mail&&c.showEmail!==false?'<a class="email-text" href="'+esc(mail)+'">'+esc(c.email)+'</a>':'')+'<div class="bottom"><span>'+esc(s.copyright)+'</span>'+(back?'<a href="'+esc(back)+'">'+esc(u.backTop.label)+' '+actionIcon(u.backTop.icon)+'</a>':'')+'</div></footer>':'')+
  (dock.length?'<aside class="contact-dock" aria-label="'+esc(u.dock.ariaLabel)+'"><div class="dock-title"><strong>'+esc(u.dock.title)+'</strong><small>'+esc(u.dock.subtitle)+'</small></div>'+dock.map(a=>'<a class="dock-action'+(a.style==='primary'?' primary':'')+'" aria-label="'+esc(a.ariaLabel||a.label)+'" href="'+esc(actionHref(a))+'">' +actionIcon(a.icon??'email')+'<span class="dock-label">'+esc(a.label)+'</span></a>').join('')+'</aside>':'')+
  '<script>'+js+'</script></body></html>';
}
