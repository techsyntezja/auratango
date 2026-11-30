import {uploadMusic,config} from './cms-api.js';
import {defaultMusic,musicSettings} from './music-settings.js';
export function setupMusicPanel({getDraft,update,status}){
 const form=document.getElementById('music-form'),preview=document.getElementById('music-preview'),file=document.getElementById('music-file'),info=document.getElementById('music-file-info'),upload=document.getElementById('music-upload');
 let source=defaultMusic.src;
 function render(){const value=musicSettings(getDraft().music,config.supabaseUrl);source=value.src;form.elements.title.value=value.title;form.elements.volume.value=value.volume;form.elements.enabled.checked=value.enabled;form.elements.autoplay.checked=value.autoplay;preview.src=source;preview.volume=value.volume/100;info.textContent=source===defaultMusic.src?'Default: La Cumparsita':'Uploaded soundtrack';file.value='';}
 upload.onclick=()=>file.click();
 file.onchange=async()=>{
  const selected=file.files[0];if(!selected)return;
  info.textContent=selected.name+' · '+(selected.size/1048576).toFixed(2)+' MB';upload.disabled=true;
  try{const url=await uploadMusic(selected);source=url;preview.src=url;form.elements.title.value=selected.name.replace(/\.mp3$/i,'');status('Music uploaded. Apply it to draft, then publish when ready.');}
  catch(error){status(error.message);}
  finally{upload.disabled=false;}
 };
 form.elements.volume.oninput=()=>{preview.volume=Number(form.elements.volume.value)/100;document.getElementById('music-volume-value').textContent=form.elements.volume.value+'%';};
 form.onsubmit=event=>{event.preventDefault();try{getDraft().music=musicSettings({src:source,title:form.elements.title.value,volume:Number(form.elements.volume.value),enabled:form.elements.enabled.checked,autoplay:form.elements.autoplay.checked},config.supabaseUrl);update();status('Music applied to draft. Publish changes to update the public website.');}catch(error){status(error.message);}};
 document.getElementById('music-default').onclick=()=>{getDraft().music={...defaultMusic};preview.pause();render();update();status('La Cumparsita restored in draft. Publish changes to make it live.');};
 return ()=>{render();document.getElementById('music-volume-value').textContent=form.elements.volume.value+'%';};
}
