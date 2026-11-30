// User-supplied recording: try playback on arrival, respecting browser autoplay rules.
import {configured,config,load} from './cms-api.js';
import {defaultMusic,musicSettings} from './music-settings.js';
(() => {
 if (window.parent !== window) return;
 const button=document.createElement('button'); button.type='button'; button.className='tango-sound';
 button.innerHTML='<span class="tango-sound-bars" aria-hidden="true"><i></i><i></i><i></i><i></i></span><span class="tango-sound-label"></span>';
 button.setAttribute('aria-pressed','false'); document.body.append(button);
 const audio=new Audio('/media/la-cumparsita.mp3');
 audio.preload='none';audio.loop=true;audio.volume=.3;
 audio.hidden=true;audio.setAttribute('aria-hidden','true');document.body.append(audio);
 // A modal dialog sits above every body overlay. Keep the sound control in that
 // top layer during the welcome, then return it to the site when it closes.
 function placeControl(){
  const splash=document.querySelector('dialog.aura-welcome[open]:not([data-loading-intro])');
  const host=splash||document.body;
  if(button.parentElement!==host)host.append(button);
  button.classList.toggle('on-welcome',!!splash);
 }
 new MutationObserver(placeControl).observe(document.body,{childList:true});placeControl();
 let wanted=false,busy=false,hiddenPause=false,autoPending=true,settings=defaultMusic,ready=false,settingsKey='';
 function stop(){autoPending=false;wanted=false;hiddenPause=false;audio.pause();label();}
 function label() {
  const language=(document.documentElement.lang||'en').slice(0,2);
  const labels={en:['Sound on','Sound off'],pl:['Włącz dźwięk','Wyłącz dźwięk'],ru:['Включить звук','Выключить звук'],uk:['Увімкнути звук','Вимкнути звук']};
  const text=(labels[language]||labels.en)[wanted?1:0];
  button.querySelector('.tango-sound-label').textContent=text;button.setAttribute('aria-label',text+' · '+settings.title);button.setAttribute('aria-pressed',String(wanted));
 }
 async function toggle() {
  if(!ready||!settings.enabled)return;
  autoPending=false;
  if(busy)return;
  if(wanted){stop();return;}
  busy=true;
  try{await audio.play();wanted=true;}
  catch{wanted=false;audio.pause();}
  finally{busy=false;label();}
 }
 button.addEventListener('click',toggle);
 async function startOnArrival(){
  if(!ready||!settings.enabled||!autoPending||busy||document.hidden)return;
  busy=true;
  try{
   audio.currentTime=0;
   await audio.play();
   if(!autoPending){audio.pause();return;}
   wanted=true;autoPending=false;
  }catch{
   // A fresh browser may require a real user gesture before audible playback.
   wanted=false;
  }finally{busy=false;label();}
 }
 function firstInteraction(event){
  if(event.target.closest?.('.tango-sound'))return;
  if(event.type==='keydown'&&(event.ctrlKey||event.metaKey||event.altKey))return;
  startOnArrival();
 }
 document.addEventListener('pointerdown',firstInteraction,{capture:true,passive:true});
 document.addEventListener('keydown',firstInteraction,{capture:true});
 audio.addEventListener('error',stop);
 document.addEventListener('visibilitychange',async()=>{
  if(!wanted)return;
  if(document.hidden){hiddenPause=true;audio.pause();}
  else if(hiddenPause){hiddenPause=false;try{await audio.play();}catch{stop();}}
 });
 document.addEventListener('play',event=>{if(event.target!==audio&&event.target instanceof HTMLMediaElement&&!event.target.hasAttribute('data-aura-intro')&&wanted)stop();},true);
 new MutationObserver(()=>{if(document.querySelector('.modal iframe')&&wanted)stop();}).observe(document.getElementById('modal-root'),{childList:true,subtree:true});
 window.addEventListener('pagehide',stop);
 new MutationObserver(label).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});label();
 function configureMusic(value){
  let next;try{next=musicSettings(value,config.supabaseUrl);}catch{next={...defaultMusic};}
  const key=JSON.stringify(next);if(ready&&settingsKey===key)return;
  const first=!ready,wasPlaying=wanted,changed=audio.getAttribute('src')!==next.src;
  settings=next;settingsKey=key;ready=true;
  if(changed){audio.pause();audio.src=next.src;wanted=false;}
  audio.volume=next.volume/100;button.hidden=!next.enabled;
  if(!next.enabled){stop();audio.preload='none';}
  else{
   audio.preload=next.autoplay?'auto':'none';
   if(first){autoPending=next.autoplay;startOnArrival();}
   else if(changed&&wasPlaying){autoPending=true;startOnArrival();}
  }
  label();
 }
 window.auraSetMusicSettings=configureMusic;
 if(configured)load().then(row=>configureMusic(row.published?.music)).catch(()=>configureMusic());
 else configureMusic();
})();
