import {setupCommunityPanel} from './admin-community.js?v=1';
import {editorPages} from './editor-pages.js?v=removed-finder-2';
import {setupStudioPhonePanel} from './admin-studios.js';
import {editorUrlAllowed} from './editor-urls.js';
import {setupMusicPanel} from './admin-music.js';
import {classStudios,classesAtStudio,classStudio as classStudioForOverview} from './class-studios.js';
import {configured,staffSession,logout,load,save,upload} from './cms-api.js?v=editor-startup-2';
import {finderVideoUrl,youtubeVideoId} from './finder-videos.js';
import {openTeacherPanel,hasUnsavedTeacherSettings} from './teacher-panel.js';
const $=s=>document.querySelector(s), frame=$('#preview-frame');
let draft={edits:{},theme:{}},published={},selected=null,authenticated=false,dirty=false,workspaceAccess={admin:false,teacher:null,preview:false};
const pages=Object.fromEntries(editorPages);
for(const [path,title] of Object.entries(pages))$('#route').add(new Option(title,path));
function status(text){$('#status').textContent=text;const feedback=$('#edit-feedback');if(feedback)feedback.textContent=text;}
function send(){frame.contentWindow?.postMessage({type:'aura-content',content:draft},location.origin);}
function preview(){const target=new URL($('#route').value,location.origin);target.searchParams.set('cms','1');frame.src=target.pathname+target.search;}
function update(){dirty=true;notifyWorkspace('aura-admin-dirty',{dirty:true});send();status(authenticated?'Unsaved draft changes.':'Local preview — changes are temporary.');changes();}
function changes(){let total=0;const list=$('#change-list');list.replaceChildren();for(const [context,edits]of Object.entries(draft.edits||{}))for(const edit of Object.values(edits)){total++;const row=document.createElement('div');row.className='change';row.textContent=context+' · '+edit.kind+' · '+edit.value;list.append(row);}$('#count').textContent=total+' content changes plus '+Object.keys(draft.theme||{}).length+' brand colours and '+Object.values(draft.finderVideos||{}).reduce((count,links)=>count+Object.keys(links).length,0)+' video links, '+Object.keys(draft.studioPhones||{}).length+' studio phone numbers and '+(draft.community?.photos?.length||0)+' photos, '+(draft.community?.feedback?.length||0)+' customer reviews'+(draft.music?' and website music settings.':'.');}
const embeddedStudio=window.parent!==window;
function notifyWorkspace(type,detail={}){if(embeddedStudio)window.parent.postMessage({type,...detail},location.origin);}
function selectStudioPanel(panel){if(!authenticated||!['editor','theme','studios','videos','music','community','teacher-settings','changes'].includes(panel))return;if(!workspaceAccess.admin&&panel!=='teacher-settings')return;const selected=document.querySelector('[data-tab="'+panel+'"]');if(selected&&!selected.classList.contains('active'))selected.click();}
window.addEventListener('message',event=>{if(event.origin!==location.origin||event.source!==window.parent||!embeddedStudio)return;if(event.data?.type==='aura-admin-panel')selectStudioPanel(event.data.panel);if(event.data?.type==='aura-admin-refresh'){if(dirty||hasUnsavedTeacherSettings())status('Save or publish your changes before refreshing.');else resumeStaffEditor();}});
function openWorkspace(){
  if(!authenticated||(!workspaceAccess.admin&&!workspaceAccess.teacher))return;
  $('#backstage-nav').hidden=false;
  $('#auth').hidden=true;$('#workspace').hidden=false;$('#logout').hidden=!authenticated;

  $('#save').disabled=$('#publish').disabled=!authenticated;
  if(workspaceAccess.admin){preview();renderVideoFields();renderMusicFields();renderStudioPhoneFields();renderCommunityFields();changes();notifyWorkspace('aura-admin-ready');return;}
  $('.toolbar').hidden=true;
  document.querySelectorAll('[data-tab]:not([data-tab=teacher-settings])').forEach(button=>button.hidden=true);
  $('[data-tab=teacher-settings]').click();notifyWorkspace('aura-admin-ready');
}



