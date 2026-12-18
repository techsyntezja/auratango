// Shared by the browser and server: protect submissions, never reads or logout.
export function captchaAction(path,body={}){
 if(path==='/api/stripe-checkout')return body.action==='create'?'request_checkout':null;
 if(path==='/api/request')return ['trial','contact','checkout'].includes(body.kind)?'request_'+body.kind:null;
 if(path==='/api/member')return ['send_code','verify','profile_save','contact_save'].includes(body.action)?'member_'+body.action:null;
 if(path!=='/api/crm')return null;
 if(['session','logout','load','editor_bootstrap','discount_list','email_list','email_preview','capacity_list','package_list','teacher_list'].includes(body.action))return null;
 if(body.action==='studio_request'&&(body.payload?.method||'GET')==='GET')return null;
 return typeof body.action==='string'?'staff_'+body.action:null;
}
