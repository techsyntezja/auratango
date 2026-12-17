// Basic consent mode: no third-party scripts or requests before analytics opt-in.
(() => {
 const config=window.AURA_ANALYTICS||{},key='aura-cookie-notice-v1';
 const valid={ga:/^G-[A-Z0-9]+$/.test(config.googleAnalyticsId||''),gtm:/^GTM-[A-Z0-9]+$/.test(config.googleTagManagerId||''),clarity:/^[a-z0-9]{5,30}$/i.test(config.clarityProjectId||'')};
 const available=config.enabled===true&&location.protocol==='https:'&&config.allowedHosts?.includes(location.hostname)&&Object.values(valid).some(Boolean);
 const privatePage=()=>/(?:[?&])cms(?:=|&|$)/.test(location.search||'')||/^\/(member|studio|login|enrol|book|checkout|payment|receipt|request|invitation|confirmation|backstage|admin|dashboard|content-studio|api)([/.]|$)/.test(location.pathname)||/^#\/(member|studio|login|enrol|book|checkout|payment|receipt|request|invitation|confirmation)(\/|$)/.test(location.hash);
 const consent=()=>{try{const c=JSON.parse(localStorage.getItem(key)||'null');return c?.analytics===true&&c.essential===true&&Number.isFinite(c.savedAt)&&c.savedAt<=Date.now()&&Date.now()-c.savedAt<180*86400000;}catch{return false;}};
 let loaded=false,lastPath='',scheduled=false;
 function script(src){const el=document.createElement('script');el.async=true;el.src=src;document.head.append(el);}
 function routePath(){const page=(location.hash.startsWith('#/')?location.hash.slice(2):location.pathname.slice(1)).split('/')[0];return '/'+(/^[a-z-]+$/.test(page)?page:'');}
 function pageView(){
  if(!loaded||!consent()||privatePage())return;
  const path=routePath();if(path===lastPath)return;lastPath=path;
  const values={page_location:location.origin+path,page_title:'AuraTango '+path,page_referrer:''};
  window.dataLayer.push({event:'aura_page_view',...values});
  if(valid.ga&&!config.googleAnalyticsViaTagManager)window.gtag('event','page_view',{...values,send_to:config.googleAnalyticsId});
 }
 function sync(){
  if(!available)return;
  // Drop already-loaded trackers on withdrawal or before entering private forms.
  // No reload happens in the disabled prelaunch configuration.
  if(loaded&&(!consent()||privatePage())){if(!consent()){if(valid.ga)window['ga-disable-'+config.googleAnalyticsId]=true;window.gtag('consent','update',{analytics_storage:'denied',ad_storage:'denied',ad_user_data:'denied',ad_personalization:'denied'});if(valid.clarity&&!config.clarityViaTagManager)window.clarity('consentv2',{analytics_Storage:'denied',ad_Storage:'denied'});}location.reload();return;}
  if(!consent()||privatePage()||loaded)return;
  loaded=true;
  window.dataLayer=window.dataLayer||[];
  window.gtag=window.gtag||function(){window.dataLayer.push(arguments);};
  window.gtag('consent','default',{analytics_storage:'denied',ad_storage:'denied',ad_user_data:'denied',ad_personalization:'denied'});
  window.gtag('consent','update',{analytics_storage:'granted'});
  window.gtag('set',{page_location:location.origin+routePath(),page_referrer:''});
  if(valid.ga&&!config.googleAnalyticsViaTagManager){
   window.gtag('js',new Date());window.gtag('config',config.googleAnalyticsId,{send_page_view:false,allow_google_signals:false,allow_ad_personalization_signals:false});
   script('https://www.googletagmanager.com/gtag/js?id='+config.googleAnalyticsId);
  }
  if(valid.gtm){window.dataLayer.push({'gtm.start':Date.now(),event:'gtm.js'});script('https://www.googletagmanager.com/gtm.js?id='+config.googleTagManagerId);}
  if(valid.clarity&&!config.clarityViaTagManager){
   document.body.setAttribute('data-clarity-mask','true');
   window.clarity=window.clarity||function(){(window.clarity.q=window.clarity.q||[]).push(arguments);};
   window.clarity('consentv2',{analytics_Storage:'granted',ad_Storage:'denied'});
   script('https://www.clarity.ms/tag/'+config.clarityProjectId);
  }
  pageView();
 }
 window.auraAnalytics={available,refresh:sync};
 if(available){
  const words=(...values)=>L(...values);
  window.saveAnalyticsChoice=function(analytics){
   try{localStorage.setItem(key,JSON.stringify({version:2,essential:true,analytics:analytics===true,marketing:false,savedAt:Date.now()}));}catch{return;}
   window.auraCookieNoticeDismissed=true;closeModal();renderCookieNotice();window.dispatchEvent(new Event('aura:cookie-consent'));
  };
  window.showCookiePreferences=function(){
   modal(words('Cookie preferences','Preferencje cookies','Настройки cookies','Налаштування cookies'),
    '<p>'+words('Essential storage supports sign-in and booking. Optional Google Analytics and Microsoft Clarity help us understand visits and improve the website. Advertising tracking remains off.','Niezbędna pamięć obsługuje logowanie i rezerwacje. Opcjonalne Google Analytics i Microsoft Clarity pomagają ulepszać stronę. Śledzenie reklamowe pozostaje wyłączone.','Необходимое хранение обеспечивает вход и бронирование. Необязательные Google Analytics и Microsoft Clarity помогают улучшать сайт. Рекламное отслеживание отключено.','Необхідне зберігання забезпечує вхід і бронювання. Необов’язкові Google Analytics і Microsoft Clarity допомагають покращувати сайт. Рекламне відстеження вимкнено.')+'</p><div class="button-row"><button class="btn light" onclick="saveAnalyticsChoice(false)">'+words('Essential only','Tylko niezbędne','Только необходимые','Лише необхідні')+'</button><button class="btn" onclick="saveAnalyticsChoice(true)">'+words('Allow analytics','Zezwól na analitykę','Разрешить аналитику','Дозволити аналітику')+'</button></div>');
  };
  const cookiePreferencesWithoutStyle=window.showCookiePreferences;
  window.showCookiePreferences=function(){cookiePreferencesWithoutStyle();document.querySelector('#modal-root .modal')?.classList.add('cookie-preferences-modal');};
  window.renderCookieNotice=function(){
   const root=document.getElementById('cookie-notice-root');if(!root)return;
   if(cookieNoticeSaved()||window.auraCookieNoticeDismissed){root.replaceChildren();return;}
   root.innerHTML='<section class="cookie-notice" role="region" aria-label="Cookies"><div><h2>'+words('Cookies & privacy','Cookies i prywatność','Cookies и конфиденциальность','Cookies та приватність')+'</h2><p>'+words('Choose whether to allow optional visit analytics. Essential features work with either choice.','Wybierz, czy zezwalasz na opcjonalną analitykę. Niezbędne funkcje działają przy każdym wyborze.','Выберите, разрешить ли необязательную аналитику. Основные функции работают при любом выборе.','Оберіть, чи дозволити необов’язкову аналітику. Основні функції працюють за будь-якого вибору.')+' <a href="/privacy.html">'+words('Privacy policy','Polityka prywatności','Политика конфиденциальности','Політика приватності')+'</a></p></div><div class="cookie-actions"><button class="btn light" onclick="saveAnalyticsChoice(false)">'+words('Essential only','Tylko niezbędne','Только необходимые','Лише необхідні')+'</button><button class="btn" onclick="saveAnalyticsChoice(true)">'+words('Allow analytics','Zezwól na analitykę','Разрешить аналитику','Дозволити аналітику')+'</button></div></section>';
  };
  renderCookieNotice();
 }
 window.addEventListener('aura:cookie-consent',sync);
 window.addEventListener('storage',event=>{if(event.key===key)sync();});
 window.addEventListener('hashchange',()=>{sync();if(!scheduled){scheduled=true;requestAnimationFrame(()=>{scheduled=false;pageView();});}});
 sync();
})();
