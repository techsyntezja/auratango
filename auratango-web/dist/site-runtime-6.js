const renderBeforePageTitles=render;
function updatePageTitle(){
 const parts=route().split('/').filter(Boolean),page=parts[0]||'home';
 const names={
  home:L('Argentine tango in Warsaw','Tango argentyńskie w Warszawie','Аргентинское танго в Варшаве','Аргентинське танго у Варшаві'),
  story:L('Our story','Nasza historia','Наша история','Наша історія'),
  journal:L('Journal','Dziennik','Журнал','Журнал'),
  guide:L('Your first visit','Twoja pierwsza wizyta','Ваш первый визит','Ваш перший візит'),
  contact:L('Contact','Kontakt','Контакты','Контакти'),
  login:L('Sign in','Logowanie','Вход','Вхід'),
  packages:L('Packages','Pakiety','Абонементы','Абонементи')
 };
 const heading=document.querySelector('#main h1')?.innerText.trim().replace(/\s+/g,' ');
 const title=parts.length>1?heading||names[page]:names[page]||heading;
 document.title=(title||parts.join(' · ')||'AuraTango')+' | AuraTango';
}
render=function(){renderBeforePageTitles();updatePageTitle();};
updatePageTitle();
const editorialRouteAssets=new Map();
function loadEditorialRoute(){
 const page=route().split('/')[1];
 const assets=page==='story'?['/story-redesign.css?v=1','/site-runtime-5.js?v=rick-profile-2']:page==='journal'?['/journal-redesign.css?v=1','/journal-redesign.js?v=1']:null;
 if(!assets||editorialRouteAssets.has(page))return;
 const requestedPage=page;
 const css=document.createElement('link');css.rel='stylesheet';css.href=assets[0];document.head.append(css);
 const script=document.createElement('script');script.src=assets[1];editorialRouteAssets.set(page,'loading');
 script.onload=()=>{editorialRouteAssets.set(requestedPage,'ready');if(route().split('/')[1]===requestedPage)render();};
 script.onerror=()=>{editorialRouteAssets.delete(requestedPage);console.warn('Editorial layout unavailable; showing the core page.');};
 document.body.append(script);
}
const renderBeforeEditorialLoading=render;
render=function(){renderBeforeEditorialLoading();loadEditorialRoute();};
loadEditorialRoute();
