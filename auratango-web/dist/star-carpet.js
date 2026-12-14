// A wine-red particle carpet beneath the existing class choices, not another scene.
(() => {
 if(window.parent!==window||location.search.includes('cms='))return;
 let current,dispose=()=>{};
 const motion=matchMedia('(prefers-reduced-motion:reduce)');
 function mount(){
  const main=document.getElementById('main'),home=!!main?.querySelector(':scope>.rouge-hero');
  const privatePage=/^#\/(member|studio|login|enrol|book|checkout|payment|receipt|request|invitation|confirmation|start)(\/|$)/.test(('#'+location.pathname));
  const section=privatePage?null:home?main.querySelector(':scope>.home-paths'):main?.querySelector(':scope>section:not(.page-head),:scope>article');
  if(matchMedia('(max-width: 700px), (pointer: coarse)').matches){dispose();dispose=()=>{};current=null;return;}
  if(section===current)return;dispose();current=section;if(!section)return;
  section.classList.add('star-carpet-section');
  const canvas=document.createElement('canvas');canvas.className='star-carpet';canvas.setAttribute('aria-hidden','true');section.prepend(canvas);
  const ctx=canvas.getContext('2d');if(!ctx){canvas.remove();section.classList.remove('star-carpet-section');return;}
  const next=home?main.querySelector(':scope>.home-packages'):null;
  const falling=next?document.createElement('canvas'):null;
  if(falling){falling.className='starfall-canvas';falling.setAttribute('aria-hidden','true');next.classList.add('starfall-section');next.prepend(falling);}
  const fallCtx=falling?.getContext('2d');
  const waveLayer=next?document.createElement('canvas'):null;
  if(waveLayer){waveLayer.className='starfall-wave';waveLayer.setAttribute('aria-hidden','true');next.append(waveLayer);}
  const waveCtx=waveLayer?.getContext('2d');
  const extraWaves=(home?[
   {element:section.parentElement.querySelector(':scope>.signature-people'),soft:.8,breadth:1},
   {element:section.parentElement.querySelector(':scope>.home-journal'),soft:.78,breadth:2.2},
   {element:document.querySelector('.studio-visits'),soft:.78,breadth:2.2}
  ]:[...main.children,document.querySelector('.studio-visits')].filter(el=>el&&el!==section&&el.matches('section,article')).map(element=>({element,soft:.65,breadth:1}))).filter(item=>item.element).map(item=>{const layer=document.createElement('canvas');layer.className='starfall-wave';layer.setAttribute('aria-hidden','true');item.element.classList.add('star-wave-section');item.element.append(layer);return {...item,layer,context:layer.getContext('2d'),width:0,height:0};});
  let width=0,height=0,fallHeight=0,particles=[],sky=[],logoPoints=[],poseTargets=[],movingPoints=[],feet=[],exclusions=[],skyTop=32,skyBottom=180,frame=0,last=0,time=0,visible=false,removed=false;
  let pointer=null;
  const pointerMove=e=>{if(e.pointerType!=='mouse')return;const r=section.getBoundingClientRect();pointer={x:e.clientX-r.left+section.scrollLeft,y:e.clientY-r.top+section.scrollTop};};
  const pointerLeave=()=>{pointer=null;};
  section.addEventListener('pointermove',pointerMove,{passive:true});section.addEventListener('pointerleave',pointerLeave);section.addEventListener('scroll',pointerLeave,{passive:true});
  const fields=new Map(),events=new AbortController();
  const areas=[{element:next,context:waveCtx},...extraWaves].filter(s=>s.element&&s.context);
  for(const scene of areas){
   const state={pointer:null,stars:[],color:scene.element.matches('.page-head,.stage-packages,.studio-visits,.stage-story,:has(.class-price-card),:has(.detail-layout)')?'239,215,197':'239,215,197'};fields.set(scene.context.canvas,state);
   scene.element.addEventListener('pointermove',e=>{if(e.pointerType!=='mouse'||still())return;const r=scene.element.getBoundingClientRect();state.pointer={x:e.clientX-r.left+scene.element.scrollLeft,y:e.clientY-r.top+scene.element.scrollTop};},{passive:true,signal:events.signal});
   for(const name of ['pointerleave','scroll'])scene.element.addEventListener(name,()=>{state.pointer=null;},{passive:true,signal:events.signal});
  }
  const random=n=>{const v=Math.sin(n*127.1+31.7)*43758.5453;return v-Math.floor(v);};
  const still=()=>motion.matches||document.documentElement.dataset.motion==='reduced';
  function resize(){
   width=section.clientWidth;height=section.clientHeight;const ratio=Math.min(devicePixelRatio||1,2);
   canvas.width=Math.round(width*ratio);canvas.height=Math.round(height*ratio);ctx.setTransform(ratio,0,0,ratio,0,0);
   if(fallCtx){fallHeight=next.clientHeight;const fallRatio=Math.min(ratio,1.5);falling.width=Math.round(width*fallRatio);falling.height=Math.round(fallHeight*fallRatio);fallCtx.setTransform(fallRatio,0,0,fallRatio,0,0);}
   if(waveCtx){const waveRatio=Math.min(ratio,1.5);waveLayer.width=Math.round(width*waveRatio);waveLayer.height=Math.round(fallHeight*waveRatio);waveCtx.setTransform(waveRatio,0,0,waveRatio,0,0);}
   for(const scene of extraWaves){scene.width=scene.element.clientWidth;scene.height=scene.element.clientHeight;const sceneRatio=Math.min(ratio,1.5);scene.layer.width=Math.round(scene.width*sceneRatio);scene.layer.height=Math.round(scene.height*sceneRatio);scene.context?.setTransform(sceneRatio,0,0,sceneRatio,0,0);}
   const count=width<700?900:1800;
   particles=Array.from({length:count},(_,i)=>({depth:random(i),lane:random(i+921)*2-1,size:.5+random(i+1103)*1.3,phase:random(i+1709)*Math.PI*2,edge:i%4===0,side:i%2?1:-1,spark:i%37===0}));
   const base=section.getBoundingClientRect(),cards=section.querySelector('.home-finder-paths')?.getBoundingClientRect();
   skyBottom=cards?Math.max(80,cards.top-base.top-16):height*.22;
   exclusions=[...section.querySelectorAll('.eyebrow,.section-head h2,.section-head .text-link')].map(el=>{const r=el.getBoundingClientRect();return {left:r.left-base.left-15,right:r.right-base.left+15,top:r.top-base.top-12,bottom:r.bottom-base.top+12};});
   sky=Array.from({length:width<700?120:380},(_,i)=>({u:random(i+2503),v:random(i+3301),size:.6+random(i+4409)*1.1,phase:random(i+5501)*Math.PI*2,spark:i%15===0}));
   draw();
  }
  function project(depth,lane){
   const horizon=skyBottom+12,reach=height-horizon,spread=width*(.035+Math.pow(depth,1.22)*.43);
   return {x:width*.5+lane*spread,y:horizon+Math.pow(depth,1.55)*reach};
  }
  function paintWave(ink,w,h,soft=1,breadth=1){
    const field=fields.get(ink.canvas),count=w<700?120:380;
    if(!field)return;
    if(field.stars.length!==count)field.stars=Array.from({length:count},(_,i)=>({u:random(i+14621),v:random(i+17117),phase:random(i+3301)*Math.PI*2}));
    for(let i=0;i<count;i++){
     const star=field.stars[i];let x=star.u*w+Math.sin(time*.2+star.phase)*6,y=star.v*h+Math.cos(time*.15+star.phase)*4;
     if(field.pointer&&!still()){
      const p=field.pointer,distance=Math.hypot(x-p.x,y-p.y),pull=Math.max(0,1-distance/280),strength=pull*pull*.95;
      x+=(p.x+Math.cos(star.phase+time*.12)*20-x)*strength;y+=(p.y+Math.sin(star.phase+time*.12)*20-y)*strength;
     }
     star.x=star.x===undefined?x:star.x+(x-star.x)*.1;star.y=star.y===undefined?y:star.y+(y-star.y)*.1;x=star.x;y=star.y;
     const radius=.6+random(i+4409)*1.1,alpha=soft*(.2+.3*(.5+.5*Math.sin(time*.7+star.phase)));
     ink.fillStyle=`rgba(${field.color},${alpha})`;ink.beginPath();ink.arc(x,y,radius,0,Math.PI*2);ink.fill();
     if(i%15===0){const size=radius*2.8;ink.save();ink.translate(x,y);ink.beginPath();ink.moveTo(0,-size);ink.quadraticCurveTo(size*.15,-size*.15,size,0);ink.quadraticCurveTo(size*.15,size*.15,0,size);ink.quadraticCurveTo(-size*.15,size*.15,-size,0);ink.quadraticCurveTo(-size*.15,-size*.15,0,-size);ink.fill();ink.restore();}
    }
   }
  function draw(){
   ctx.clearRect(0,0,width,height);
   fallCtx?.clearRect(0,0,width,fallHeight);
   waveCtx?.clearRect(0,0,width,fallHeight);
   if(waveCtx)paintWave(waveCtx,width,fallHeight);
   for(const scene of extraWaves)if(scene.context){scene.context.clearRect(0,0,scene.width,scene.height);paintWave(scene.context,scene.width,scene.height,scene.soft,scene.breadth);}
   // A soft constellation fills the open heading space, with clear text/link zones.
   for(const star of sky){
    let x=star.u*width+Math.sin(time*.2+star.phase)*6,y=skyTop+star.v*(height-skyTop)+Math.cos(time*.15+star.phase)*4;
    if(pointer&&!still()){
     const distance=Math.hypot(x-pointer.x,y-pointer.y),pull=Math.max(0,1-distance/280),strength=pull*pull*.95;
     x+=(pointer.x+Math.cos(star.phase+time*.12)*20-x)*strength;
     y+=(pointer.y+Math.sin(star.phase+time*.12)*20-y)*strength;
    }
    star.x=star.x===undefined?x:star.x+(x-star.x)*.1;star.y=star.y===undefined?y:star.y+(y-star.y)*.1;
    x=star.x;y=star.y;
    if(exclusions.some(r=>x>r.left&&x<r.right&&y>r.top&&y<r.bottom))continue;
    const alpha=.2+.3*(.5+.5*Math.sin(time*.7+star.phase));ctx.fillStyle=`rgba(${(home||section.matches('.stage-story')||section.querySelector('.detail-layout')||section.querySelector('.class-price-card'))?'239,215,197':'239,215,197'},${alpha})`;
    if(star.spark){const size=star.size*2.8;ctx.save();ctx.translate(x,y);ctx.beginPath();ctx.moveTo(0,-size);ctx.quadraticCurveTo(size*.15,-size*.15,size,0);ctx.quadraticCurveTo(size*.15,size*.15,0,size);ctx.quadraticCurveTo(-size*.15,size*.15,-size,0);ctx.quadraticCurveTo(-size*.15,-size*.15,0,-size);ctx.fill();ctx.restore();}
    else{ctx.beginPath();ctx.arc(x,y,star.size,0,Math.PI*2);ctx.fill();}
   }
  }
  function animate(now){frame=0;if(removed||!visible||document.hidden||still()){last=0;return;}frame=requestAnimationFrame(animate);if(last&&now-last<40)return;const delta=last?Math.min((now-last)/1000,.08):0;last=now;time+=delta;draw();}
  function sync(){cancelAnimationFrame(frame);frame=0;last=0;if(removed)return;draw();if(visible&&!document.hidden&&!still()){frame=requestAnimationFrame(animate);}}
  resize();const sizeObserver=new ResizeObserver(resize);sizeObserver.observe(section);
  if(next)sizeObserver.observe(next);for(const scene of extraWaves)sizeObserver.observe(scene.element);
  const visibility=new Map();
  const intersection=new IntersectionObserver(entries=>{for(const entry of entries)visibility.set(entry.target,entry.isIntersecting);visible=[...visibility.values()].some(Boolean);sync();});intersection.observe(section);if(next)intersection.observe(next);for(const scene of extraWaves)intersection.observe(scene.element);
  const preferences=new MutationObserver(sync);preferences.observe(document.documentElement,{attributes:true,attributeFilter:['data-motion']});
  document.addEventListener('visibilitychange',sync);motion.addEventListener('change',sync);
  dispose=()=>{events.abort();section.removeEventListener('pointermove',pointerMove);section.removeEventListener('pointerleave',pointerLeave);section.removeEventListener('scroll',pointerLeave);removed=true;cancelAnimationFrame(frame);sizeObserver.disconnect();intersection.disconnect();preferences.disconnect();document.removeEventListener('visibilitychange',sync);motion.removeEventListener('change',sync);canvas.remove();falling?.remove();waveLayer?.remove();for(const scene of extraWaves){scene.layer.remove();scene.element.classList.remove('star-wave-section');}next?.classList.remove('starfall-section');section.classList.remove('star-carpet-section');};
 }
 window.addEventListener('resize',mount,{passive:true});
 new MutationObserver(mount).observe(document.getElementById('app'),{childList:true});mount();
})();
