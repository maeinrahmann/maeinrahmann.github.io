import { readFileSync } from 'node:fs';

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
const arrow = '<span class="arrow" aria-hidden="true">↗</span>';
const drawings = {
  shipping:'<path d="M20 105h200l-30 35H50z M55 105V65h45v40 M105 105V65h45v40 M155 105V65h45v40 M10 155q25 -15 50 0t50 0t50 0t50 0"/>',
  social:'<rect x="55" y="15" width="130" height="150" rx="18"/><path d="M75 110l30 -30 25 15 35 -45 M75 135h90 M105 30h30"/>',
  retail:'<rect x="35" y="45" width="170" height="110" rx="12"/><path d="M35 75h170 M60 105h50 M60 125h30 M155 110h25"/>'
};
const svg = art => drawings[art] ? '<div class="art '+art+'"><svg viewBox="0 0 240 180" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+drawings[art]+'</svg></div>' : '';
const glyph = name => '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+(name==='email'?'<rect x="2" y="4" width="20" height="16" rx="2"/><path d="m3 6 9 7 9-7"/>':'<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M7 2v5M17 2v5M3 9h18m-13 5 3 3 5-5"/>')+'</svg>';
const entries = section => Array.isArray(section.entries) ? section.entries.filter(x=>x.visible!==false) : [];
const tags = a => a?.length ? '<div class="tags">'+a.map(x=>'<span>'+esc(x)+'</span>').join('')+'</div>' : '';
const links = a => (a||[]).filter(x=>x.visible!==false&&safeUrl(x.url));
const outside = (link,cl='') => '<a class="'+cl+'" href="'+esc(safeUrl(link.url))+'" target="_blank" rel="noopener noreferrer">'+esc(link.label)+' '+arrow+'</a>';
function renderSection(section, p, c, assetUrl){
  const list = entries(section);
  const block = '<div class="section-head"><div class="eyebrow">'+esc(section.label||section.navLabel)+'</div><h2>'+lines(section.heading)+'</h2></div>';
  let inner = '';
  if(section.type==='skills'){
    inner='<div class="skills-layout"><div><p>'+esc(section.description)+'</p>'+tags(section.tags)+'</div><div class="accordion">'+list.map((x,i)=>'<details '+(i===0?'open':'')+'><summary>'+esc(x.title)+'</summary><p>'+lines(x.description)+'</p></details>').join('')+'</div></div>';
  } else if(section.type==='about'){
    const portrait = assetUrl(p.portrait);
    const primary = links(c.links).find(x=>x.label==='LinkedIn');
    inner='<div class="about"><div class="portrait">'+(portrait?'<img src="'+esc(portrait)+'" alt="Portrait of '+esc(p.fullName||p.name)+'" width="760" height="950" loading="lazy" decoding="async">':'')+'<div class="portrait-caption"><h3>'+esc(p.shortName||p.name)+'</h3><p>'+esc(p.role)+'</p>'+(primary?outside(primary):'')+'</div></div><div class="bio"><h3>'+esc(section.bioHeading)+'</h3>'+(section.paragraphs||[]).map(x=>'<p>'+lines(x)+'</p>').join('')+'<div class="history">'+list.map(x=>'<div><strong>'+esc(x.title)+'</strong><small>'+esc(x.subtitle)+'</small></div>').join('')+'</div></div></div>';
  } else {
    inner=(section.description?'<p class="section-note">'+lines(section.description)+'</p>':'')+'<div class="grid">'+list.map(x=>{
      if(x.art==='approach') return '<article class="card approach"><div class="eyebrow">'+esc(x.subtitle)+'</div><h3>'+lines(x.title)+'</h3><p>'+lines(x.description)+'</p></article>';
      const im = assetUrl(x.image), link=safeUrl(x.url,{asset:true}), gh=safeUrl(x.githubUrl);
      return '<article class="card">'+(im?'<img src="'+esc(im)+'" alt="'+esc(x.imageAlt||x.title)+'" loading="lazy" decoding="async">':svg(x.art))+'<div class="content">'+(x.subtitle?'<div class="meta">'+esc(x.subtitle)+'</div>':'')+'<h3>'+esc(x.title)+'</h3><p>'+lines(x.description)+'</p>'+tags(x.tags)+(link?'<p><a href="'+esc(link)+'" rel="noopener">View details ↗</a></p>':'')+(gh?'<p><a href="'+esc(gh)+'" rel="noopener">GitHub ↗</a></p>':'')+'</div></article>';
    }).join('')+'</div>'+tags(section.tags);
  }
  return '<section id="'+safeId(section.id)+'" class="'+(section.id==='education'?'education':'')+'">'+block+inner+'</section>';
}
export function renderPortfolio(data, opts={}){
  const {site:s,profile:p,contact:c}=data;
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
  const socialImage = canonical && p.portrait?.startsWith('assets/') ? new URL(safeUrl(p.portrait,{asset:true}),canonical).href : '';
  const contactLinks = links(c.links);
  return '<!doctype html>\n<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>'+esc(s.title)+'</title><meta name="description" content="'+esc(s.description)+'"><meta name="theme-color" content="#f8f8f6"><meta name="portfolio-admin" content="'+esc(admin)+'">'+(canonical?'<link rel="canonical" href="'+esc(canonical)+'"><meta property="og:url" content="'+esc(canonical)+'">':'')+'<meta property="og:type" content="website"><meta property="og:title" content="'+esc(s.title)+'"><meta property="og:description" content="'+esc(s.description)+'">'+(socialImage?'<meta property="og:image" content="'+esc(socialImage)+'">':'')+'<link rel="icon" href="'+esc(assetUrl('assets/favicon.svg'))+'" type="image/svg+xml"><style>'+css+'</style></head><body><a class="skip" href="#home">Skip to content</a>'+
  '<nav class="nav" aria-label="Main navigation"><a class="brand" href="#home" aria-label="'+esc(p.shortName)+' home">'+esc(p.brand)+'<span>.</span></a><button class="menu-toggle" type="button" aria-label="Open navigation" aria-expanded="false" aria-controls="navlinks">☰</button><div class="navlinks" id="navlinks">'+sections.map(x=>'<a href="#'+safeId(x.id)+'">'+esc(x.navLabel)+'</a>').join('')+'<a class="mobile-contact" href="#contact">Contact</a></div><a class="btn" href="#contact">Let’s connect '+arrow+'</a></nav>'+
  '<main id="home"><header class="hero"><div class="pill"><span class="dot" aria-hidden="true"></span>'+esc(p.role)+'</div><h1>'+esc(headline[0]||p.name)+(second?'<span>'+secondFormatted+'</span>':'')+'</h1><p class="hero-description">'+esc(p.introduction)+'</p><div class="hero-actions"><a class="btn" href="#contact">Get in touch '+arrow+'</a>'+(primarySection?'<a class="btn outline" href="#'+safeId(primarySection.id)+'">Explore my work <span class="arrow" aria-hidden="true">↓</span></a>':'')+(resume?'<a class="btn outline" href="'+esc(resume)+'">View CV '+arrow+'</a>':'')+'</div><div class="intro">'+(assetUrl(p.avatar)?'<img src="'+esc(assetUrl(p.avatar))+'" alt="" width="44" height="44">':'')+'<div><strong>'+esc(p.name)+'</strong>'+esc([p.location,p.educationSummary].filter(Boolean).join(' · '))+'</div></div></header>'+
  ((p.focusAreas||[]).length?'<div class="focus-strip" aria-label="Areas of focus">'+p.focusAreas.map(x=>'<span>'+esc(x)+'</span>').join('')+'</div>':'')+
  sections.map(x=>renderSection(x,p,c,assetUrl)).join('')+'</main>'+
  '<footer class="footer" id="contact"><div class="eyebrow">'+esc(c.label)+'</div><h2><span>'+esc(c.heading)+'</span><br>'+esc(c.subheading)+'</h2><p>'+esc(c.description)+'</p><div class="footlinks">'+(mail?'<a class="btn" href="'+esc(mail)+'">Email me '+arrow+'</a>':'')+contactLinks.map(x=>outside(x,'btn outline')).join('')+'</div>'+(mail?'<a class="email-text" href="'+esc(mail)+'">'+esc(c.email)+'</a>':'')+'<div class="bottom"><span>'+esc(s.copyright)+'</span><a href="#home">Back to top ↑</a></div></footer>'+
  (mail?'<aside class="contact-dock" aria-label="Quick contact"><div class="dock-title"><strong>Speak to me</strong><small>Email or request a call</small></div><a class="dock-action primary" aria-label="Contact by email" href="'+esc(mail)+'">'+glyph('email')+'<span class="dock-label">Contact</span></a><a class="dock-action" aria-label="Request a call by email" href="'+esc(mail+'?subject=Call%20request&body=Hi%20Maein%2C%20I%20would%20like%20to%20arrange%20a%20call.')+'">'+glyph('calendar')+'<span class="dock-label">Request a call</span></a></aside>':'')+
  '<script>'+js+'</script></body></html>';
}
