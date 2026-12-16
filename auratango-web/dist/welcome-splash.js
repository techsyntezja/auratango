// Homepage welcome on every opening, using the supplied logo film.
(() => {
 const entry=new URL(location.href);
 if(entry.searchParams.get("intro")==="skip"){entry.searchParams.delete("intro");history.replaceState(history.state,"",entry.pathname+entry.search+entry.hash);return;}
 if(window.parent!==window||location.search.includes('cms=')||!['','#/'].includes(location.hash)||!['/','/index.html'].includes(location.pathname))return;
 let savedMotion='';try{savedMotion=JSON.parse(localStorage.getItem('auratango-display-v1')||'{}').motion;}catch{}
 const reduced=matchMedia('(prefers-reduced-motion:reduce)').matches||savedMotion==='reduced'||document.documentElement.dataset.motion==='reduced';
 if(reduced)return;
 const style=document.createElement('style');
 style.textContent=`
 .aura-welcome{position:fixed;inset:0;width:100%;height:100%;max-width:none;max-height:none;margin:0;padding:0;border:0;display:grid;place-items:center;background:#f8efe5;z-index:2147483100;overflow:hidden;opacity:1}
 .aura-welcome::backdrop{background:#f8efe5}.aura-welcome.leaving{opacity:0;pointer-events:none}
 .aura-welcome-film{display:block;width:min(420px,65vw,calc(100dvh * .6));max-width:100%;height:auto;max-height:100dvh;aspect-ratio:9/8;object-fit:contain;border:0;outline:none;mix-blend-mode:darken;mask-image:linear-gradient(to bottom,transparent,black 15%,black 85%,transparent),linear-gradient(to right,transparent,black 15%,black 85%,transparent);mask-composite:intersect}
 .aura-welcome-skip{position:absolute;z-index:2;right:max(20px,env(safe-area-inset-right));bottom:max(20px,env(safe-area-inset-bottom));min-height:48px;padding:12px 22px;border:1px solid #753b49;border-radius:28px;background:#351521;color:#fff4ed;font:600 16px Arial;cursor:pointer}
 .aura-welcome-skip:focus-visible{outline:3px solid #a52c46;outline-offset:4px}
 .aura-welcome .tango-sound{display:none!important}
 @media(prefers-reduced-motion:reduce){.aura-welcome{transition:none}}
 `;
 document.head.append(style);
 const splash=document.createElement('dialog');splash.className='aura-welcome';splash.setAttribute('aria-label','AuraTango');
 splash.setAttribute('data-loading-intro','');
 splash.innerHTML=reduced?'<img class="aura-welcome-film" src="/media/welcome-logo-poster.jpg?v=16" alt="AuraTango" width="1216" height="1080">':'<video class="aura-welcome-film" data-aura-intro autoplay muted playsinline preload="auto" poster="/media/welcome-logo-poster.jpg?v=16" aria-label="AuraTango logo reveal" width="1216" height="1080"><source src="/media/welcome-logo-reveal.mp4?v=16" type="video/mp4"></video>';
 const skip=document.createElement('button');skip.type='button';skip.className='aura-welcome-skip';skip.textContent=({pl:'Pomiń intro',ru:'Пропустить',uk:'Пропустити'})[document.documentElement.lang]||'Skip intro';skip.addEventListener('click',dismiss);splash.append(skip);
 document.body.append(splash);
 let closed=false,exitTimer,watchdog;
 let pageReady=false,filmEnded=false;
 const revealWhenReady=()=>{pageReady=true;if(filmEnded)dismiss();};
 function prepareReveal(){
  const hero=document.querySelector('.rouge-hero img');
  const image=hero?.decode?hero.decode().catch(()=>{}):Promise.resolve();
  Promise.allSettled([document.fonts?.ready||Promise.resolve(),image]).then(revealWhenReady);
  // A failed font or image must never trap someone behind the intro.
  setTimeout(revealWhenReady,2500);
 }
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',prepareReveal,{once:true});else prepareReveal();
 const previousOverflow=document.body.style.overflow,video=splash.querySelector('video');
 function dismiss(){
  if(closed)return;closed=true;clearTimeout(exitTimer);clearTimeout(watchdog);video?.pause();document.body.style.overflow=previousOverflow;
  window.removeEventListener('hashchange',dismissOnNavigation);
  if(splash.open)splash.close();splash.remove();style.remove();
  document.getElementById('main')?.focus({preventScroll:true});
 }
 splash.addEventListener('cancel',event=>{event.preventDefault();dismiss();});
 try{splash.showModal();document.body.style.overflow='hidden';skip.focus();}catch{splash.remove();style.remove();return;}
 if(video){
  video.defaultMuted=true;video.muted=true;video.playsInline=true;video.autoplay=true;
  // Play the complete 4.47-second dance in about six seconds.
  video.defaultPlaybackRate=.75;video.playbackRate=.75;
  let starting=false,playing=false;
  const start=()=>{
   if(closed||starting||playing)return;
   starting=true;
   video.play().catch(()=>{
    if(closed||playing)return;
    // Slow mobile loading can reject the first attempt before media is ready.
    // Keep the poster while waiting for canplay, without asking for a tap.
    clearTimeout(exitTimer);exitTimer=setTimeout(dismiss,5000);
   }).finally(()=>{starting=false;});
  };
  video.addEventListener('canplay',start,{once:true});
  video.addEventListener('playing',()=>{playing=true;clearTimeout(exitTimer);},{once:true});
  video.addEventListener('ended',()=>{filmEnded=true;if(pageReady)exitTimer=setTimeout(dismiss,200);},{once:true});
  video.addEventListener('error',dismiss,{once:true});
  start();
 }
 else exitTimer=setTimeout(dismiss,800);
 watchdog=setTimeout(dismiss,reduced?1200:18000);
 function dismissOnNavigation(){
  // Route initialization also emits hashchange. Keep playing on the homepage.
  if(!['/','/index.html'].includes(location.pathname)||!['','#/'].includes(location.hash))dismiss();
 }
 window.addEventListener('hashchange',dismissOnNavigation);window.addEventListener('pagehide',dismiss,{once:true});
})();
