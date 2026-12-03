// Keep the opened heading visible after another panel collapses above it.
(() => {
 let timer;
 document.addEventListener('toggle',event=>{
  const panel=event.target;
  if(!panel.matches?.('.package-accordion[open]'))return;
  clearTimeout(timer);
  timer=setTimeout(()=>{
   if(!panel.isConnected||!panel.open)return;
   const summary=panel.querySelector('summary'),header=document.querySelector('.header');
   const target=summary.getBoundingClientRect().top-(header?.getBoundingClientRect().bottom||0)-16;
   if(target<0||target>innerHeight*.35){
    const reduced=matchMedia('(prefers-reduced-motion:reduce)').matches||document.documentElement.dataset.motion==='reduced';
    window.scrollTo({top:Math.max(0,scrollY+target),behavior:reduced?'instant':'smooth'});
   }
  },480);
 },true);
 window.addEventListener('hashchange',()=>clearTimeout(timer));
})();
