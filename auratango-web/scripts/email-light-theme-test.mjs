import assert from 'node:assert/strict';
import fs from 'node:fs';
import {renderEmail,defaultEmailTemplates,sampleEmailData} from '../dist/email-templates.js';
const auth=fs.readFileSync('supabase/templates/verify-email.html','utf8');
const header=html=>html.slice(html.indexOf('<tr><td align="center" class="email-header"'),html.indexOf('<tr><td class="email-content'));
for(const html of [auth,...defaultEmailTemplates.map(t=>renderEmail(t,sampleEmailData).html)]){
 assert(html.includes('<meta name="color-scheme" content="light only">'));
 assert(html.includes('<meta name="supported-color-schemes" content="light">'));
 assert(html.includes('bgcolor="#fffaf5"'));assert(html.includes('bgcolor="#f3e5dc"'));
 assert(header(html).includes('bgcolor="#351521"'));assert(header(html).includes('color:#fff4ed'));assert(header(html).includes('color:#ffc1ae'));assert.equal(header(html),header(auth));
 assert(html.includes('alt="AuraTango"'));assert(html.includes('@media(max-width:480px)'));
}
assert(auth.includes('{{ .Token }}'));
console.log('PASS: authentication and all transactional emails share the same burgundy logo header and light body, light-only theme, readable colors and mobile spacing.');
