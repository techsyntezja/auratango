import assert from 'node:assert/strict';
import {defaultEmailTemplates,renderEmail,validateEmailTemplate,sampleEmailData} from '../dist/email-templates.js';
import {dispatchConfirmationEmails} from '../server/confirmation-emails.mjs';
for(const t of defaultEmailTemplates){const m=renderEmail(t,sampleEmailData);assert(m.html.includes('/auratango-logo-transparent.png'));assert(m.html.includes('#741522'));assert(!m.text.includes('{{'));assert(m.html.includes('lang="'+t.language+'"'));}
const template=defaultEmailTemplates[0];
assert(renderEmail({...template,body:'{{name}}'}, {name:'<script>alert(1)</script>'}).html.includes('&lt;script&gt;'));
assert.throws(()=>validateEmailTemplate({...template,body:'{{password}}'}));
assert.throws(()=>validateEmailTemplate({...template,subject:'Hello\nBcc: bad'}));
assert.throws(()=>renderEmail(template,sampleEmailData,{siteUrl:'http://unsafe.example'}));
let claimCount=0,finished=[],requests=[];const job={id:'test-job',claim_token:'claim-1',recipient:'customer@example.invalid',template,context:sampleEmailData};
const rpc=async(action,data)=>{if(action==='claim')return claimCount++===0?job:null;if(action==='prepare')return data.message;if(action==='finish'){finished.push(data);return {saved:true};}};
const fetcher=async(url,options)=>{requests.push({url,options});return Response.json({id:'provider-test'});};
assert.equal((await dispatchConfirmationEmails({rpc,fetcher,env:{}})).pending,true);assert.equal(claimCount,0,'Missing configuration must leave the queue untouched');
const env={RESEND_API_KEY:'server-secret-fixture',RESEND_FROM:'AuraTango <info@auratango.com>'};
assert.equal((await dispatchConfirmationEmails({rpc,fetcher,env})).sent,1);assert.equal(finished[0].provider_id,'provider-test');assert.equal(requests[0].options.headers['Idempotency-Key'],'aura-confirmation/test-job');assert.deepEqual(JSON.parse(requests[0].options.body).to,['customer@example.invalid']);
claimCount=0;finished=[];job.message={subject:'Frozen',html:'Frozen body',text:'Frozen body'};
await dispatchConfirmationEmails({rpc,fetcher,env});assert.equal(JSON.parse(requests.at(-1).options.body).subject,'Frozen');
claimCount=0;finished=[];const failed=await dispatchConfirmationEmails({rpc,fetcher:async()=>Response.json({message:'rate limit'},{status:429}),env});assert.equal(failed.failed,1);assert(finished[0].error.includes('rate limit'));assert(!finished[0].provider_id);
console.log('PASS: four-language branded emails, escaping, template validation, HTTPS account link, frozen retries, idempotency, provider failure and missing configuration.');
