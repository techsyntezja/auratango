// Match navigation contrast to the visible public page heading.
(() => {
 let queued=false;
 function update(){
  queued=false;
  const admin=/^#\/(backstage|dashboard|studio|admin)(\/|$)/.test(('#'+location.pathname))||/^\/(backstage|dashboard|admin)(\/|$)/.test(location.pathname);
  document.body.classList.toggle('public-wine-theme',!admin);
  document.body.classList.toggle('ladies-class-page',('#'+location.pathname).split('?')[0]==='#/class/ladies');
  document.body.classList.toggle('first-visit-page',('#'+location.pathname).split('?')[0]==='#/guide');
  const head=document.querySelector('#main>.page-head'),header=document.querySelector('.header');
  const hero=document.querySelector('#main>.rouge-hero');
  document.body.classList.toggle('home-page-flow',!!hero);
  document.body.style.setProperty('--header-height',`${header?.offsetHeight||84}px`);
  document.body.classList.toggle('home-hero-menu',!!hero&&hero.getBoundingClientRect().bottom>(header?.getBoundingClientRect().bottom||0)+12);
  const excluded=/^#\/(member|studio|login|enrol|book|checkout|payment|receipt|request|invitation|confirmation)(\/|$)/.test(('#'+location.pathname));
  const dark=!excluded&&!!head&&head.getBoundingClientRect().bottom>(header?.getBoundingClientRect().bottom||0)+12;
  document.body.classList.toggle('page-menu-wine',dark);
 }
 const schedule=()=>{if(!queued){queued=true;requestAnimationFrame(update);}};
 new MutationObserver(schedule).observe(document.getElementById('app'),{childList:true});
 window.addEventListener('scroll',schedule,{passive:true});window.addEventListener('resize',schedule);window.addEventListener('hashchange',schedule);update();
})();
