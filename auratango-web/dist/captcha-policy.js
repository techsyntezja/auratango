// Public submissions are protected individually. Backstage verifies at sign-in;
// its API independently checks the staff session and admin role on every request.
export function captchaAction(path,body={}){
 if(path==='/api/stripe-checkout')return body.action==='create'?'request_checkout':null;
 if(path==='/api/request')return ['trial','contact','checkout'].includes(body.kind)?'request_'+body.kind:null;
 if(path==='/api/member')return ['send_code','verify','profile_save','contact_save'].includes(body.action)?'member_'+body.action:null;
 if(path!=='/api/crm')return null;
 return body.action==='login'?'staff_login':null;
}
