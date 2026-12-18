import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {gzipSync} from 'node:zlib';
const {transform}=await import('esbuild-wasm').catch(()=>import('../tmp/esbuild-wasm/package/lib/main.js'));
const root=new URL('../dist/',import.meta.url);
export async function optimizeAssets(){
 const files=['site-runtime-1.js','site-runtime-2.js','site-runtime-3.js','site-runtime-4.js','site-runtime-6.js','phone-countries.js','discounts.js','ui-punctuation.js','class-count.js','site-base.css','premium.css'];
 await mkdir(new URL('optimized/',root),{recursive:true});
 let html=await readFile(new URL('index.html',root),'utf8');const manifest=[];
 for(const file of files){
  const source=await readFile(new URL(file,root),'utf8'),ext=file.split('.').pop(),stem=file.slice(0,-ext.length-1);
  // No bundle/format or IIFE: esbuild preserves top-level globals used by other
  // classic scripts and inline onclick handlers; only local identifiers shrink.
  const result=await transform(source,{loader:ext==='css'?'css':'js',minifyWhitespace:true,minifySyntax:true,minifyIdentifiers:true,keepNames:true,legalComments:'none',charset:'utf8',target:'es2020'});
  const hash=createHash('sha256').update(result.code).digest('hex').slice(0,16),asset=`optimized/${stem}.${hash}.${ext}`;
  await writeFile(new URL(asset,root),result.code);
  const pattern=new RegExp('/(?:optimized/'+stem+'\\.[a-f0-9]+|'+stem+')\\.'+ext+'(?:\\?[^"\\s<>]*)?','g');
  html=html.replace(pattern,'/'+asset);
  manifest.push({source:file,asset,bytes:Buffer.byteLength(source),optimized:Buffer.byteLength(result.code),gzipBefore:gzipSync(source).length,gzipAfter:gzipSync(result.code).length});
 }
 await writeFile(new URL('index.html',root),html);
 await writeFile(new URL('optimized/manifest.json',root),JSON.stringify(manifest,null,2)+'\n');
 return manifest;
}
