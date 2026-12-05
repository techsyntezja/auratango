// Upgrade cleanup: only remove legacy enquiry copies, never display preferences.
(() => {
 const keys=['auratango-community-review-v1','auratango-crimson-v3'];
 for(const storageName of ['localStorage','sessionStorage']){
  try{
   const storage=window[storageName];
   for(const key of keys){
    const raw=storage.getItem(key);if(!raw)continue;
    let record;try{record=JSON.parse(raw);}catch{continue;}
    if(!record||typeof record!=='object'||!Object.hasOwn(record,'contactRequests'))continue;
    delete record.contactRequests;
    storage.setItem(key,JSON.stringify(record));
   }
  }catch{/* Restricted browser storage must not prevent the page from loading. */}
 }
})();
