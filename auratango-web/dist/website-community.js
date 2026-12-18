const languages=['all','en','pl','ru','uk'];
export function communityItems(value={}){
 value=value&&typeof value==='object'?value:{};
 const list=(kind,max)=>Array.isArray(value[kind])?value[kind].slice(0,max).filter(p=>p&&typeof p.id==='string'&&p.id.length<=80).map(p=>({id:p.id,enabled:p.enabled!==false,language:languages.includes(p.language)?p.language:'all',...(kind==='photos'?{src:typeof p.src==='string'&&/^https:\/\//.test(p.src)?p.src.slice(0,2048):'',alt:String(p.alt||'').slice(0,200),caption:String(p.caption||'').slice(0,300)}:{name:String(p.name||'').slice(0,100),quote:String(p.quote||'').slice(0,2000)})})):[];
 return {photos:list('photos',40),feedback:list('feedback',40)};
}
export function applyWebsiteCommunity(value,language='en'){
 const main=document.querySelector('#app main');if(!main)return;
 const path=location.hash.startsWith('#/')?location.hash.slice(1):location.pathname;
 const existing=main.querySelector('[data-website-community]');
 if(path!=='/'&&path!=='/gallery'){existing?.remove();return;}
 const data=communityItems(value),visible=p=>p.enabled&&(p.language==='all'||p.language===language);
 const photos=data.photos.filter(p=>visible(p)&&p.src&&p.alt.trim()),feedback=path==='/gallery'?[]:data.feedback.filter(p=>visible(p)&&p.name.trim()&&p.quote.trim());
 const empty=main.querySelector('[data-gallery-empty]');if(empty)empty.hidden=photos.length>0;
 const key=JSON.stringify([language,photos,feedback]);if(existing?.dataset.contentKey===key)return;
 existing?.remove();if(!photos.length&&!feedback.length)return;
 const root=document.createElement('div');root.dataset.websiteCommunity='';root.dataset.contentKey=key;
 const titles={en:['Life at AuraTango','What our dancers say'],pl:['Życie w AuraTango','Co mówią nasi tancerze'],ru:['Жизнь AuraTango','Отзывы наших учеников'],uk:['Життя AuraTango','Відгуки наших учнів']}[language]||['Life at AuraTango','What our dancers say'];
 function section(title,kind){const section=document.createElement('section');section.className='section-sm';const wrap=document.createElement('div');wrap.className='wrap';const heading=document.createElement('h2');heading.textContent=title;const grid=document.createElement('div');grid.className='community-grid community-'+kind;wrap.append(heading,grid);section.append(wrap);root.append(section);return grid;}
 if(photos.length){const grid=section(titles[0],'photos');for(const p of photos){const figure=document.createElement('figure'),image=document.createElement('img');image.src=p.src;image.alt=p.alt;image.loading='lazy';image.decoding='async';figure.append(image);if(p.caption){const caption=document.createElement('figcaption');caption.textContent=p.caption;figure.append(caption);}grid.append(figure);}}
 if(feedback.length){const grid=section(titles[1],'feedback');for(const p of feedback){const figure=document.createElement('figure'),quote=document.createElement('blockquote'),name=document.createElement('figcaption');quote.textContent=p.quote;name.textContent=p.name;figure.append(quote,name);grid.append(figure);}}
 main.append(root);
}
