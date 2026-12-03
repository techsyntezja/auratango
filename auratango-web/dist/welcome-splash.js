// First-visit welcome using the supplied gently paced logo film.
(() => {
 if(window.parent!==window||location.search.includes('cms=')||!['','#/'].includes(location.hash)||!['/','/index.html'].includes(location.pathname))return;
 const preview=new URLSearchParams(location.search).get('welcome')==='preview';
 const key='aura-welcome-seen-v16';
 try{if(!preview&&sessionStorage.getItem(key))return;if(!preview)sessionStorage.setItem(key,'1');}catch{}
 const reduced=matchMedia('(prefers-reduced-motion:reduce)').matches||document.documentElement.dataset.motion==='reduced';
 const style=document.createElement('style');
 style.textContent=`
 .aura-welcome{position:fixed;inset:0;width:100%;height:100%;max-width:none;max-height:none;margin:0;padding:0;border:0;display:grid;place-items:center;background:#f8efe5;z-index:2147483100;overflow:hidden;opacity:1;transition:opacity .6s ease}
 .aura-welcome::backdrop{background:#f8efe5}.aura-welcome.leaving{opacity:0;pointer-events:none}
 .aura-welcome-film{display:block;width:min(420px,65vw,calc(100dvh * .6));max-width:100%;height:auto;max-height:100dvh;aspect-ratio:9/8;object-fit:contain;border:0;outline:none;mix-blend-mode:darken;mask-image:linear-gradient(to bottom,transparent,black 15%,black 85%,transparent),linear-gradient(to right,transparent,black 15%,black 85%,transparent);mask-composite:intersect}
 .aura-welcome .tango-sound{display:none!important}
 @media(prefers-reduced-motion:reduce){.aura-welcome{transition:none}}
 `;
 document.head.append(style);
 const splash=document.createElement('dialog');splash.className='aura-welcome';splash.setAttribute('aria-label','AuraTango');
 splash.setAttribute('data-loading-intro','');
 splash.innerHTML=reduced?'<img class="aura-welcome-film" src="/media/welcome-logo-poster.jpg?v=16" alt="AuraTango" width="1216" height="1080">':'<video class="aura-welcome-film" data-aura-intro muted playsinline preload="auto" poster="/media/welcome-logo-poster.jpg?v=16" aria-label="AuraTango logo reveal" width="1216" height="1080"><source src="/media/welcome-logo-reveal.mp4?v=16" type="video/mp4"></video>';
 document.body.append(splash);
 let closed=false,exitTimer,watchdog;
 const previousOverflow=document.body.style.overflow,video=splash.querySelector('video');
 function dismiss(){
  if(closed)return;closed=true;clearTimeout(exitTimer);clearTimeout(watchdog);video?.pause();document.body.style.overflow=previousOverflow;splash.classList.add('leaving');
  setTimeout(()=>{if(splash.open)splash.close();splash.remove();style.remove();},reduced?0:650);
 }
 splash.addEventListener('cancel',event=>{event.preventDefault();dismiss();});
 try{splash.showModal();document.body.style.overflow='hidden';}catch{splash.remove();style.remove();return;}
 if(video){
  video.muted=true;
  video.addEventListener('ended',()=>{exitTimer=setTimeout(dismiss,200);},{once:true});
  video.addEventListener('error',dismiss,{once:true});
  video.play().catch(()=>{video.poster='/media/welcome-logo-poster.jpg?v=16';exitTimer=setTimeout(dismiss,1600);});
 }
 else exitTimer=setTimeout(dismiss,800);
 watchdog=setTimeout(dismiss,reduced?1200:10000);
 window.addEventListener('hashchange',dismiss,{once:true});window.addEventListener('pagehide',dismiss,{once:true});
})();
