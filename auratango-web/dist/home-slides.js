// Homepage only: switch panels in place, preserving all existing content and forms.
(() => {
 let currentMain, dispose = () => {};
 function setup() {
  const main = document.getElementById('main');
  if (main === currentMain) return;
  dispose(); currentMain = main;
  if (!main || !['', '#/'].includes(location.hash)) return;
  const panels = [...main.children].filter(el => el.tagName === 'SECTION' && !el.hidden);
  panels.push(...document.querySelectorAll('#app > section:not([hidden])'));
  const footer = document.querySelector('#app > footer');
  if (panels.length < 2) return;
  // The compact footer follows the final section rather than filling a slide.
  const finalPanel = panels.at(-1);
  if (footer) finalPanel.append(footer);
  const controller = new AbortController(), signal = controller.signal;
  const nav = document.createElement('nav'); nav.className = 'home-slide-dots';
  nav.setAttribute('aria-label', ({pl:'Sekcje strony',ru:'Разделы страницы',uk:'Розділи сторінки'})[document.documentElement.lang] || 'Page sections');
  let active = 0, lockedUntil = 0, wheelTotal = 0, lastWheel = 0;
  const reduced = () => matchMedia('(prefers-reduced-motion:reduce)').matches || document.documentElement.dataset.motion === 'reduced';
  function show(index, focus = false) {
   index = Math.max(0, Math.min(index, panels.length - 1));
   if (index === active && panels[index].classList.contains('slide-active')) return;
   const previous = panels[active];
   const direction = index > active ? 1 : -1;
   if (previous.contains(document.activeElement)) document.activeElement.blur();
   active = index; lockedUntil = performance.now() + (reduced() ? 150 : 900);
   document.body.classList.toggle('home-hero-menu', active === 0);
   panels.forEach((panel, i) => {
    panel.style.setProperty('--slide-direction', String(direction));
    panel.classList.toggle('slide-before', i < active);
    panel.classList.toggle('slide-active', i === active); panel.inert = i !== active;
    panel.setAttribute('aria-hidden', String(i !== active));
    buttons[i].setAttribute('aria-current', i === active ? 'step' : 'false');
   });
   const panel = panels[active];
   panel.classList.add('section-arrived');
   panel.querySelectorAll('.reveal,.editorial-reveal').forEach(el => el.classList.add('visible','motion-shown'));
   if (focus) { panel.tabIndex = -1; panel.focus({preventScroll:true}); }
  }
  const buttons = panels.map((panel, i) => {
   panel.classList.add('home-slide');
   const button = document.createElement('button'); button.type = 'button';
   const heading = panel.querySelector('h1,h2,h3')?.textContent.trim() || 'AuraTango';
   button.setAttribute('aria-label', `${i + 1}. ${heading}`); button.title = heading;
   button.addEventListener('click', () => show(i), {signal}); nav.append(button); return button;
  });
  // Keep slide state for wheel, swipe and keyboard navigation without a side-dot rail.
  document.body.classList.add('home-slide-mode');
  const size = () => document.body.style.setProperty('--slide-top', `${Math.ceil(document.querySelector('.header')?.getBoundingClientRect().bottom || 0)}px`);
  size(); const resize = new ResizeObserver(size); const header = document.querySelector('.header'); if (header) resize.observe(header);
  function blocked(event) { return !!document.querySelector('dialog[open],#modal-root .modal') || !!event.target.closest('input,textarea,select,[contenteditable=true],.home-slide-dots,.mobile-nav'); }
  function canScroll(target, direction) {
   for (let el = target; el && el !== document.body; el = el.parentElement) {
    if (el.scrollHeight > el.clientHeight + 2 && /auto|scroll/.test(getComputedStyle(el).overflowY)) {
     if (direction > 0 ? el.scrollTop + el.clientHeight < el.scrollHeight - 2 : el.scrollTop > 2) return el;
    }
   }
   return false;
  }
  window.addEventListener('wheel', event => {
   if (blocked(event) || event.ctrlKey || Math.abs(event.deltaX) > Math.abs(event.deltaY)) return;
   // Keep native scrolling inside tall panels. At their edge the next gesture
   // can advance immediately, without a timer that extends with every event.
   if(canScroll(event.target,Math.sign(event.deltaY))){wheelTotal=0;return;}
   event.preventDefault(); const now = performance.now();
   if (now - lastWheel > 180) wheelTotal = 0; lastWheel = now;
   if (now < lockedUntil) { wheelTotal = 0; return; }
   wheelTotal += event.deltaY * (event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? innerHeight : 1);
   if (Math.abs(wheelTotal) > 45) { show(active + Math.sign(wheelTotal)); wheelTotal = 0; }
  }, {passive:false,signal});
  main.addEventListener('toggle',event=>{
   if(!event.target.matches('.package-accordion[open]'))return;
   requestAnimationFrame(()=>{
    const panel=panels[active],summary=event.target.querySelector('summary');
    if(!panel?.contains(summary))return;
    const top=summary.getBoundingClientRect().top-panel.getBoundingClientRect().top;
    if(top<16||top>panel.clientHeight*.45)panel.scrollTo({top:Math.max(0,panel.scrollTop+top-24),behavior:reduced()?'instant':'smooth'});
   });
  },{capture:true,signal});
  window.addEventListener('keydown', event => {
   if (blocked(event) || event.target.closest('button,a,summary') || event.altKey || event.ctrlKey || event.metaKey) return;
   const direction = ['ArrowDown','PageDown',' '].includes(event.key) ? 1 : ['ArrowUp','PageUp'].includes(event.key) ? -1 : 0;
   if (direction && !canScroll(panels[active], direction)) { event.preventDefault(); show(active + direction, true); }
  }, {signal});
  let touch;
  window.addEventListener('touchstart', event => { if (!blocked(event) && event.touches.length === 1) touch = {x:event.touches[0].clientX,y:event.touches[0].clientY,target:event.target}; else touch = null; }, {passive:true,signal});
  window.addEventListener('touchend', event => {
   if (!touch || !event.changedTouches.length) return;
   const dx = touch.x-event.changedTouches[0].clientX, dy = touch.y-event.changedTouches[0].clientY;
   if (Math.abs(dy)>65 && Math.abs(dy)>Math.abs(dx)*1.4 && !canScroll(touch.target, Math.sign(dy)) && performance.now()>lockedUntil) show(active+Math.sign(dy));
   touch = null;
  }, {passive:true,signal});
  show(0);
  dispose = () => {
   if (footer && finalPanel.isConnected) finalPanel.after(footer);
   controller.abort(); resize.disconnect(); nav.remove(); document.body.classList.remove('home-slide-mode','home-hero-menu'); document.body.style.removeProperty('--slide-top');
   panels.forEach(panel => { panel.classList.remove('home-slide','slide-active','slide-before'); panel.style.removeProperty('--slide-direction'); panel.inert=false; panel.removeAttribute('aria-hidden'); });
  };
 }
 new MutationObserver(setup).observe(document.getElementById('app'), {childList:true}); setup();
})();
