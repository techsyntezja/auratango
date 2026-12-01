// A tango wave gathers into Rick and Anna’s photographed pose above their joined hands.
(() => {
 if(window.parent!==window||location.search.includes('cms='))return;
 let currentHero,dispose=()=>{};
 const media=matchMedia('(prefers-reduced-motion:reduce)');
 function mount(){
  const hero=document.querySelector('#main>.rouge-hero');
  if(hero===currentHero)return;dispose();currentHero=hero;if(!hero)return;
  const canvas=document.createElement('canvas');canvas.className='hero-star-rain';canvas.setAttribute('aria-hidden','true');hero.append(canvas);
  const ctx=canvas.getContext('2d');if(!ctx){canvas.remove();return;}
  let poseAspect=1.65,width=0,height=0,stars=[],logoPoints=[],frame=0,last=0,time=0,visible=true,removed=false;
  const logo=new Image();
  logo.onload=()=>{
   if(removed)return;
   // Sample the pose contour traced from the homepage photograph.
   const sample=document.createElement('canvas');sample.width=266;sample.height=Math.round(266*logo.naturalHeight/logo.naturalWidth);
   const sampleContext=sample.getContext('2d',{willReadFrequently:true});if(!sampleContext)return;
   sampleContext.drawImage(logo,0,0,sample.width,sample.height);
   try{
    const pixels=sampleContext.getImageData(0,0,sample.width,sample.height).data,points=[];
    for(let y=0;y<sample.height;y++)for(let x=0;x<sample.width;x++)if(pixels[(y*sample.width+x)*4+3]>65)points.push({x,y});
    if(!points.length)return;
    const minX=Math.min(...points.map(p=>p.x)),maxX=Math.max(...points.map(p=>p.x)),minY=Math.min(...points.map(p=>p.y)),maxY=Math.max(...points.map(p=>p.y));
    poseAspect=(maxY-minY)/(maxX-minX);
    logoPoints=points.map(p=>({x:(p.x-minX)/(maxX-minX)-.5,y:(p.y-minY)/(maxY-minY)-.5}));resize();
   }catch{/* Keep the star wave if the image cannot be sampled. */}
  };
  logo.src='data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHZpZXdCb3g9IjAgMCA5NDQgMTQyOCIgd2lkdGg9Ijk0NCIgaGVpZ2h0PSIxNDI4IiBmaWxsPSJub25lIiBzdHJva2U9IiNmOGVmZTUiIHN0cm9rZS13aWR0aD0iNCIgc3Ryb2tlLWxpbmVjYXA9InJvdW5kIiBzdHJva2UtbGluZWpvaW49InJvdW5kIj4KICA8dGl0bGU+UmljayBhbmQgQW5uYSdzIGhvbWVwYWdlIHRhbmdvIHBvc2U8L3RpdGxlPgogIDxkZXNjPkNvbnRvdXIgc3R1ZHkgb2YgdGhlIGV4aXN0aW5nIGhvbWVwYWdlIHBob3RvZ3JhcGg6IEFubmEgaW4gZnJvbnQsIFJpY2sgYmVoaW5kLCBqb2luZWQgaGFuZHMgZXh0ZW5kZWQgdG8gdGhlaXIgcmlnaHQuPC9kZXNjPgogIDwhLS0gUmljazogaGVhZCwgaW5jbGluZWQgdG93YXJkcyBBbm5hLCB0aGVuIGphY2tldCBhbmQgZXh0ZW5kZWQgcmlnaHQgc2lkZS4gLS0+CiAgPHBhdGggZD0iTTQyNyAyODdDNDIxIDI2NCA0MjUgMjI4IDQ0MiAyMDdDNDU3IDE4NSA0ODYgMTgwIDUwOSAxODhDNTQxIDE5OCA1NTUgMjI1IDU1NSAyNThMNTUxIDI5MEw1NTYgMzE5TDU0NiAzMzlMNTE2IDM1NEw0OTEgMzQ3TDQ2NiAzMjZMNDQ2IDMwOSIvPgogIDxwYXRoIGQ9Ik00MzggMjc3UTQ1MSAyODYgNDYzIDI4N000OTQgMjc1UTUxNSAyODAgNTMyIDI3ME00NzMgMjgxTDQ2NSAzMDRMNDgwIDMxME00NzQgMzI1UTQ5MSAzMzEgNTA4IDMyME01NTEgMzMwTDU1OCAzNDZMNjExIDM1OVE2NDggMzgwIDY2MyA0MjNMNjg2IDQ3NUw3MTYgNDkzIi8+CiAgPHBhdGggZD0iTTU1OCAzNDZMNTM2IDM5OUw1MTQgNDQwTDQ5MiAzOTlNNTU4IDM2OUw1OTIgMzg2TDYxMiA0NDFMNTg4IDQ4NU01NzQgNjE3TDU3OCA2ODRMNjA4IDc3MEw1OTAgNzgxTDU2NSA3NDlNNDg5IDY4OEw0ODggNzQ4TDUxMyA3NzYiLz4KICA8IS0tIFJpY2sncyBsZWcgc3RlcHBpbmcgdG8gdGhlIHJpZ2h0OyBoaXMgb3RoZXIgbGVnIHN0YXlzIGJlaGluZCBBbm5hLiAtLT4KICA8cGF0aCBkPSJNNjA4IDc3MFE2NDYgODIyIDY2OCA4NzhMNzE1IDk5MUw3NzkgMTEwNUw3OTQgMTEyOEw4MTcgMTE1M1E4NDUgMTE4MSA4NTEgMTIwN1E4NTUgMTIyMiA4NDAgMTIyNlE4MjMgMTIyNyA4MDQgMTIxMkw3NjMgMTE3OEw3NDggMTE2MEw3MTEgMTEwMUw2NTIgMTAwMkw1OTkgOTM3TDU1MCA4ODVMNTA5IDg0Nkw0OTMgODI5TDQ3NyA4NTYiLz4KICA8cGF0aCBkPSJNNzc5IDExMDVMNzUxIDExMjdNNzk0IDExMjhRNzgxIDExNDEgNzc1IDExNTlNNDQ1IDExMzFMNDQ0IDExNzVRNDQ3IDExOTcgNDI3IDEyMDBMNDA2IDExODMiLz4KICA8IS0tIEFubmEncyBoYWlyIGFuZCBmYWNlLCBrZWVwaW5nIHRoZSBkb3dud2FyZCBpbmNsaW5hdGlvbiBpbiB0aGUgcGhvdG9ncmFwaC4gLS0+CiAgPHBhdGggZD0iTTIzNSA1MjVRMjU0IDQ3NCAyNzkgNDE5UTI5MSAzNzUgMzEzIDMzN0MzNDAgMjk0IDM3MCAyNzYgNDAzIDI4M1E0MzkgMjg2IDQ1MiAzMjRRNDY5IDM2NyA0NjMgNDEzTDQ1MiA0NjFMNDM0IDQ4NU0yNDQgNTUzUTIyNSA1MTkgMjQyIDQ4NE0zMTIgMzM4UTI5MCA0MDAgMjg1IDQ1MEwyNjMgNDg4TTQyMSAzMDlRNDM4IDMzMCA0MzggMzU0TDQzMiAzODBMNDM3IDM5NUw0MjQgNDA1TDQxNCA0MzBMMzkzIDQ0MkwzNzAgNDI5TDM1NCA0MTRNMzU5IDM2MEwzNzggMzY1TTQwNSAzNjVMNDI1IDM2MU0zOTQgMzcwTDM4OSAzOTFMNDAwIDM5NU0zOTAgNDEyTDQxMyA0MTEiLz4KICA8IS0tIEFubmEncyBsZWZ0IHNob3VsZGVyIGFuZCB0aGUgZW1icmFjaW5nIGFybXMgYXJvdW5kIGhlciB3YWlzdC4gLS0+CiAgPHBhdGggZD0iTTI4MyA0NjlMMjUwIDQ4N1EyMjAgNTA0IDIwOCA1NDVMMTkxIDYxMlExNzYgNjU2IDE5MCA2ODRRMTk3IDcwNCAyMjIgNzExTDI1MyA3MjBNMjI1IDUyOUwyMTAgNTk1TDIwMyA2MzNRMjAyIDY1MSAyMTYgNjYyIi8+CiAgPHBhdGggZD0iTTIzNiA2NDVMMjU1IDYyNUwyNzMgNjE5UTI4MyA2MjAgMjc2IDYzMkwyNjIgNjQ2TDI3OSA2NTNMMzEyIDY2MFEzMjYgNjY0IDMyNCA2NzFMMjgxIDY2NkwzMTkgNjc4UTMzNSA2ODIgMzI3IDY5MEwyNzcgNjc5TDMwOCA2OTdRMzE5IDcwNiAzMDcgNzA5TDI2NyA2OTFMMjg0IDcxM1EyODkgNzI0IDI3OCA3MjRMMjUzIDcwOEwyMzggNzAzTDIyMiA2ODlMMjE1IDY3MFoiLz4KICA8IS0tIFRoZSBwcm9taW5lbnQgYmVudCBmb3JlYXJtIGxlYWRzIHRvIHRoZWlyIGpvaW5lZCBoYW5kcy4gLS0+CiAgPHBhdGggZD0iTTQyNCA0NzlRNDQ3IDQ3NCA0NzQgNDkwTDUxNyA1MjZMNTU5IDU2MlE1OTQgNTg3IDYyMiA1OTNRNjUzIDU5NyA2ODMgNTgxTDczMSA1NDhRNzQ2IDUzNyA3NTQgNTE5TDc2MyA0OTlMNzU2IDQ4Mkw3NDcgNDcwTDc0MCA0NDhRNzM2IDQzOCA3MzIgNDQzTDczNiA0NzBMNzM2IDQ5M0w3MjcgNTEwTDY4NSA1MzVMNjM1IDU1OFE2MjEgNTYzIDYwNyA1NTVMNTcwIDUyOEw1MjkgNTAwUTQ5MyA0NzYgNDY3IDQ3MyIvPgogIDxwYXRoIGQ9Ik00MzEgNDg1UTQxMiA0OTYgNDEzIDUyM1E0MTYgNTUxIDQ0MyA1NjVMNDkwIDU5MEw1NTAgNjE3UTU4NiA2MzQgNjIyIDYyNlE2NTMgNjIyIDY5MCA2MDNMNzQ3IDU3M1E3NjggNTYxIDc3OCA1NDQiLz4KICA8cGF0aCBkPSJNNzUwIDQ2MEw3NjUgNDQxUTc3NiA0MjkgNzgzIDQzNkw3NzUgNDUxTDc5MSA0MzhRODAwIDQzNCA4MDQgNDQyTDc5MiA0NTdMODA1IDQ1MFE4MTUgNDUwIDgxNSA0NjNMODAzIDQ3NVE4MjEgNDY4IDgxOCA0ODZMODA3IDQ5OVE4MTkgNTAzIDgxMSA1MTZMNzk1IDUzNUw3NzcgNTQyTDc2NSA1MzFNNzc2IDQ1Nkw3OTAgNDYwTTc4MiA0NzJMODAxIDQ3OE03ODIgNDg5TDgwMCA0OTZNNzgwIDUwN0w3OTQgNTE0TTc3OCA1NDRMNzkxIDU1MUw4MTAgNTM0TDgxMyA1MjEiLz4KICA8IS0tIERyZXNzIGZvbGxvd3MgdGhlIGZvcndhcmQgdG9yc287IHRoZSBzYW1lIHdpZGUgbHVuZ2UgYXMgdGhlIHBob3RvZ3JhcGguIC0tPgogIDxwYXRoIGQ9Ik0zNTEgNDYzTDM3MyA0ODlMNDEyIDQ4NE0yNTAgNTQ4TDI1OCA2MDRMMjU1IDYyN00yNzAgNzI0TDI1OSA3NjZRMjQ1IDc5MyAyMzIgODI2TDIxNiA4NjhRMjUzIDg5MyAyODcgOTA2TDMzOCA5MjRMMzg5IDkyNEw0MTUgOTA5TDQ1MiA5MjFMNDc4IDkzNEw1MTYgOTUzUTUwNSA5MjQgNDkzIDg5OEw0ODMgODYxTDQ3MyA4MjNMNDY2IDc4Mkw0NzQgNzQ4TDQ4MiA2OThMNDg5IDY0N0w0OTIgNjAyIi8+CiAgPHBhdGggZD0iTTI1OCA3NjdRMzE5IDgwMCAzNzQgNzkxTDQ2MiA3NzVNMjUxIDc5MFEzMjMgODIyIDM5MSA4MTNMNDY5IDc5NU0yMzkgODIwUTMwNyA4NDggMzczIDg0NEw0NzYgODE5TTIyNyA4NDdRMjkyIDg3NiAzNTYgODczTDQ3OSA4NDhNMzM3IDkyNUwzMjggMTAxOEwzMzAgMTEyMkwzNDAgMTE5OEwzNjggMTIwM0wzOTEgMTE2M0wzODkgMTA4MkwzOTMgMTAwMUw0MTEgOTQyIi8+CiAgPCEtLSBBbm5hJ3MgYmFjayBsZWcgYW5kIHNob2UsIGFuZCBoZXIgbG9uZyBmb3J3YXJkIGxlZyBhbmQgYW5rbGUgc3RyYXAuIC0tPgogIDxwYXRoIGQ9Ik0yMTYgODY4UTE5NyA5MTEgMTg1IDk1NFExNzQgOTg2IDE4NiAxMDEzTDIxOCAxMDUzTDIzOSAxMDc2TDI1OCAxMDgxTTI1OCAxMDgxTDI1MyAxMDQwTDI2MCA5ODRMMjc2IDkxMyIvPgogIDxwYXRoIGQ9Ik0zMjQgMTIwMEwzMTEgMTIwMkwzMDAgMTIxNlEyOTAgMTIyOCAzMDUgMTI0MEwzMjYgMTI1MlEzNDIgMTI1OCAzNTMgMTI0OEwzNjcgMTIyOUwzNzcgMTE5M00zMTYgMTIxMEwzMzIgMTIyNEwzNTMgMTIxME0zMDUgMTIyMkwzMjQgMTIzOSIvPgogIDxwYXRoIGQ9Ik00MTQgOTEzUTQzOCA5MDggNDYwIDkzMUw1MDIgOTc4TDU0OSAxMDM1TDU5OCAxMTAxTDY0MiAxMTY0TDY3NyAxMjIxTDY5MCAxMjUyTDcxMSAxMjgzTDczMyAxMzA3TDc1MiAxMzMzUTc2NCAxMzQ5IDc1MCAxMzU3UTczOCAxMzYxIDcyMiAxMzQ2TDcwMSAxMzIzTDY4NSAxMjk5TDY3MSAxMjY3TDY1NCAxMjM4TDYwNCAxMTgwTDU1NCAxMTIyTDUwOCAxMDY1TDQ2MCAxMDA0TDQxOCA5NThMNDAyIDk0NSIvPgogIDxwYXRoIGQ9Ik02NzMgMTIzN0w2ODcgMTI2MEw3MDQgMTI2OUw3MTUgMTI1NU02OTIgMTI4NEw3MTAgMTI5NUw3MzIgMTI3OU03MTAgMTMwMEw3MjEgMTMyOUw3NDYgMTM0OCIvPgo8L3N2Zz4K';
  const still=()=>media.matches||document.documentElement.dataset.motion==='reduced';
  function resize(){
   width=hero.clientWidth;height=hero.clientHeight;const ratio=Math.min(devicePixelRatio||1,2);
   canvas.width=Math.round(width*ratio);canvas.height=Math.round(height*ratio);ctx.setTransform(ratio,0,0,ratio,0,0);
   const count=logoPoints.length?(width<700?520:900):Math.min(180,Math.max(65,Math.round(width*height/6000)));
   stars=Array.from({length:count},(_,i)=>({u:(i*.61803398875)%1,lane:i%2?1:-1,spread:((Math.sin(i*269.5+38.1)*19341.147%1+1)%1)*2-1,r:.5+(i*7%13)/13*.9,speed:17+(i%5),phase:i*1.79,spark:i%35===0,target:logoPoints.length?logoPoints[Math.floor(i*logoPoints.length/count)]:null}));
  }
  function wave(u,star){
   const turn=u*Math.PI*2-time*.2;
   return height*(.53+Math.sin(turn)*.15+Math.sin(u*Math.PI*4+time*.16)*.025+star.lane*Math.cos(turn)*.045+star.spread*.045);
  }
  function paint(now){
   frame=0;if(removed||!visible||document.hidden||still()){last=0;ctx.clearRect(0,0,width,height);return;}
   frame=requestAnimationFrame(paint);if(document.querySelector('dialog.aura-welcome[open]')){last=0;return;}if(last&&now-last<32)return;
   const delta=last?Math.min((now-last)/1000,.07):0;last=now;time+=delta;ctx.clearRect(0,0,width,height);
   const cycle=time%22,smooth=t=>{t=Math.max(0,Math.min(1,t));return t*t*t*(t*(t*6-15)+10);};
   const morph=logoPoints.length?(cycle<4?0:cycle<8?smooth((cycle-4)/4):cycle<14?1:cycle<18?1-smooth((cycle-14)/4):0):0;
   const phase=cycle<4||cycle>=18?'wave':cycle<8?'gather':cycle<14?'logo':'release';
   if(canvas.dataset.phase!==phase)canvas.dataset.phase=phase;
   const logoWidth=width<600?Math.min(115,width*.29):Math.min(200,Math.max(140,width*.135));
   const centerX=width*(width<600?.79:.85),centerY=Math.max(height*(width<600?.19:.23),logoWidth*poseAspect*.5+20);
   for(const star of stars){
    // Shared, gently pulsing travel keeps the particles dancing as one wave.
    star.u=(star.u+star.speed*(.8+.2*Math.sin(time*.8))*delta/Math.max(width,1))%1;
    const waveX=star.u*width,waveY=wave(star.u,star);
    star.x=waveX*(1-morph)+(centerX+(star.target?.x||0)*logoWidth)*morph;
    star.y=waveY*(1-morph)+(centerY+(star.target?.y||0)*logoWidth*poseAspect)*morph;
    const edge=Math.min(1,star.u*15,(1-star.u)*15);
    const alpha=(.22+.35*(.5+.5*Math.sin(time*.85+star.phase)))*(star.x<width*.52?.55:1)*edge*(1-morph)+(.6+.3*(.5+.5*Math.sin(time*.8+star.phase)))*morph;
    ctx.fillStyle=`rgba(248,239,229,${alpha})`;
    if(star.spark){
     const size=star.r*2.8;ctx.save();ctx.translate(star.x,star.y);ctx.beginPath();ctx.moveTo(0,-size);ctx.quadraticCurveTo(size*.15,-size*.15,size,0);ctx.quadraticCurveTo(size*.15,size*.15,0,size);ctx.quadraticCurveTo(-size*.15,size*.15,-size,0);ctx.quadraticCurveTo(-size*.15,-size*.15,0,-size);ctx.fill();ctx.restore();
     const glow=ctx.createRadialGradient(star.x,star.y,0,star.x,star.y,size*3);glow.addColorStop(0,`rgba(227,185,165,${alpha*.22})`);glow.addColorStop(1,'rgba(227,185,165,0)');ctx.fillStyle=glow;ctx.fillRect(star.x-size*3,star.y-size*3,size*6,size*6);
    }else{ctx.beginPath();ctx.arc(star.x,star.y,star.r,0,Math.PI*2);ctx.fill();}
    if(morph<.98){ctx.strokeStyle=`rgba(227,185,165,${alpha*.2*(1-morph)})`;ctx.lineWidth=.6;ctx.beginPath();ctx.moveTo(star.x,star.y);ctx.lineTo(star.x-9*(1-morph),star.y+(wave(star.u-9/Math.max(width,1),star)-waveY)*(1-morph));ctx.stroke();}
   }
  }
  function sync(){cancelAnimationFrame(frame);frame=0;last=0;if(!removed&&visible&&!document.hidden&&!still()){canvas.hidden=false;frame=requestAnimationFrame(paint);}else{canvas.hidden=true;ctx.clearRect(0,0,width,height);}}
  resize();const sizeObserver=new ResizeObserver(resize);sizeObserver.observe(hero);
  const intersection=new IntersectionObserver(entries=>{visible=entries[0].isIntersecting;sync();});intersection.observe(hero);
  const motionObserver=new MutationObserver(sync);motionObserver.observe(document.documentElement,{attributes:true,attributeFilter:['data-motion']});
  document.addEventListener('visibilitychange',sync);media.addEventListener('change',sync);sync();
  dispose=()=>{removed=true;logo.onload=null;cancelAnimationFrame(frame);sizeObserver.disconnect();intersection.disconnect();motionObserver.disconnect();document.removeEventListener('visibilitychange',sync);media.removeEventListener('change',sync);canvas.remove();};
 }
 new MutationObserver(mount).observe(document.getElementById('app'),{childList:true});mount();
})();
