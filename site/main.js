(() => {
  'use strict';
  document.documentElement.classList.add('js');
  const toggle = document.querySelector('.menu-toggle');
  const links = document.querySelector('.navlinks');
  const setMenu = open => {
    if(!links||!toggle)return;
    links.classList.toggle('open', open);
    toggle.setAttribute('aria-expanded', String(open));
    toggle.setAttribute('aria-label', open ? toggle.dataset.closeLabel : toggle.dataset.openLabel);
  };
  toggle?.addEventListener('click', () => setMenu(toggle.getAttribute('aria-expanded') !== 'true'));
  links?.addEventListener('click', e => { if(e.target.closest('a')) setMenu(false); });
  document.addEventListener('keydown', e => { if(e.key === 'Escape' && toggle?.getAttribute('aria-expanded') === 'true') { setMenu(false); toggle.focus(); } });
  document.addEventListener('click', e => { if(!e.target.closest('.nav')) setMenu(false); });
  const dock = document.querySelector('.contact-dock');
  let pending = false;
  const updateDock = () => { dock?.classList.toggle('scrolled', scrollY > (dock.classList.contains('scrolled') ? 64 : 100)); pending=false; };
  addEventListener('scroll', () => { if(!pending) { pending=true; requestAnimationFrame(updateDock); } }, {passive:true});
  updateDock();
  if(new URLSearchParams(location.search).has('edit')){
    const target = document.querySelector('meta[name="portfolio-admin"]').content;
    if(target && /^https:\/\//i.test(target)){location.replace(target);return;}
    const note = document.createElement('div');
    note.className='admin-notice';note.setAttribute('role','status');
    note.textContent='Portfolio Studio is not connected yet. The public site is still available. Return after the private dashboard is configured.';
    (document.querySelector('.hero')||document.querySelector('main')).prepend(note);
  }
})();
