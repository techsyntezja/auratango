
/* Readable display controls. Business state and customer flows are untouched. */
(function(){
 'use strict';
 const KEY='auratango-display-v1';
 let prefs={type:'standard',motion:'system'};
 try{const saved=JSON.parse(localStorage.getItem(KEY)||'{}');if(['standard','large'].includes(saved.type))prefs.type=saved.type;if(['system','reduced'].includes(saved.motion))prefs.motion=saved.motion;}catch(e){}
 const text=(en,pl,ru,uk)=>typeof L==='function'?L(en,pl,ru,uk):en;
 function apply(){document.documentElement.dataset.type=prefs.type;document.documentElement.dataset.motion=prefs.motion;if(prefs.motion==='reduced'&&document.getAnimations)document.getAnimations().forEach(a=>a.cancel());try{localStorage.setItem(KEY,JSON.stringify(prefs))}catch(e){}}
 apply();
 window.auraDisplaySettings=function(){
  modal(text('Make yourself comfortable.','Poczuj się swobodnie.','Устройтесь поудобнее.','Влаштуйтеся зручніше.'),
  `<p>${text('Clear words, a little more space, and movement on your terms. These settings stay in this browser where local storage is available.','Czytelny tekst, więcej przestrzeni i ruch na Twoich zasadach. Ustawienia zostają w tej przeglądarce, jeśli dostępna jest pamięć lokalna.','Чёткий текст, больше пространства и движение на ваших условиях. Настройки сохраняются в этом браузере, если доступно локальное хранилище.','Чіткий текст, більше простору й рух на ваших умовах. Налаштування зберігаються в цьому браузері, якщо доступне локальне сховище.')}</p>
  <h3 style="margin-top:26px">${text('Reading size','Rozmiar tekstu','Размер текста','Розмір тексту')}</h3>
  <div class="reading-options"><button class="reading-option" aria-pressed="${prefs.type==='standard'}" onclick="auraSetDisplay('type','standard')"><strong>${text('Comfortable','Wygodny','Удобный','Зручний')}</strong><small>${text('Readable text with a balanced layout.','Czytelny tekst i przejrzysty układ.','Читаемый текст и сбалансированный макет.','Читабельний текст і збалансований макет.')}</small></button><button class="reading-option" aria-pressed="${prefs.type==='large'}" onclick="auraSetDisplay('type','large')"><strong>${text('A little larger','Nieco większy','Немного крупнее','Трохи більший')}</strong><small>${text('More generous text on every page.','Większy tekst na każdej stronie.','Более крупный текст на каждой странице.','Більший текст на кожній сторінці.')}</small></button></div>
  <h3>${text('Animation','Animacje','Анимация','Анімація')}</h3>
  <div class="reading-options"><button class="reading-option" aria-pressed="${prefs.motion==='system'}" onclick="auraSetDisplay('motion','system')"><strong>${text('Gentle movement','Subtelny ruch','Мягкое движение','М’який рух')}</strong><small>${text('Follows your device’s reduced-motion preference.','Respektuje ograniczenie ruchu ustawione na urządzeniu.','Учитывает настройку уменьшения движения на устройстве.','Враховує налаштування зменшення руху на пристрої.')}</small></button><button class="reading-option" aria-pressed="${prefs.motion==='reduced'}" onclick="auraSetDisplay('motion','reduced')"><strong>${text('Still & calm','Spokojnie i bez ruchu','Спокойно и без движения','Спокійно й без руху')}</strong><small>${text('Turn off decorative motion and transitions.','Wyłącz dekoracyjny ruch i przejścia.','Выключить декоративное движение и переходы.','Вимкнути декоративний рух і переходи.')}</small></button></div>
  <div class="reading-preview">${text('Come for the dance. Stay for the feeling. There is room here for your first step—and for whatever comes after.','Przyjdź dla tańca. Zostań dla emocji. Jest tu miejsce na Twój pierwszy krok — i na wszystko, co będzie dalej.','Приходите ради танца. Оставайтесь ради чувств. Здесь есть место вашему первому шагу — и всему, что будет дальше.','Приходьте заради танцю. Залишайтеся заради почуттів. Тут є місце вашому першому кроку — і всьому, що буде далі.')}</div>
  <div class="modal-actions"><button class="btn" onclick="closeModal()">${text('Back to my tango','Wracam do tanga','Вернуться к танго','Повернутися до танго')} ${I('check')}</button></div>`,true);
 };
 window.auraSetDisplay=function(key,value){if(key==='type'&&['standard','large'].includes(value))prefs.type=value;else if(key==='motion'&&['system','reduced'].includes(value))prefs.motion=value;else return;apply();auraDisplaySettings()};
 const skip=document.querySelector('a[href="#main"]');
 if(skip)skip.addEventListener('click',e=>{e.preventDefault();const main=document.getElementById('main');if(main){main.focus({preventScroll:true});main.scrollIntoView({block:'start',behavior:'auto'})}});
 let lastAnimated=null;
 const motionQuery=matchMedia('(prefers-reduced-motion:reduce)');
 motionQuery.addEventListener?.('change',()=>{if(motionQuery.matches&&document.getAnimations)document.getAnimations().forEach(a=>a.cancel())});
 const cardArrival=('IntersectionObserver' in window)?new IntersectionObserver(entries=>{
  entries.forEach(({target,isIntersecting})=>{
   if(!isIntersecting)return;
   cardArrival.unobserve(target);
   if(prefs.motion!=='reduced'&&!motionQuery.matches){
    target.classList.add('visible');
    // Arrival is handled by editorial-motion.js.
   }
  });
 },{threshold:.1}):null;
 function refine(root=document){
  document.querySelectorAll('.table-scroll').forEach(el=>{if(el.scrollWidth>el.clientWidth+2){el.tabIndex=0;el.setAttribute('role','region');el.setAttribute('aria-label',text('Table — scroll sideways to see every column','Tabela — przewiń w bok, aby zobaczyć wszystkie kolumny','Таблица — прокрутите в сторону, чтобы увидеть все столбцы','Таблиця — прокрутіть убік, щоб побачити всі стовпці'));}el.querySelectorAll('th').forEach(th=>th.setAttribute('scope','col'))});
  if(cardArrival)document.querySelectorAll('.reveal,.image-event,.essay-card').forEach(el=>{if(!el.dataset.clarityObserved){el.dataset.clarityObserved='1';cardArrival.observe(el)}});
  // Adapt data-heavy pages without hiding text to conceal overflow.
  const p=typeof route==='function'?route():'/';document.body.dataset.page=p.split('/')[1]||'home';
  document.querySelectorAll('button:not([type])').forEach(b=>{if(!b.closest('form'))b.type='button'});
  const main=document.getElementById('main');
  if(main&&main!==lastAnimated){
   lastAnimated=main;
   if(prefs.motion!=='reduced'&&!matchMedia('(prefers-reduced-motion:reduce)').matches){
    const visible=[...main.querySelectorAll('.page-head .wrap,.rouge-copy,.aura-touch-hero .wrap')];
    // Keep headings on the same cadence as section reveals.
   }
  }
 }
 // Called after each existing route render and dialog without replacing handlers.
 let queued=false;
 const observer=new MutationObserver(()=>{if(queued)return;queued=true;requestAnimationFrame(()=>{queued=false;refine()})});
 observer.observe(document.getElementById('app'),{childList:true,subtree:true});
 observer.observe(document.getElementById('modal-root'),{childList:true,subtree:true});
 window.addEventListener('resize',()=>refine(),{passive:true});
 refine();
 window.auraClarityRefresh=refine;
})();