$('#logout').onclick=async()=>{try{await logout();location.reload();}catch(error){status(error.message)}};
$('#route').onchange=()=>{selected=null;$('#edit-form').hidden=true;preview();};
$('#language').onchange=()=>frame.contentWindow?.postMessage({type:'aura-language',language:$('#language').value},location.origin);
let editChoices=[],editContext='';
const fieldKey=choice=>choice.key+'::'+choice.kind+(choice.kind==='text-node'?':'+choice.nodeIndex:'');
function renderEditFields(){
 const fields=$('#edit-fields');fields.replaceChildren();
 editChoices.forEach((choice,index)=>{
  const label=document.createElement('label');label.textContent=choice.label||(choice.kind==='image'?'Image URL':choice.kind==='link'?'Link destination':'Text');
  const input=document.createElement(choice.kind==='text'||choice.kind==='text-node'?'textarea':'input');input.dataset.index=index;input.value=choice.value||'';if(input.tagName==='TEXTAREA')input.rows=2;label.append(input);
  if(choice.kind==='image'){
   const uploadLabel=document.createElement('div');uploadLabel.className='image-upload';
   const title=document.createElement('strong');title.textContent='Upload replacement image';
   const help=document.createElement('small');help.textContent='JPEG, PNG, WebP or GIF · Maximum file size: 10 MB';
   const file=document.createElement('input');file.type='file';file.accept='image/jpeg,image/png,image/webp,image/gif';file.hidden=true;file.setAttribute('aria-label','Upload replacement image');
   const choose=document.createElement('button');choose.type='button';choose.textContent='Choose file';choose.onclick=()=>file.click();
   const info=document.createElement('span');info.textContent='No file chosen';info.setAttribute('role','status');
   file.onchange=async()=>{const selectedFile=file.files[0];if(!selectedFile)return;const size=selectedFile.size>=1024*1024?(selectedFile.size/(1024*1024)).toFixed(2)+' MB':Math.ceil(selectedFile.size/1024)+' KB';info.textContent=selectedFile.name+' · '+size;choose.disabled=true;try{input.value=await upload(selectedFile);status('Image uploaded. Apply this section to your draft.');}catch(error){status(error.message);}finally{choose.disabled=false;}};
   uploadLabel.append(title,help,choose,info,file);label.append(uploadLabel);
  }
  fields.append(label);
 });
}
window.addEventListener('message',event=>{if(event.origin!==location.origin||event.source!==frame.contentWindow)return;if(event.data.type==='aura-ready'){send();frame.contentWindow?.postMessage({type:'aura-language',language:$('#language').value},location.origin);}if(event.data.type==='aura-select'){editChoices=event.data.choices||[event.data];editContext=event.data.context;$('#edit-form').hidden=false;renderEditFields();}});
$('#edit-form').onsubmit=e=>{e.preventDefault();const edits=[];for(const input of $('#edit-fields').querySelectorAll('[data-index]')){const choice=editChoices[Number(input.dataset.index)],value=input.value;if(choice.kind==='link'&&!editorUrlAllowed(value))return status('Use a website URL, /page path or #anchor.');if(choice.kind==='image'&&!editorUrlAllowed(value,{image:true}))return status('Use an HTTP(S) image URL or a /media/image path.');edits.push([choice,value]);}draft.edits||={};draft.edits[editContext]||={};for(const [choice,value]of edits)draft.edits[editContext][fieldKey(choice)]={targetKey:choice.key,tag:choice.tag,kind:choice.kind,nodeIndex:choice.nodeIndex,value};update();};
$('#reset-field').onclick=()=>{for(const choice of editChoices){const edits=draft.edits?.[editContext];if(!edits)continue;delete edits[fieldKey(choice)];if(edits[choice.key]?.kind===choice.kind)delete edits[choice.key];}dirty=true;preview();changes();$('#edit-form').hidden=true;status('Section restored in draft. Save and publish to make this change live.');};
async function persist(publish){const buttons=[$('#save'),$('#publish')];buttons.forEach(b=>b.disabled=true);try{await save(draft,publish);dirty=false;notifyWorkspace('aura-admin-dirty',{dirty:false});if(publish)published=structuredClone(draft);status(publish?'Published. Your changes are now available on the website.':'Draft saved. The public website has not changed.');}catch(error){status(error.message);}finally{buttons.forEach(b=>b.disabled=false);}}
$('#save').onclick=()=>persist(false);$('#publish').onclick=()=>persist(true);
for(const button of document.querySelectorAll('[data-tab]'))button.onclick=()=>{document.querySelectorAll('[data-tab]').forEach(b=>b.classList.toggle('active',b===button));document.querySelectorAll('.panel').forEach(p=>p.hidden=p.id!==button.dataset.tab);if(button.dataset.tab==='teacher-settings')openClassSettings();if(button.dataset.tab==='community')renderCommunityFields();if(button.dataset.tab==='music')renderMusicFields();else document.getElementById('music-preview').pause();};
const renderCommunityFields=setupCommunityPanel({getDraft:()=>draft,update,status,upload});
const renderMusicFields=setupMusicPanel({getDraft:()=>draft,update,status});
const renderStudioPhoneFields=setupStudioPhonePanel({getDraft:()=>draft,update,status});
const videoSlots = {
  partnered:'Partner dancing', ladies:'Ladies’ Solo', experienced:'I already dance',
  return:'I am coming back', auratouch:'AuraTouch', private:'Private classes · Anna',
  'private-rick':'Private classes · Rick'
};
function renderVideoFields() {
  const language = $('#video-language').value;
  const fields = Object.entries(videoSlots).map(([slot,title]) => {
    const label = document.createElement('label');
    const input = document.createElement('input');
    label.textContent = title;
    input.name = slot;
    input.placeholder = 'Use current video';
    input.inputMode = 'url';
    input.value = finderVideoUrl(draft.finderVideos, language, slot) || '';
    input.oninput = () => input.setCustomValidity('');
    label.append(input);
    return label;
  });
  $('#video-fields').replaceChildren(...fields);
}
$('#video-language').onchange = renderVideoFields;
$('#video-form').onsubmit = event => {
  event.preventDefault();
  const form = event.currentTarget;
  const language = $('#video-language').value;
  const links = {};
  for (const [slot,value] of new FormData(form)) {
    if (!value.trim()) continue;
    const id = youtubeVideoId(value);
    if (!id) {
      const field = form.elements.namedItem(slot);
      field.setCustomValidity('Enter a valid YouTube link or video ID.');
      field.reportValidity();
      return;
    }
    links[slot] = id;
  }
  draft.finderVideos ||= {};
  if (Object.keys(links).length) draft.finderVideos[language] = links;
  else delete draft.finderVideos[language];
  update();
  renderVideoFields();
};
const colours={'--paper':['Background','#f8efe5'],'--wine':['Brand burgundy','#741522'],'--coral':['Accent','#8b2436'],'--ink':['Text','#231317'],'--deep':['Deep background','#1b090e'],'--muted':['Muted text','#675056']};
for(const [key,[title,value]]of Object.entries(colours)){const label=document.createElement('label');label.textContent=title;const input=document.createElement('input');input.type='color';input.value=value;input.oninput=()=>{draft.theme||={};draft.theme[key]=input.value;update();};label.append(input);$('#colours').append(label);}
$('#restore').onclick=()=>{draft=structuredClone(published);dirty=true;preview();renderVideoFields();renderMusicFields();renderStudioPhoneFields();renderCommunityFields();changes();status('Published content restored to your draft. Save to keep it.');};
$('#export').onclick=()=>{const url=URL.createObjectURL(new Blob([JSON.stringify(draft,null,2)],{type:'application/json'}));const a=document.createElement('a');a.href=url;a.download='auratango-content.json';a.click();URL.revokeObjectURL(url);};
window.addEventListener('beforeunload',e=>{if(dirty||hasUnsavedTeacherSettings()){e.preventDefault();e.returnValue='';}});
if(configured){$('#setup').hidden=true;}

