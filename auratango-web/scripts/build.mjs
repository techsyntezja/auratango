import {readFile,writeFile} from 'node:fs/promises';
import {optimizeAssets} from './optimize-assets.mjs';
const supabaseUrl=process.env.SUPABASE_URL||'';
const supabaseKey=process.env.SUPABASE_PUBLISHABLE_KEY||'';
if(supabaseKey && !supabaseKey.startsWith('sb_publishable_'))throw new Error('SUPABASE_PUBLISHABLE_KEY must be a public publishable key.');
await writeFile(new URL('../dist/config.js',import.meta.url),'window.AURA_CONFIG = '+JSON.stringify({supabaseUrl,supabaseKey,stripeMode:process.env.STRIPE_MODE==='live'?'live':'test'})+';\n');
console.log('Static website ready in auratango-web/dist');
// Vercel clean URLs can serve this static alias before the API rewrite.
// Keep both entry points identical so navigation and module versions cannot drift.
await writeFile(new URL('../dist/backstage.html',import.meta.url),await readFile(new URL('../dist/dashboard.html',import.meta.url),'utf8'));
const assets=await optimizeAssets();
console.log('Optimized core assets:',assets.reduce((n,a)=>n+a.bytes,0),'→',assets.reduce((n,a)=>n+a.optimized,0),'bytes.');
