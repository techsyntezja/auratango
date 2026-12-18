import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import vm from 'node:vm';
import {createHash} from 'node:crypto';
import {optimizeAssets} from './optimize-assets.mjs';
const assets=await optimizeAssets(),first=await readFile('dist/index.html','utf8');
await optimizeAssets();assert.equal(await readFile('dist/index.html','utf8'),first,'build must be repeatable');
for(const asset of assets){
 const code=await readFile('dist/'+asset.asset,'utf8');
 assert(asset.asset.includes(createHash('sha256').update(code).digest('hex').slice(0,16)),'URL must change with content');
 assert(first.includes('/'+asset.asset),'entry must use generated asset');
 if(asset.source.endsWith('.js'))new vm.Script(code);
}
const core=assets.find(a=>a.source==='site-runtime-2.js');const js=await readFile('dist/'+core.asset,'utf8');
for(const name of ['restoreMemberSignIn','memberAuthRequest','render']){
 assert(js.includes(name),'shared handler name retained: '+name);
}
const tags=[...first.matchAll(/<script\b[^>]*src="([^"]+)"/g)].map(m=>m[1]);
assert(tags.indexOf('/'+assets[0].asset)<tags.indexOf('/'+assets[1].asset),'classic runtime order retained');
console.log('PASS: repeatable content-hashed assets, valid scripts, shared handlers and execution order.');
