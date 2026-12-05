// Extract existing inline styles and classic scripts into cacheable assets, preserving order.
import fs from 'node:fs';
const file=new URL('../dist/index.html',import.meta.url);let html=fs.readFileSync(file,'utf8');const before=Buffer.byteLength(html);let styles=0,scripts=0;
html=html.replace(/<style(?:\s[^>]*)?>([\s\S]*?)<\/style>/gi,(_,css)=>{const name=`site-inline-${++styles}.css`;fs.writeFileSync(new URL('../dist/'+name,import.meta.url),css);return `<link rel="stylesheet" href="/${name}">`;});
html=html.replace(/<script([^>]*)>([\s\S]*?)<\/script>/gi,(whole,attrs,js)=>{if(/\bsrc\s*=|application\/ld\+json|type\s*=\s*["']module/i.test(attrs)||!js.trim())return whole;const name=`site-runtime-${++scripts}.js`;fs.writeFileSync(new URL('../dist/'+name,import.meta.url),js);return `<script${attrs} src="/${name}"></script>`;});
fs.writeFileSync(file,html);console.log(`HTML shell: ${before} → ${Buffer.byteLength(html)} bytes; ${styles} stylesheets and ${scripts} scripts extracted.`);
