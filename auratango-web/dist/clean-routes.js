// Keep legacy email/bookmark links working while publishing ordinary page URLs.
(() => {
 const legacy = () => {if(!location.hash.startsWith('#/'))return;const target=new URL(location.hash.slice(1),location.origin);for(const [key,value] of new URLSearchParams(location.search))if(!target.searchParams.has(key))target.searchParams.append(key,value);history.replaceState(null,'',target.pathname+target.search+target.hash);};
 legacy();
 let previous = location.href;
 const notify = oldURL => {
  const old = new URL(oldURL); old.hash = old.pathname + old.search;
  previous = location.href;
  window.dispatchEvent(new HashChangeEvent('hashchange',{oldURL:old.href,newURL:location.href}));
  const privatePage = /^\/(member|login|book|checkout|payment|receipt|request|invitation|confirmation|studio)(\/|$)/.test(location.pathname);
  document.querySelector('meta[name="robots"]')?.setAttribute('content',privatePage?'noindex,nofollow':'index,follow');
  let canonical=document.querySelector('link[rel="canonical"]');
  if(!canonical){canonical=document.createElement('link');canonical.rel='canonical';document.head.append(canonical);}
  canonical.href='https://auratango.vercel.app'+location.pathname;
 };
 window.auraNavigate = path => {
  const old=location.href;
  const target=new URL(path.replace(/^#\//,'/'),location.origin);
  if(target.origin!==location.origin)return;
  if(target.href!==old)history.pushState(null,'',target.pathname+target.search);
  notify(old);
 };
 window.addEventListener('popstate',()=>notify(previous));
 window.addEventListener('hashchange',()=>{if(location.hash.startsWith('#/')){const old=previous;legacy();notify(old);}});
 document.addEventListener('click',event=>{
  const link=event.target.closest('a[href]');
  if(!link||event.defaultPrevented||event.button!==0||event.metaKey||event.ctrlKey||event.shiftKey||event.altKey||link.target||link.hasAttribute('download'))return;
  const url=new URL(link.href);
  if(url.origin!==location.origin||(!url.hash.startsWith('#/')&&(url.hash||/\.[a-z0-9]+$/i.test(url.pathname)))||/^\/(api|backstage|content-studio|dashboard)(\/|$)/.test(url.pathname))return;
  event.preventDefault();window.auraNavigate(url.hash.startsWith('#/')?url.hash.slice(1):url.pathname+url.search);
 });
 document.addEventListener('DOMContentLoaded',()=>notify(previous),{once:true});
})();
