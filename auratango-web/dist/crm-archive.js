export function archiveRecords(records,view='active'){return records.filter(r=>view==='all'||(view==='archived'?!!r.archived_at:!r.archived_at));}
