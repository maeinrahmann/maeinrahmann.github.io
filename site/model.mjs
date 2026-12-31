// Shared schema migration and UI defaults. Public content is data, never executable markup.
export function upgradePortfolio(input){
  const d=structuredClone(input);
  const p=d.profile, s=d.site, c=d.contact;
  p.portraitAlt ??= 'Portrait of '+(p.name||'the portfolio owner');
  p.avatarAlt ??= '';
  p.brandImage ??= '';
  p.showHero ??= true; p.showRole ??= true; p.showIdentity ??= true; p.showFocusAreas ??= true;
  p.showHeroPortrait ??= true;
  p.heroPortrait ??= ''; p.heroPortraitAlt ??= '';
  p.heroPortraitShape ??= 'circle'; p.heroPortraitSize ??= '360';
  p.heroPortraitPosition ??= 'right'; p.heroPortraitCrop ??= '30'; p.heroCopyAlignment ??= 'left';
  s.favicon ??= 'assets/favicon.svg';
  s.socialImage ??= p.portrait||'';
  s.searchName ??= ''; s.alternateNames ??= []; s.searchEmployer ??= '';
  s.googleSiteVerification ??= '';
  c.showEmail ??= true;
  c.visible ??= true;
  c.aboutLink ??= 'LinkedIn';
  c.callSubject ??= 'Call request';
  c.callBody ??= 'Hi '+(p.shortName||p.name||'') .split(' ')[0]+', I would like to arrange a call.';
  const u=d.ui??={};
  u.skipLabel ??= 'Skip to content';
  u.showNavigation ??= true; u.brandUrl ??= '#home'; u.brandAccent ??= '.'; u.navigationLabel ??= 'Main navigation'; u.menuOpenLabel ??= 'Open navigation'; u.menuCloseLabel ??= 'Close navigation';
  u.navContact ??= {label:'Contact',url:'#contact',mode:'link',visible:true};
  u.navButton ??= {label:'Let’s connect',url:'#contact',mode:'link',style:'solid',icon:'arrow',visible:true};
  u.heroActions ??= [
    {label:'Get in touch',url:'#contact',mode:'link',style:'solid',icon:'arrow',visible:true},
    {label:'Explore my work',url:'',mode:'section',style:'outline',icon:'down',visible:true},
    {label:'View CV',url:'',mode:'resume',style:'outline',icon:'arrow',visible:true}
  ];
  u.footerEmail ??= {label:'Email me',url:'',mode:'email',style:'solid',icon:'arrow',visible:true};
  u.backTop ??= {label:'Back to top',url:'#home',mode:'link',icon:'up',visible:true};
  if(u.backTop.label==='Back to top ↑') u.backTop.label='Back to top';
  u.backTop.icon ??= 'up';
  u.dock ??= {visible:true,title:'Speak to me',subtitle:'Email or request a call',ariaLabel:'Quick contact',actions:[
    {label:'Contact',ariaLabel:'Contact by email',url:'',mode:'email',style:'primary',icon:'email',visible:true},
    {label:'Request a call',ariaLabel:'Request a call by email',url:'',mode:'call',style:'outline',icon:'calendar',visible:true}
  ]};
  u.detailLinkLabel ??= 'View details';
  u.detailLinkIcon ??= 'arrow'; u.projectLinkIcon ??= 'arrow';
  u.projectLinkLabel ??= 'GitHub';
  return d;
}