let classSettingsType='single',classSettingsStudio='all',classSettingsRows=[],classSettingsLoading=false,classSettingsError='',classSettingsRequest=0;
function openClassSettings(){
 const types=workspaceAccess.admin?[['single','Single partner groups','One person joining a partner group'],['couple','Couple groups','Two people joining together'],['ladies','Ladies’ Solo','Solo movement with Anna'],['private','Private lessons','Rick and Anna · individual settings']]:[['private','Private lessons','Your timetable and prices']];
 const choices=$('#class-type-choices');choices.replaceChildren(...types.map(([id,title,description])=>{const button=document.createElement('button');button.type='button';button.dataset.classType=id;const heading=document.createElement('strong');heading.textContent=title;const text=document.createElement('span');text.textContent=description;button.append(heading,text);button.onclick=()=>showClassSettings(id);return button;}));
 showClassSettings(workspaceAccess.admin?'single':'private');
 if(workspaceAccess.admin)loadClassLocationSchedule();
}
function showClassSettings(type){
 classSettingsType=type;
 const isPrivate=type==='private';$('#private-settings-content').hidden=!isPrivate;$('#group-class-overview').hidden=isPrivate;
 document.querySelectorAll('[data-class-type]').forEach(button=>{const selected=button.dataset.classType===type;button.classList.toggle('active',selected);button.setAttribute('aria-pressed',selected);});
 if(isPrivate){openTeacherPanel(workspaceAccess);return;}
 if(!workspaceAccess.admin)return;
 const couple=type==='couple',ladies=type==='ladies',title=ladies?'Ladies’ Solo':couple?'Couple groups':'Single partner groups',rate=couple?440:260,trial=couple?58:29;
 const overview=$('#group-class-overview');overview.innerHTML='<h3>'+title+'</h3><p>Current website programme · Warsaw time</p><div class="class-overview-grid"><section><h3>Packages & prices</h3><table><thead><tr><th>Package</th><th>Classes</th><th>Price</th></tr></thead><tbody>'+[['First Embrace',1],['Finding the Flow',3],['Your Tango Voice',6]].map(([name,months])=>'<tr><td>'+name+'<small>'+months+' month'+(months>1?'s':'')+'</small></td><td>'+months*4+'</td><td>'+rate*months+' zł</td></tr>').join('')+'</tbody></table><p>Trial class: <strong>'+trial+' zł</strong> · '+(couple?'per couple':'per person')+'</p></section><section><h3>Weekly timetable</h3><ul>'+(ladies?['Saturday · 10:00–12:00','Sunday · 10:00–12:00']:['Saturday · 15:00–16:15','Saturday · 16:15–17:30','Saturday · 17:30–18:45']).map(time=>'<li>'+time+'</li>').join('')+'</ul><p class="hint">Recurring time options. See the confirmed studio assignments below.</p></section></div><p class="hint">Group prices and recurring times are shown as an overview of the current website. Private lesson settings can be edited and saved in the Private lessons card.</p><a href="/#/classes" target="_blank" rel="noopener">View public classes ↗</a>';
 renderClassLocationSchedule();
}

