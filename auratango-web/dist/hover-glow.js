// Soft light follows the pointer only over editorial imagery and cards.
(() => {
 const fine = matchMedia('(hover:hover) and (pointer:fine)');
 const reduced = matchMedia('(prefers-reduced-motion:reduce)');
 const layer = document.createElement('div'); layer.className = 'aura-hover-glow'; layer.setAttribute('aria-hidden','true');
 document.body.append(layer);
 // Include the whole public canvas, including class details, schedules and empty cream space.
 const headerSelector = '.header .logo,.header .nav-user,.header .nav-links a,.header .reading-trigger,.header .nav-actions select,.header .language-trigger';
 const selector = '#main,.home-package-strip,.studio-visits,.footer,.finder-card,.modal,' + headerSelector;
 const darkSurface = '.path-image,.essay-image,.event-art,.card-photo,.finder-photo,.finder-card img,.hero-film-tile,.story-photo,.detail-hero,.rouge-hero,.studio-visit-card,.page-head,.footer,.cinema-feature,.mini-cinema';
 let target = null, frame = 0, x = 0, y = 0, aimX = 0, aimY = 0;
 const enabled = () => fine.matches && !reduced.matches && document.documentElement.dataset.motion !== 'reduced';
 function stop() { target=null; layer.classList.remove('is-active'); cancelAnimationFrame(frame); frame=0; }
 function tick() {
  if (!target?.isConnected || !enabled()) { stop(); return; }
  x += (aimX-x)*.12; y += (aimY-y)*.12;
  layer.style.transform = `translate3d(${x}px,${y}px,0)`;
  frame = Math.abs(aimX-x)+Math.abs(aimY-y) > .2 ? requestAnimationFrame(tick) : 0;
 }
 document.addEventListener('pointermove', event => {
  const headerTarget = event.target.closest(headerSelector);
  const finderTarget = event.target.closest('.modal:has(.finder-popup),.finder-card,body.public-wine-theme #modal-root .modal');
  if (!enabled() || event.pointerType !== 'mouse' || !document.body.classList.contains('public-wine-theme') || (!finderTarget && document.querySelector('dialog[open],#modal-root .modal'))) { stop(); return; }
  const next = event.target.closest(selector);
  if (!next || (!finderTarget && next.closest('.modal'))) { stop(); return; }
  const modal = finderTarget?.closest('.modal');
  const host = modal || document.body;
  if (layer.parentElement !== host) { host.append(layer); target=null; }
  layer.style.position = modal ? 'absolute' : 'fixed';
  layer.classList.toggle('is-wine', !document.body.classList.contains('public-wine-theme') && !event.target.closest(darkSurface));
  layer.classList.toggle('is-header', !!headerTarget);
  const bounds = modal?.getBoundingClientRect();
  aimX=event.clientX-(bounds?.left||0)+(modal?.scrollLeft||0);
  aimY=event.clientY-(bounds?.top||0)+(modal?.scrollTop||0);
  if (!target) { x=aimX; y=aimY; }
  target=next; layer.classList.add('is-active');
  if (!frame) frame=requestAnimationFrame(tick);
 }, {passive:true});
 document.documentElement.addEventListener('pointerleave', stop);
 document.addEventListener('pointerdown', stop, {passive:true});
 document.addEventListener('scroll', stop, {passive:true,capture:true});
 window.addEventListener('blur', stop); window.addEventListener('hashchange', stop);
 fine.addEventListener('change',stop); reduced.addEventListener('change',stop);
 new MutationObserver(stop).observe(document.documentElement,{attributes:true,attributeFilter:['data-motion']});
})();

// A small glossy pill brightens before the pointer reaches a menu link.
(() => {
 const fine = matchMedia('(hover:hover) and (pointer:fine)');
 let links = [];
 const clear = () => { links.forEach(link => { link.style.removeProperty('--menu-light'); link.classList.remove('menu-near'); }); links=[]; };
 document.addEventListener('pointermove', event => {
  if (!fine.matches || event.pointerType !== 'mouse' || document.querySelector('#modal-root .modal,dialog[open]')) { clear(); return; }
  links = [...document.querySelectorAll('.header .nav-links a,.header .reading-trigger,.header select.language-trigger,.header .nav-user')];
  links.forEach(link => {
   const rect=link.getBoundingClientRect();
   const dx=Math.max(rect.left-event.clientX,0,event.clientX-rect.right);
   const dy=Math.max(rect.top-event.clientY,0,event.clientY-rect.bottom);
   const distance=Math.hypot(dx,dy);
   link.style.setProperty('--menu-light', Math.max(0,1-distance/48).toFixed(3));
   link.style.setProperty('--menu-x', `${event.clientX-rect.left}px`);
   link.style.setProperty('--menu-y', `${event.clientY-rect.top}px`);
   link.classList.toggle('menu-near',distance<18);
  });
 },{passive:true});
 document.documentElement.addEventListener('pointerleave',clear);
 window.addEventListener('blur',clear);
 window.addEventListener('hashchange',clear);
 document.addEventListener('scroll',clear,{passive:true,capture:true});
 fine.addEventListener('change',clear);
})();
