// Bring newly displayed booking failures into view without clearing entered data.
(()=>{const messages=new WeakMap();let queued=false;
function reveal(){queued=false;for(const el of document.querySelectorAll('#main .error,#modal-root .error')){const message=el.textContent.trim();if(!message){messages.delete(el);continue;}if(messages.get(el)===message)continue;messages.set(el,message);if(el.getClientRects().length===0)continue;el.setAttribute('role','alert');el.setAttribute('tabindex','-1');el.focus({preventScroll:true});el.scrollIntoView({block:'nearest',behavior:'auto'});}}
new MutationObserver(()=>{if(!queued){queued=true;requestAnimationFrame(reveal);}}).observe(document.body,{childList:true,subtree:true,characterData:true});
})();