async function resumeStaffEditor(){try{const access=await staffSession('editor_bootstrap');if(access.admin){draft=access.draft||{edits:{},theme:{}};published=access.published||{};}workspaceAccess={...access,preview:false};authenticated=true;openWorkspace();status(workspaceAccess.admin?'Signed in. Your draft is ready.':'Signed in to teacher settings.');}catch(error){if(!authenticated&&(error.status===401||error.status===403)){if(embeddedStudio)notifyWorkspace('aura-admin-expired');else location.replace('/backstage#website-editor');}else{const note=error.name==='TimeoutError'||error.name==='AbortError'?'The editor took too long to respond. Please retry.':error.message;status(note);if(!authenticated){$('#auth h2').textContent='Unable to open the editor';$('#editor-retry').hidden=false;}}}}
resumeStaffEditor();

async function loadClassLocationSchedule(){const request=++classSettingsRequest;classSettingsLoading=true;classSettingsError='';renderClassLocationSchedule();try{const result=await staffSession('load');if(request!==classSettingsRequest)return;classSettingsRows=result.classes||[];}catch(error){if(request!==classSettingsRequest)return;classSettingsError=error.message;}finally{if(request===classSettingsRequest){classSettingsLoading=false;renderClassLocationSchedule();}}}
function renderClassLocationSchedule(){if(!workspaceAccess.admin||classSettingsType==='private')return;const overview=$('#group-class-overview');let section=overview.querySelector('.class-location-section');if(!section){section=document.createElement('section');section.className='class-location-section';overview.append(section);}section.replaceChildren();const heading=document.createElement('h3');heading.textContent='Class locations';section.append(heading);const tabs=document.createElement('div');tabs.className='class-location-tabs';tabs.setAttribute('role','group');tabs.setAttribute('aria-label','Class location');for(const studio of [{id:'all',name:'All studios'},...classStudios]){const button=document.createElement('button');button.type='button';const selected=classSettingsStudio===studio.id;button.classList.toggle('active',selected);button.setAttribute('aria-pressed',String(selected));const title=document.createElement('strong');title.textContent=studio.name;button.append(title);if(studio.address){const address=document.createElement('small');address.textContent=studio.address;button.append(address);}button.onclick=()=>{classSettingsStudio=studio.id;renderClassLocationSchedule();};tabs.append(button);}section.append(tabs);const status=document.createElement('p');status.className='hint';status.setAttribute('role','status');if(classSettingsLoading)status.textContent='Loading studio classes…';else if(classSettingsError)status.textContent='Unable to load studio classes: '+classSettingsError;else status.textContent='Upcoming classes from the CRM schedule · Warsaw time';section.append(status);const refresh=document.createElement('button');refresh.type='button';refresh.textContent='Refresh classes';refresh.disabled=classSettingsLoading;refresh.onclick=loadClassLocationSchedule;section.append(refresh);if(classSettingsLoading||classSettingsError)return;const groups=classSettingsStudio==='all'?[...classStudios,{id:'',name:'Other / unassigned studio'}]:classStudios.filter(s=>s.id===classSettingsStudio);for(const studio of groups){const rows=classesAtStudio(classSettingsRows,classSettingsType,classSettingsStudio==='all'?'all':studio.id).filter(c=>classSettingsStudio!=='all'||studio.id===classStudioForOverview(c.room));if(studio.id===''&&!rows.length)continue;const card=document.createElement('div');card.className='class-location-card';const title=document.createElement('h4');title.textContent=studio.name;card.append(title);if(studio.address){const address=document.createElement('a');address.href='https://www.google.com/maps/search/?api=1&query='+encodeURIComponent(studio.address);address.target='_blank';address.rel='noopener';address.textContent=studio.address+' ↗';card.append(address);}if(!rows.length){const empty=document.createElement('p');empty.className='hint';empty.textContent='No upcoming classes assigned to this studio yet.';card.append(empty);}else{const list=document.createElement('ul');for(const row of rows){const item=document.createElement('li');const title=document.createElement('strong');title.textContent=row.group_name;const details=document.createElement('span');details.textContent=new Intl.DateTimeFormat('en-GB',{timeZone:'Europe/Warsaw',dateStyle:'medium',timeStyle:'short'}).format(new Date(row.starts_at))+' · '+row.instructor+' · '+row.room;item.append(title,details);list.append(item);}card.append(list);}section.append(card);}const link=document.createElement('a');link.href='/backstage#schedule';link.textContent='Manage classes & studio assignments ↗';section.append(link);}

if(embeddedStudio)document.addEventListener('click',event=>{const link=event.target.closest('a[href]');if(!link)return;const target=new URL(link.href,location.href);if(target.origin===location.origin&&target.pathname==='/backstage'){event.preventDefault();notifyWorkspace('aura-admin-navigate',{route:target.hash.slice(1)||'today'});}});
