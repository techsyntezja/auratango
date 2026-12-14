// UI labels omit a final full stop; prose, questions and ellipses retain theirs.
(() => {
 const selector='h1,h2,h3,h4,h5,h6,button,a.btn,a.text-link,a.menu-link,.eyebrow,.label,.pill,.breadcrumb,figcaption';
 const excluded='svg,script,style,textarea,input,pre,code,p,[contenteditable="true"]';
 const trim=value=>String(value).replace(/(^|[^.])\.(\s*)$/u,'$1$2');
 function normalize(root=document){
  for(const el of root.querySelectorAll(selector)){
   if(el.closest(excluded))continue;
   const walker=document.createTreeWalker(el,NodeFilter.SHOW_TEXT);
   const nodes=[];let node;
   while((node=walker.nextNode()))if(node.nodeValue.trim()&&!node.parentElement.closest(excluded))nodes.push(node);
   const last=nodes.at(-1);if(!last)continue;
   // A card button may contain explanatory prose after its heading.
   const visibleText=el.textContent.trim();
   if(!visibleText.endsWith(last.nodeValue.trim()))continue;
   const next=trim(last.nodeValue);if(next!==last.nodeValue)last.nodeValue=next;
   const name=el.getAttribute('aria-label');
   if(name&&name.trim()===visibleText)el.setAttribute('aria-label',trim(name));
  }
 }
 window.auraNormalizeUI=normalize;
 function start(){
  normalize();
  let queued=false;
  const observer=new MutationObserver(()=>{
   if(queued)return;queued=true;
   queueMicrotask(()=>{queued=false;normalize();});
  });
  for(const id of ['app','modal-root','cookie-notice-root']){
   const root=document.getElementById(id);
   if(root)observer.observe(root,{childList:true,characterData:true,subtree:true});
  }
 }
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',start,{once:true});else start();
})();
