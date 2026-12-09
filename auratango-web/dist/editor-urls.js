// Allow public website paths and HTTP(S) media without executable URL schemes.
export function editorUrlAllowed(value,{image=false}={}){
 if(typeof value!=='string'||!value||value!==value.trim()||/[\u0000-\u001f\\]/.test(value))return false;
 if(/^\/(?!\/)/.test(value))return true;
 if(!image&&value.startsWith('#'))return true;
 if(!/^https?:\/\//i.test(value))return false;
 try{return ['http:','https:'].includes(new URL(value).protocol);}catch{return false;}
}
