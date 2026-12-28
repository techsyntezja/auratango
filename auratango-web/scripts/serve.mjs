import unsubscribeHandler from '../../api/unsubscribe.mjs';
import crmHandler from '../../api/crm.mjs';
import captchaHandler from '../../api/captcha.mjs';
import memberHandler from '../../api/member.mjs';
import requestHandler from '../../api/request.mjs';
import packagesHandler from '../../api/packages.mjs';
import availabilityHandler from '../../api/availability.mjs';
import stripeCheckoutHandler from '../../api/stripe-checkout.mjs';
import http from 'node:http';
import {readFile} from 'node:fs/promises';
import path from 'node:path';
import {parseEnv} from 'node:util';

const localEnv=parseEnv(await readFile(new URL('../.env.local', import.meta.url), 'utf8'));
for(const [name,value] of Object.entries(localEnv))process.env[name]??=value;
try{const stripeEnv=parseEnv(await readFile(new URL('../../.env.stripe',import.meta.url),'utf8'));if(stripeEnv.STRIPE_MODE!=='live'&&stripeEnv.STRIPE_SECRET_KEY?.startsWith('sk_test_'))for(const [name,value] of Object.entries(stripeEnv))process.env[name]??=value;}catch{}
const {SUPABASE_URL,SUPABASE_PUBLISHABLE_KEY}=localEnv;
if (!SUPABASE_URL || !SUPABASE_PUBLISHABLE_KEY?.startsWith('sb_publishable_')) {
 throw new Error('.env.local must contain SUPABASE_URL and a Supabase publishable key.');
}
process.env.SUPABASE_URL=SUPABASE_URL;process.env.SUPABASE_PUBLISHABLE_KEY=SUPABASE_PUBLISHABLE_KEY;
const browserConfig = JSON.stringify({supabaseUrl: SUPABASE_URL, supabaseKey: SUPABASE_PUBLISHABLE_KEY});
const root=path.resolve('dist');
const types={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.pdf':'application/pdf','.png':'image/png','.jpg':'image/jpeg'};
http.createServer(async(req,res)=>{
 const apiPath=new URL(req.url,'http://localhost').pathname;
 if(apiPath==='/api/unsubscribe')return unsubscribeHandler(req,res);
 if(apiPath==='/api/stripe-checkout'){if(req.method==='POST'&&(!process.env.SUPABASE_SECRET_KEY||!process.env.STRIPE_SECRET_KEY)){res.writeHead(503,{'Content-Type':'application/json','Cache-Control':'no-store'});res.end(JSON.stringify({message:'Local checkout is not configured. Ask the developer to configure the server credentials, or test payments on the deployed sandbox site.'}));return;}return stripeCheckoutHandler(req,res);}
 if(apiPath==='/api/packages')return packagesHandler(req,res);
 if(apiPath==='/api/availability')return availabilityHandler(req,res);
 if(apiPath==='/api/captcha')return captchaHandler(req,res);
 if(apiPath==='/api/member')return memberHandler(req,res);
 if(apiPath==='/api/request')return requestHandler(req,res);
 if(new URL(req.url,'http://localhost').pathname==='/api/crm'||['/dashboard','/backstage'].includes(new URL(req.url,'http://localhost').pathname)){if(req.url==='/dashboard')req.url='/api/crm?action=page';return crmHandler(req,res);}

 if (new URL(req.url, 'http://localhost').pathname === '/config.js') {
  res.writeHead(200, {'Content-Type': types['.js'], 'Cache-Control': 'no-store'});
  res.end('window.AURA_CONFIG = ' + browserConfig + ';');
  return;
 }
 try{const url=new URL(req.url,'http://localhost');if(url.pathname==='/admin/' || url.pathname==='/admin.html' || url.pathname==='/admin' || url.pathname==='/studio/' || url.pathname==='/studio' || url.pathname==='/studio.html' || url.pathname==='/backstage/' || url.pathname==='/backstage.html'){res.writeHead(302,{Location:'/backstage'+url.search});res.end();return;}const file=path.resolve(root,'.'+decodeURIComponent(url.pathname==='/'?'/index.html':url.pathname==='/backstage'?'/backstage.html':url.pathname==='/dashboard'?'/dashboard.html':url.pathname==='/simple'?'/simple.html':url.pathname));if(!file.startsWith(root+path.sep)){res.writeHead(403);res.end();return;}const body=await readFile(file);res.writeHead(200,{'Content-Type':types[path.extname(file)]||'application/octet-stream','Cache-Control':'no-store'});res.end(body);}catch{if(!path.extname(new URL(req.url,'http://localhost').pathname)&&!req.url.startsWith('/api/')){res.setHeader('Content-Type','text/html; charset=utf-8');res.end(await readFile(path.join(root,'index.html')));return;}res.writeHead(404);res.end('Not found');}
}).listen(4173,'127.0.0.1',()=>console.log('Local: http://127.0.0.1:4173'));
