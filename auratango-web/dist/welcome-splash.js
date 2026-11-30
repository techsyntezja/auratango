// First landing only: a brief, skippable introduction using the existing brand mark.
(()=>{
 if(window.parent!==window||location.search.includes('cms=')||!['','#/'].includes(location.hash)||!['/','/index.html'].includes(location.pathname))return;
 const preview=new URLSearchParams(location.search).get('welcome')==='preview';
 const key='aura-welcome-seen-v9';try{if(!preview&&sessionStorage.getItem(key))return;if(!preview)sessionStorage.setItem(key,'1');}catch{}
 const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
 const style=document.createElement('style');style.textContent=`

 .aura-welcome{position:fixed;inset:0;width:100%;height:100%;max-width:none;max-height:none;margin:0;padding:30px;border:0;display:grid;place-items:center;background:radial-gradient(ellipse at 50% 42%,#fffdf8 0%,#f7eee2 62%,#ecdbcc 100%);color:#741522;z-index:2147483100;opacity:1;transition:opacity .65s ease;overflow:auto}.aura-welcome::backdrop{background:#f7eee2}.aura-welcome:before{content:'';position:fixed;inset:26px;border:1px solid #ac786d38;pointer-events:none}.aura-welcome:after{content:'WARSAW / ARGENTINE TANGO';position:absolute;top:53px;left:0;right:0;text-align:center;font:500 9px/1.5 Arial,sans-serif;letter-spacing:3.4px;color:#855d54}.aura-welcome.leaving{opacity:0;pointer-events:none}.aura-welcome-card{position:relative;display:flex;flex-direction:column;align-items:center;text-align:center;width:min(100%,500px);padding:30px 20px 24px;outline:none;animation:aura-welcome-enter 1.15s cubic-bezier(.2,.7,.2,1) both}.aura-welcome-mark{position:relative;width:240px;height:216px;display:grid;place-items:center}.aura-welcome-mark img{position:relative;width:230px;height:210px;object-fit:contain;transform-origin:center;animation:aura-original-logo-dance 4s cubic-bezier(.45,0,.3,1) both}.aura-welcome-name{margin:30px 0 20px;font:76px/.94 Georgia,serif;letter-spacing:-4px;color:#3c1820;animation:aura-welcome-copy .6s 2.6s ease both}.aura-welcome-name span{font-style:italic;color:#741522}.aura-welcome-tagline{display:flex;align-items:center;gap:15px;font:500 9px/1.6 Arial,sans-serif;letter-spacing:3.6px;color:#81534f;animation:aura-welcome-copy .35s 3s ease both}.aura-welcome-tagline i{width:3px;height:3px;background:#a98166;transform:rotate(45deg);display:block}.aura-welcome-line{width:100px;height:1px;margin:32px auto 0;background:#d8c4b0;overflow:hidden}.aura-welcome-line:after{content:'';display:block;width:100%;height:100%;background:linear-gradient(90deg,#bc9172,#741522);transform-origin:left;animation:aura-welcome-line 2.1s cubic-bezier(.3,.1,.2,1) both}.aura-welcome-skip{margin-top:30px;display:flex;align-items:center;gap:14px;background:transparent;color:#7a514d;font:11px Arial,sans-serif;letter-spacing:.5px;border:0;padding:8px 5px;cursor:pointer;transition:color .2s}.aura-welcome-skip:after{content:'→';font-size:17px;color:#741522}.aura-welcome-skip:hover{color:#741522}.aura-welcome-skip:focus-visible{outline:1px solid #741522;outline-offset:5px}@keyframes aura-welcome-enter{from{opacity:0;transform:translateY(10px)}to{opacity:1;transform:none}}@keyframes aura-welcome-logo{from{opacity:0;transform:translateY(8px) scale(.95);filter:blur(4px)}to{opacity:1;transform:none;filter:blur(0)}}@keyframes aura-welcome-ring{from{opacity:0;transform:rotate(-40deg) scale(.86)}to{opacity:1;transform:rotate(-24deg) scaleX(.86)}}@keyframes aura-original-logo-dance{0%{opacity:0;transform:translate(0,-120px) scale(.8)}16%{opacity:1;transform:translate(0,-64px) scale(.8)}25%{opacity:1;transform:translate(64px,0) scale(.8)}34%{opacity:1;transform:translate(0,64px) scale(.8)}43%{opacity:1;transform:translate(-64px,0) scale(.8)}52%{opacity:1;transform:translate(0,-64px) scale(.8)}64%,100%{opacity:1;transform:translate(0,0) scale(1)}}@keyframes aura-welcome-copy{from{opacity:0;transform:translateY(7px)}to{opacity:1;transform:none}}@keyframes aura-welcome-line{from{transform:scaleX(0)}to{transform:scaleX(1)}}@media(max-width:420px){.aura-welcome{padding:24px}.aura-welcome:before{inset:14px}.aura-welcome:after{top:38px;font-size:8px;letter-spacing:2.4px}.aura-welcome-card{padding:32px 10px 24px}.aura-welcome-mark{width:200px;height:185px}.aura-welcome-mark img{width:190px;height:180px}.aura-welcome-name{font-size:60px;letter-spacing:-3px}.aura-welcome-tagline{gap:10px;font-size:8px;letter-spacing:2.6px}}@media(max-height:600px){.aura-welcome:after{top:25px}.aura-welcome:before{inset:12px}.aura-welcome-mark{width:150px;height:132px}.aura-welcome-mark img{width:145px;height:130px}.aura-welcome-name{font-size:50px;margin:20px 0 15px}.aura-welcome-line{margin-top:20px}.aura-welcome-skip{margin-top:14px}}@media(prefers-reduced-motion:reduce){.aura-welcome,.aura-welcome *{animation:none!important;transition:none!important}.aura-welcome-dancers{display:none}}
`;
 style.textContent+=`
 .aura-welcome-mark img{position:absolute;inset:0;margin:auto;animation:none;will-change:transform,opacity}
 .aura-welcome-mark .aura-logo-partner{opacity:0}
 .aura-welcome-trails{position:absolute;inset:0;width:100%;height:100%;pointer-events:none;overflow:hidden}
 .aura-welcome-trails path{fill:none;stroke:#741522;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round}
 .aura-welcome-trails .trail-glow{stroke-width:7;filter:blur(3px);opacity:.12}
 .aura-welcome-trails .trail-ink{opacity:.3}
 .aura-welcome-card{z-index:1}
 @media(prefers-reduced-motion:reduce){.aura-welcome-trails{display:none}}
 @media(prefers-reduced-motion:reduce){.aura-welcome-mark .aura-logo-partner{display:none}}
 `;
 document.head.append(style);
 const splash=document.createElement('dialog');splash.className='aura-welcome';splash.setAttribute('aria-label','AuraTango');
 const language=(document.documentElement.lang||'en').slice(0,2),labels={en:'Enter the studio',pl:'Wejdź do studia',ru:'Войти в студию',uk:'Увійти до студії'};
 splash.innerHTML='<svg class="aura-welcome-trails" aria-hidden="true"><path class="trail-glow"></path><path class="trail-ink"></path><path class="trail-glow"></path><path class="trail-ink"></path></svg><div class="aura-welcome-card" tabindex="-1" autofocus><div class="aura-welcome-mark"><img class="aura-logo-lead" src="/auratango-logo-transparent.png" alt="" width="230" height="210" fetchpriority="high"><img class="aura-logo-partner" src="/auratango-logo-transparent.png" alt="" width="230" height="210" aria-hidden="true"></div><div class="aura-welcome-name">aura<span>tango</span></div><p class="aura-welcome-tagline"><span>MOVE</span><i aria-hidden="true"></i><span>CONNECT</span><i aria-hidden="true"></i><span>BELONG</span></p><div class="aura-welcome-line" aria-hidden="true"></div><button type="button" class="aura-welcome-skip">'+(labels[language]||labels.en)+'</button></div>';
 document.body.append(splash);let closed=false,animationFrame=0;const previousOverflow=document.body.style.overflow;
 function dismiss(){if(closed)return;closed=true;cancelAnimationFrame(animationFrame);document.body.style.overflow=previousOverflow;splash.classList.add('leaving');setTimeout(()=>{if(splash.open)splash.close();splash.remove();style.remove();},reduced?0:650);}
 splash.querySelector('button').onclick=dismiss;splash.addEventListener('cancel',event=>{event.preventDefault();dismiss();});splash.querySelectorAll('img').forEach(img=>img.onerror=dismiss);
 try{splash.showModal();document.body.style.overflow='hidden';}catch{splash.remove();style.remove();return;}
 const start=performance.now();
 // Intact marks sweep from opposite corners with a short, fading silk-like trace.
 if(!reduced){
  const logos=[...splash.querySelectorAll('.aura-welcome-mark img')];
  const trails=[...splash.querySelectorAll('.aura-welcome-trails path')];
  const svg=splash.querySelector('.aura-welcome-trails');
  const smooth=n=>{n=Math.max(0,Math.min(1,n));return n*n*(3-2*n);};
  const mark=splash.querySelector('.aura-welcome-mark').getBoundingClientRect();
  const cx=mark.left+mark.width/2,cy=mark.top+mark.height/2;
  const width=innerWidth,height=innerHeight;
  svg.setAttribute('viewBox','0 0 '+width+' '+height);
  const inset=Math.min(100,width*.2,height*.18);
  const origins=[{x:inset-cx,y:inset-cy},{x:width-inset-cx,y:height-inset-cy}];
  const history=[[],[]];
  const dance=now=>{
   if(closed)return;
   const elapsed=now-start;
   const progress=smooth((elapsed-150)/3000);
   const enter=smooth(elapsed/400);
   const merge=smooth((elapsed-2750)/450);
   logos.forEach((logo,i)=>{
    const direction=i===0?1:-1;
    const sway=Math.sin(progress*Math.PI*2)*Math.sin(progress*Math.PI);
    const x=origins[i].x*(1-progress)+direction*sway*Math.min(width*.12,110);
    const y=origins[i].y*(1-progress)-direction*Math.sin(progress*Math.PI)*Math.min(height*.14,85);
    const scale=.56+.44*smooth((elapsed-2000)/1150);
    const turn=direction*Math.sin(progress*Math.PI*2)*6;
    logo.style.opacity=String(enter*(i===1?1-merge:1));
    logo.style.transform='translate('+x+'px,'+y+'px) rotate('+turn+'deg) scale('+scale+')';
    if(elapsed<3150)history[i].push({x:cx+x,y:cy+y,t:elapsed});
    history[i]=history[i].filter(point=>elapsed-point.t<850);
    const points=history[i];
    const path=points.map((point,j)=>(j?'L':'M')+point.x.toFixed(1)+','+point.y.toFixed(1)).join(' ');
    const fade=enter*(1-smooth((elapsed-3050)/800));
    [trails[i*2],trails[i*2+1]].forEach(trail=>{trail.setAttribute('d',path);trail.style.strokeOpacity=String(fade);});
   });
   if(elapsed<4000)animationFrame=requestAnimationFrame(dance);
   else{logos[0].style.transform='none';logos[0].style.opacity='1';logos[1].style.opacity='0';}
  };
  animationFrame=requestAnimationFrame(dance);
 }

 function ready(){setTimeout(dismiss,Math.max(0,(reduced?100:preview?10000:4500)-(performance.now()-start)));}
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',ready,{once:true});else ready();
 setTimeout(dismiss,reduced?200:preview?10500:5000);window.addEventListener('hashchange',dismiss,{once:true});window.addEventListener('pagehide',dismiss,{once:true});
})();
