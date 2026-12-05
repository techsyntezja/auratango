import fs from 'node:fs';import assert from 'node:assert/strict';
const config=JSON.parse(fs.readFileSync('../vercel.json','utf8'));
const rule=config.headers.find(r=>r.source==='/(.*)');const headers=Object.fromEntries(rule.headers.map(h=>[h.key.toLowerCase(),h.value]));
assert.equal(headers['x-content-type-options'],'nosniff');assert.equal(headers['x-frame-options'],'SAMEORIGIN');assert.match(headers['content-security-policy'],/frame-ancestors 'self'/);assert.match(headers['content-security-policy-report-only'],/script-src 'self'/);assert.match(headers['content-security-policy-report-only'],/script-src-attr 'none'/);assert.match(headers['strict-transport-security'],/max-age=63072000; includeSubDomains; preload/);
console.log('PASS: global nosniff, HSTS, same-origin framing and report-only source policy configured.');
if(process.argv[2]){
 const base=new URL(process.argv[2]);assert.equal(base.protocol,'https:');
 for(const path of ['/','/privacy','/clean-routes.js','/public-crm.js','/site-runtime-1.js','/site-runtime-2.js','/site-runtime-3.js','/welcome-splash.js','/journal-redesign.js','/header-theme.js']){
  const response=await fetch(new URL(path,base),{method:'HEAD',redirect:'follow'});assert.equal(response.status,200,path);
  assert.equal(response.headers.get('x-content-type-options'),'nosniff',path);
  if(path.endsWith('.js'))assert.match(response.headers.get('content-type')||'',/(javascript|ecmascript)/,path);
  else{assert.match(response.headers.get('content-type')||'',/text\/html/,path);assert.ok(response.headers.get('content-security-policy-report-only'),path);assert.match(response.headers.get('content-security-policy')||'',/frame-ancestors 'self'/,path);assert.equal(response.headers.get('x-frame-options'),'SAMEORIGIN',path);assert.ok(response.headers.get('strict-transport-security'),path);}
  console.log('PASS deployed response: '+path);
 }
}else console.log('Deployment not checked. Supply the staging HTTPS origin to verify real responses.');
