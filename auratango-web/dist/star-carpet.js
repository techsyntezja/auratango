// A wine-red particle carpet beneath the existing class choices, not another scene.
(() => {
 if(window.parent!==window||location.search.includes('cms='))return;
 let current,dispose=()=>{};
 const motion=matchMedia('(prefers-reduced-motion:reduce)');
 function mount(){
  const section=document.querySelector('#main>.rouge-hero')?document.querySelector('#main>.home-paths'):null;
  if(section===current)return;dispose();current=section;if(!section)return;
  section.classList.add('star-carpet-section');
  const canvas=document.createElement('canvas');canvas.className='star-carpet';canvas.setAttribute('aria-hidden','true');section.prepend(canvas);
  const ctx=canvas.getContext('2d');if(!ctx){canvas.remove();section.classList.remove('star-carpet-section');return;}
  const next=section.nextElementSibling?.matches('.home-packages')?section.nextElementSibling:null;
  const falling=next?document.createElement('canvas'):null;
  if(falling){falling.className='starfall-canvas';falling.setAttribute('aria-hidden','true');next.classList.add('starfall-section');next.prepend(falling);}
  const fallCtx=falling?.getContext('2d');
  const waveLayer=next?document.createElement('canvas'):null;
  if(waveLayer){waveLayer.className='starfall-wave';waveLayer.setAttribute('aria-hidden','true');next.append(waveLayer);}
  const waveCtx=waveLayer?.getContext('2d');
  const extraWaves=[
   {element:section.parentElement.querySelector(':scope>.signature-people'),soft:.8,breadth:1},
   {element:section.parentElement.querySelector(':scope>.home-journal'),soft:.78,breadth:2.2},
   {element:document.querySelector('#app>.studio-visits'),soft:.78,breadth:2.2}
  ].filter(item=>item.element).map(item=>{const layer=document.createElement('canvas');layer.className='starfall-wave';layer.setAttribute('aria-hidden','true');item.element.classList.add('star-wave-section');item.element.append(layer);return {...item,layer,context:layer.getContext('2d'),width:0,height:0};});
  let width=0,height=0,fallHeight=0,particles=[],sky=[],logoPoints=[],poseTargets=[],movingPoints=[],feet=[],exclusions=[],skyTop=32,skyBottom=180,frame=0,last=0,time=0,visible=false,removed=false;
  // Use the actual splash choreography as a changing particle target.
  // The film itself is never displayed here, so its cream background stays hidden.
  const dance=document.createElement('video');dance.muted=true;dance.loop=true;dance.playsInline=true;dance.preload='auto';dance.setAttribute('data-aura-intro','');dance.src='/media/welcome-logo-reveal.mp4?v=16';
  const poseCanvas=document.createElement('canvas');poseCanvas.width=360;poseCanvas.height=248;
  const poseContext=poseCanvas.getContext('2d',{willReadFrequently:true});let sampledAt=-1;
  function sampleDance(){
   if(!poseContext||dance.readyState<2||Math.abs(dance.currentTime-sampledAt)<.075)return;
   sampledAt=dance.currentTime;
   try{
    poseContext.drawImage(dance,0,0,dance.videoWidth,dance.videoHeight*.77,0,0,360,248);
    const pixels=poseContext.getImageData(0,0,360,248).data,points=[];
    for(let y=0;y<248;y++)for(let x=0;x<360;x++){const i=(y*360+x)*4,r=pixels[i],g=pixels[i+1],b=pixels[i+2];if(r-g>18&&r>g*1.2&&r>b*1.08)points.push({x:(x-180)/360,y:(y-124)/248});}
    if(points.length<120)return;
    poseTargets=Array.from({length:750},(_,i)=>points[Math.floor(i*points.length/750)]);
    movingPoints=poseTargets.map(p=>({...p}));
    feet=[-1,1].map(side=>points.filter(p=>side<0?p.x<0:p.x>=0).reduce((lowest,p)=>p.y>lowest.y?p:lowest,{x:side*.3,y:0}));
    canvas.dataset.movement='splash-video';
   }catch{/* Keep the intact logo as a fallback if video sampling is unavailable. */}
  }
  const logo=new Image();
  logo.onload=()=>{
   if(removed)return;const sample=document.createElement('canvas');sample.width=266;sample.height=236;
   const context=sample.getContext('2d',{willReadFrequently:true});if(!context)return;context.drawImage(logo,0,0,266,236);
   try{const pixels=context.getImageData(0,0,266,236).data,points=[];for(let y=0;y<236;y+=2)for(let x=0;x<266;x+=2)if(pixels[(y*266+x)*4+3]>85)points.push({x,y});if(!points.length)return;
    const minX=Math.min(...points.map(p=>p.x)),maxX=Math.max(...points.map(p=>p.x)),minY=Math.min(...points.map(p=>p.y)),maxY=Math.max(...points.map(p=>p.y));
    logoPoints=Array.from({length:750},(_,i)=>{const p=points[Math.floor(i*points.length/750)];return{x:(p.x-minX)/(maxX-minX)-.5,y:(p.y-minY)/(maxY-minY)-.5};});draw();
   }catch{/* The existing carpet stays available if the logo cannot be sampled. */}
  };logo.src='/auratango-logo-transparent.png';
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
   sky=Array.from({length:width<700?75:210},(_,i)=>({u:.34+random(i+2503)*.59,v:random(i+3301),size:.6+random(i+4409)*1.1,phase:random(i+5501)*Math.PI*2,spark:i%15===0}));
   draw();
  }
  function project(depth,lane){
   const horizon=skyBottom+12,reach=height-horizon,spread=width*(.035+Math.pow(depth,1.22)*.43);
   return {x:width*.5+lane*spread,y:horizon+Math.pow(depth,1.55)*reach};
  }
  function paintWave(ink,w,h,soft=1,breadth=1){
    // A continuous serpentine stream sweeps to both sides and returns below.
    const cycles=Math.max(1,Math.ceil(h/(w<700?720:650))),count=Math.min(1800,cycles*(w<700?250:500)*Math.sqrt(breadth));
    for(let i=0;i<count;i++){
     const progress=(i/count+time*.013)%1,turn=progress*cycles*Math.PI*2;
     const lane=(random(i+14621)-.5)*(w<700?17:28)*breadth;
     const x=w*(.5-.455*Math.cos(turn))+Math.sin(turn)*lane;
     const y=18+progress*(h-36)-Math.sin(turn*2)*(h/cycles)*.035+Math.cos(turn)*lane;
     const radius=.55+random(i+17117)*.85,alpha=soft*(.26+.3*(.5+.5*Math.sin(time*.8+i*1.23)))*Math.min(1,progress*30,(1-progress)*30);
     ink.fillStyle=`rgba(140,47,65,${alpha})`;ink.beginPath();ink.arc(x,y,radius,0,Math.PI*2);ink.fill();
     if(i%63===0){const size=radius*2.8;ink.save();ink.translate(x,y);ink.beginPath();ink.moveTo(0,-size);ink.quadraticCurveTo(size*.15,-size*.15,size,0);ink.quadraticCurveTo(size*.15,size*.15,0,size);ink.quadraticCurveTo(-size*.15,size*.15,-size,0);ink.quadraticCurveTo(-size*.15,-size*.15,0,-size);ink.fill();ink.restore();}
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
    const x=star.u*width+Math.sin(time*.2+star.phase)*6,y=skyTop+star.v*(skyBottom-skyTop)+Math.cos(time*.15+star.phase)*4;
    if(exclusions.some(r=>x>r.left&&x<r.right&&y>r.top&&y<r.bottom))continue;
    const alpha=.2+.3*(.5+.5*Math.sin(time*.7+star.phase));ctx.fillStyle=`rgba(140,47,65,${alpha})`;
    if(star.spark){const size=star.size*2.8;ctx.save();ctx.translate(x,y);ctx.beginPath();ctx.moveTo(0,-size);ctx.quadraticCurveTo(size*.15,-size*.15,size,0);ctx.quadraticCurveTo(size*.15,size*.15,0,size);ctx.quadraticCurveTo(-size*.15,size*.15,-size,0);ctx.quadraticCurveTo(-size*.15,-size*.15,0,-size);ctx.fill();ctx.restore();}
    else{ctx.beginPath();ctx.arc(x,y,star.size,0,Math.PI*2);ctx.fill();}
   }
   if(logoPoints.length){
    const size=(width<700?115:Math.min(230,Math.max(150,width*.14)))*(movingPoints.length?1.15:1),logoHeight=size*.683;
    const centerX=width*(width<700?.54:.62),centerY=width<700?skyBottom-logoHeight*.5-32:Math.max(logoHeight*.5+30,skyBottom*.43);
    sampleDance();
    // A gentle shared glide also carries the changing dance poses and their trails.
    const dancePoint=(x,y,at)=>{
     const beat=at*.72,angle=Math.sin(beat)*.095+Math.sin(beat*2)*.018;
     const glideX=Math.sin(beat)*size*.1,glideY=Math.sin(beat*2)*size*.025;
     const pivotY=logoHeight*.25,localY=y-pivotY;
     return{x:centerX+glideX+x*Math.cos(angle)-localY*Math.sin(angle),y:centerY+glideY+pivotY+x*Math.sin(angle)+localY*Math.cos(angle)};
    };
    for(let i=0;i<logoPoints.length;i++){let point=logoPoints[i];if(movingPoints[i]&&poseTargets[i]){movingPoints[i].x+=(poseTargets[i].x-movingPoints[i].x)*.22;movingPoints[i].y+=(poseTargets[i].y-movingPoints[i].y)*.22;point=movingPoints[i];}const p=dancePoint(point.x*size,point.y*logoHeight,time),alpha=.58+.28*(.5+.5*Math.sin(time*.75+i*.71));ctx.fillStyle=`rgba(116,21,34,${alpha})`;ctx.beginPath();ctx.arc(p.x,p.y,movingPoints.length?.48+(i%4)*.07:.65+(i%4)*.13,0,Math.PI*2);ctx.fill();}
    const trailPoint=(side,t)=>{
     const anchor=feet[side<0?0:1]||{x:side*.47,y:.48},foot=dancePoint(anchor.x*size,anchor.y*logoHeight,time-t*2.4),toX=width*(.5+side*.035),toY=skyBottom+12;
     const bendX=(foot.x+toX)*.5+side*size*.12,bendY=foot.y+(toY-foot.y)*.2;
     return{x:(1-t)**2*foot.x+2*(1-t)*t*bendX+t*t*toX,y:(1-t)**2*foot.y+2*(1-t)*t*bendY+t*t*toY};
    };
    // Fill the whole ribbon between the traces, rather than leaving two outlines.
    const ribbonCount=width<700?280:600;
    for(let i=0;i<ribbonCount;i++){
     const t=(random(i+8101)+time*.075)%1,lane=random(i+9209),left=trailPoint(-1,t),right=trailPoint(1,t);
     const x=left.x+(right.x-left.x)*lane,y=left.y+(right.y-left.y)*lane+Math.sin(i*2.17)*2;
     const alpha=(.3+.35*(.5+.5*Math.sin(time*.9+i*.67)))*Math.min(1,t*10+.2);
     ctx.fillStyle=`rgba(140,47,65,${alpha})`;ctx.beginPath();ctx.arc(x,y,.45+random(i+10037)*.65,0,Math.PI*2);ctx.fill();
     if(i%57===0){const glow=2.5;ctx.fillRect(x-.35,y-glow,.7,glow*2);ctx.fillRect(x-glow,y-.35,glow*2,.7);}
    }
    // Two flowing traces leave their feet and become the two edges of the carpet.
    for(const side of [-1,1])for(let i=0;i<125;i++){
     const t=(i/125+time*.075)%1,p=trailPoint(side,t),x=p.x+Math.sin(i*2.31)*3.5*Math.sin(Math.PI*t),y=p.y+Math.cos(i*1.79)*2.5;
     ctx.fillStyle=`rgba(140,47,65,${.25+.4*(.5+.5*Math.sin(time+i*.53))})`;ctx.beginPath();ctx.arc(x,y,.5+(i%5)*.12,0,Math.PI*2);ctx.fill();
    }
   }
   const top=project(0,1),left=project(1,-1),right=project(1,1);
   const glow=ctx.createLinearGradient(0,top.y,0,height);glow.addColorStop(0,'rgba(116,21,34,0)');glow.addColorStop(.7,'rgba(116,21,34,.025)');glow.addColorStop(.88,'rgba(116,21,34,.045)');glow.addColorStop(1,'rgba(116,21,34,0)');
   ctx.fillStyle=glow;ctx.beginPath();ctx.moveTo(width*.5-width*.035,top.y);ctx.lineTo(width*.5+width*.035,top.y);ctx.lineTo(right.x,height);ctx.lineTo(left.x,height);ctx.closePath();ctx.fill();
   for(const particle of particles){
    // The same particle travels down the carpet, then over its edge into starfall.
    const depth=(particle.depth*1.65+time*.035)%1.65,isFalling=depth>1;
    if(isFalling&&!fallCtx)continue;
    const lane=particle.edge?particle.side*(.985+Math.sin(particle.phase)*.018):particle.lane;
    const progress=(depth-1)/.65,release=Math.min(1,Math.max(0,progress*3)),fallLane=lane*(1-release)+particle.lane*release;
    const p=isFalling?{x:width*.5+fallLane*width*.465+Math.sin(time*.4+particle.phase)*Math.min(45,width*.04)*progress,y:fallHeight*progress*(.65+.35*progress)}:project(depth,lane);
    const radius=particle.size*(.35+Math.min(depth,1)*1.25),fade=isFalling?Math.min(1,(1-progress)*6):Math.min(1,depth*8);
    const alpha=(particle.edge?.88:.65)*(.65+.35*Math.sin(time*.8+particle.phase)**2)*fade*(isFalling?1-progress*.4:1),ink=isFalling?fallCtx:ctx;
    ink.fillStyle=`rgba(${particle.edge?'116,21,34':'169,70,91'},${alpha})`;
    ink.beginPath();ink.arc(p.x,p.y,radius,0,Math.PI*2);ink.fill();
    if(isFalling){const tail=ink.createLinearGradient(p.x,p.y-16,p.x,p.y);tail.addColorStop(0,'rgba(169,70,91,0)');tail.addColorStop(1,`rgba(169,70,91,${alpha*.35})`);ink.strokeStyle=tail;ink.lineWidth=.7;ink.beginPath();ink.moveTo(p.x-2,p.y-16);ink.lineTo(p.x,p.y);ink.stroke();}
    if(particle.spark&&depth>.25){
     const size=radius*3;ink.save();ink.translate(p.x,p.y);ink.beginPath();ink.moveTo(0,-size);ink.quadraticCurveTo(size*.15,-size*.15,size,0);ink.quadraticCurveTo(size*.15,size*.15,0,size);ink.quadraticCurveTo(-size*.15,size*.15,-size,0);ink.quadraticCurveTo(-size*.15,-size*.15,0,-size);ink.fill();ink.restore();
     const halo=ink.createRadialGradient(p.x,p.y,0,p.x,p.y,size*4);halo.addColorStop(0,`rgba(169,70,91,${alpha*.18})`);halo.addColorStop(1,'rgba(169,70,91,0)');ink.fillStyle=halo;ink.fillRect(p.x-size*4,p.y-size*4,size*8,size*8);
    }
   }
  }
  function animate(now){frame=0;if(removed||!visible||document.hidden||still()){last=0;return;}frame=requestAnimationFrame(animate);if(last&&now-last<40)return;const delta=last?Math.min((now-last)/1000,.08):0;last=now;time+=delta;draw();}
  function sync(){cancelAnimationFrame(frame);frame=0;last=0;if(removed)return;draw();if(visible&&!document.hidden&&!still()){dance.play().catch(()=>{});frame=requestAnimationFrame(animate);}else dance.pause();}
  resize();const sizeObserver=new ResizeObserver(resize);sizeObserver.observe(section);
  if(next)sizeObserver.observe(next);for(const scene of extraWaves)sizeObserver.observe(scene.element);
  const visibility=new Map();
  const intersection=new IntersectionObserver(entries=>{for(const entry of entries)visibility.set(entry.target,entry.isIntersecting);visible=[...visibility.values()].some(Boolean);sync();});intersection.observe(section);if(next)intersection.observe(next);for(const scene of extraWaves)intersection.observe(scene.element);
  const preferences=new MutationObserver(sync);preferences.observe(document.documentElement,{attributes:true,attributeFilter:['data-motion']});
  document.addEventListener('visibilitychange',sync);motion.addEventListener('change',sync);
  dispose=()=>{removed=true;logo.onload=null;dance.pause();dance.removeAttribute('src');dance.load();cancelAnimationFrame(frame);sizeObserver.disconnect();intersection.disconnect();preferences.disconnect();document.removeEventListener('visibilitychange',sync);motion.removeEventListener('change',sync);canvas.remove();falling?.remove();waveLayer?.remove();for(const scene of extraWaves){scene.layer.remove();scene.element.classList.remove('star-wave-section');}next?.classList.remove('starfall-section');section.classList.remove('star-carpet-section');};
 }
 new MutationObserver(mount).observe(document.getElementById('app'),{childList:true});mount();
})();
