export function createTeacherDirectory({rpc,escape:esc,active,message}){
 async function render(target){
  target.innerHTML='<p role="status">Loading teachers…</p>';
  try{
   const teachers=await rpc('teacher_list');if(!active())return;
   const fields=(teacher={})=>`<input type="hidden" name="id" value="${esc(teacher.id||'')}"><label>Teacher name<input name="name" maxlength="120" required value="${esc(teacher.name||'')}" autocomplete="off"></label><label class="discount-enabled"><input type="checkbox" name="enabled" ${teacher.enabled!==false?'checked':''}>Available for new classes</label>`;
   target.innerHTML='<p>Add teachers here, then select them when creating or editing a class. Existing class records keep their saved teacher name.</p><section class="card"><h2>Add teacher</h2><form data-teacher-form>'+fields()+'<button class="primary">Add teacher</button></form></section><h2 class="section-title">Teachers</h2><div class="teacher-directory-grid">'+teachers.map(t=>'<form class="card" data-teacher-form>'+fields(t)+'<button class="primary">Save teacher</button></form>').join('')+'</div>';
  }catch(error){if(active())target.textContent=error.message;}
 }
 async function submit(event,target){
  const form=event.target;if(!form.matches('[data-teacher-form]'))return;
  event.preventDefault();if(!active()||!form.reportValidity()||form.dataset.saving)return;
  form.dataset.saving='true';const button=form.querySelector('button');button.disabled=true;
  try{const values=Object.fromEntries(new FormData(form));values.enabled=form.elements.enabled.checked;await rpc('teacher_save',values);if(active()){message('Teacher saved.');await render(target);}}
  catch(error){if(active()){message(error.message,true);let note=form.querySelector('[role="alert"]');if(!note){note=document.createElement('p');note.setAttribute('role','alert');note.className='error';form.prepend(note);}note.textContent=error.message;}}
  finally{delete form.dataset.saving;button.disabled=false;}
 }
 return {render,submit};
}
