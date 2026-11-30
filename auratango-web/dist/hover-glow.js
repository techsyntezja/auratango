// Soft light follows the pointer only over editorial imagery and cards.
(() => {
 const fine = matchMedia('(hover:hover) and (pointer:fine)');
 const reduced = matchMedia('(prefers-reduced-motion:reduce)');
 const layer = document.createElement('div'); layer.className = 'aura-hover-glow'; layer.setAttribute('aria-hidden','true');
 document.body.append(layer);
 // Include the whole public canvas, including class details, schedules and empty cream space.
 const headerSelector = '.header .logo,.header .nav-user,.header .nav-links a,.header .reading-trigger,.header .nav-actions select,.header .language-trigger';
 const selector = '#main,.studio-visits,.footer,.finder-card,.modal:has(.finder-popup),' + headerSelector;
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
  const finderTarget = event.target.closest('.modal:has(.finder-popup),.finder-card');
  if (!enabled() || event.pointerType !== 'mouse' || (!finderTarget && document.querySelector('dialog[open],#modal-root .modal')) || (!headerTarget && !finderTarget && /^#\/(book|member|studio|login|confirmation)(\/|$)/.test(location.hash))) { stop(); return; }
  const next = event.target.closest(selector);
  if (!next || (!finderTarget && next.closest('.modal'))) { stop(); return; }
  const modal = finderTarget?.closest('.modal');
  const host = modal || document.body;
  if (layer.parentElement !== host) { host.append(layer); target=null; }
  layer.style.position = modal ? 'absolute' : 'fixed';
  layer.classList.toggle('is-wine', !event.target.closest(darkSurface));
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
