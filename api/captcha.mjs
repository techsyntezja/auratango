import {turnstileEnabled} from '../auratango-web/server/turnstile.mjs';
export default function handler(req,res){
 res.setHeader('Cache-Control','no-store');res.setHeader('Content-Type','application/json');res.setHeader('X-Content-Type-Options','nosniff');
 if(req.method!=='GET'){res.statusCode=405;return res.end(JSON.stringify({message:'Method not allowed'}));}
 const enabled=turnstileEnabled(process.env);
 res.end(JSON.stringify({enabled,siteKey:enabled?process.env.TURNSTILE_SITE_KEY||'':''}));
}
