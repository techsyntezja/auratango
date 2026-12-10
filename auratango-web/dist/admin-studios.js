import {classStudios} from './class-studios.js';
import {studioPhone} from './studio-phones.js';
export function setupStudioPhonePanel({getDraft,update,status}){
 const form=document.getElementById('studio-details-form'),fields=document.getElementById('studio-phone-fields');
 function render(){fields.replaceChildren();for(const studio of classStudios){const card=document.createElement('section');card.className='studio-details-card';const title=document.createElement('h3');title.textContent=studio.name;const address=document.createElement('p');address.textContent=studio.address;const label=document.createElement('label');label.textContent='Studio phone number (optional)';const input=document.createElement('input');input.type='tel';input.name=studio.id;input.autocomplete='tel';input.maxLength=40;input.placeholder='+48 123 456 789';input.value=getDraft().studioPhones?.[studio.id]||'';input.oninput=()=>input.setCustomValidity('');label.append(input);card.append(title,address,label);fields.append(card);}}
 form.onsubmit=event=>{event.preventDefault();const phones={};for(const studio of classStudios){const input=form.elements[studio.id];try{const phone=studioPhone(input.value);if(phone)phones[studio.id]=phone.label;}catch(error){input.setCustomValidity(error.message);input.reportValidity();return;}}getDraft().studioPhones=phones;update();status('Studio phone numbers applied to draft. Save draft to keep them, or Publish changes to show them on the website.');};
 return render;
}
