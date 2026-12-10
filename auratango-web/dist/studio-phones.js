export function studioPhone(value){
 const label=String(value??'').trim();if(!label)return null;
 const digits=label.replace(/\D/g,'');
 if(!/^\+?[\d () .-]+$/.test(label)||digits.length<7||digits.length>15||label.length>40)throw Error('Enter a valid studio phone number, or leave it blank.');
 return {label,href:'tel:'+(label.startsWith('+')?'+':'')+digits};
}
export function applyStudioPhones(phones={},root=document){
 for(const host of root.querySelectorAll('[data-studio-phone]')){
  let phone=null;try{phone=studioPhone(phones?.[host.dataset.studioPhone]);}catch{}
  if(!phone){if(host.childNodes.length)host.replaceChildren();host.hidden=true;continue;}
  host.hidden=false;const existing=host.querySelector('a');
  if(existing?.getAttribute('href')===phone.href&&existing.textContent===phone.label)continue;
  const link=host.ownerDocument.createElement('a');link.className='studio-phone-link';link.href=phone.href;link.textContent=phone.label;
  host.replaceChildren(link);
 }
}
