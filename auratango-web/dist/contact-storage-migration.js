// Upgrade and logout cleanup. Retain preferences, never local customer records.
window.clearLocalPersonalData=function(){
 for(const storageName of ['localStorage','sessionStorage']){
  try{
   const storage=window[storageName];
   const photoKeys=[];for(let i=0;i<storage.length;i++){const key=storage.key(i);if(key?.startsWith('aura-profile-photo:'))photoKeys.push(key);}
   for(const key of photoKeys)storage.removeItem(key);
   for(const key of ['auratango-community-review-v1','auratango-crimson-v3']){
    const raw=storage.getItem(key);if(!raw)continue;
    let record;try{record=JSON.parse(raw);}catch{storage.removeItem(key);continue;}
    if(!record||typeof record!=='object'){storage.removeItem(key);continue;}
    const preferences={};for(const field of ['version','lang','mode','preferences','consent'])if(Object.hasOwn(record,field))preferences[field]=record[field];
    storage.setItem(key,JSON.stringify(preferences));
   }
  }catch{/* Restricted storage must not prevent sign-in or page loading. */}
 }
};
window.clearLocalPersonalData();
