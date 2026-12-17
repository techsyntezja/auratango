import assert from 'node:assert/strict';
import {communityItems,applyWebsiteCommunity} from '../dist/website-community.js';
import {setupCommunityPanel} from '../dist/admin-community.js';
class Element{
 constructor(tag='div'){this.tagName=tag;this.children=[];this.dataset={};this.hidden=false;this.textContent='';}
 append(...nodes){for(const n of nodes){n.parent=this;this.children.push(n);}}
 replaceChildren(...nodes){this.children=[];this.append(...nodes);}
 remove(){this.parent.children=this.parent.children.filter(n=>n!==this);}
 querySelector(selector){return this.children.find(e=>selector==='[data-website-community]'&&'websiteCommunity' in e.dataset)||null;}
 scrollIntoView(){}
 removeAttribute(key){delete this[key];}
}
const main=new Element('main'),elements={};
globalThis.location={pathname:'/',hash:''};globalThis.document={createElement:tag=>new Element(tag),querySelector:()=>main,getElementById:id=>elements[id]};
const photo={id:'photo',src:'https://school.invalid/photo.jpg',alt:'Two dancers',caption:'Studio',enabled:true,language:'all'},feedback={id:'review',name:'A dancer',quote:'<img onerror=alert(1)> Great class',enabled:true,language:'en'};
assert.deepEqual(communityItems(null),{photos:[],feedback:[]});
assert.equal(communityItems({photos:[{...photo,src:'javascript:alert(1)'}]}).photos[0].src,'');
applyWebsiteCommunity({photos:[photo],feedback:[feedback]},'en');let root=main.children[0];assert.equal(root.children.length,2);assert.equal(root.children[1].children[0].children[1].children[0].children[0].textContent,feedback.quote);
applyWebsiteCommunity({photos:[photo],feedback:[feedback]},'en');assert.equal(main.children[0],root,'Observer must not keep rebuilding identical content');
applyWebsiteCommunity({photos:[photo],feedback:[feedback]},'pl');assert.equal(main.children[0].children.length,1,'English feedback stays off Polish page');
applyWebsiteCommunity({photos:[{...photo,enabled:false}],feedback:[]},'en');assert.equal(main.children.length,0);
location.pathname='/classes';applyWebsiteCommunity({photos:[photo]},'en');assert.equal(main.children.length,0,'Homepage only');
for(const id of ['community','community-items','community-form','community-form-title','community-file-info','community-preview','community-add-photo','community-add-feedback','community-cancel','community-file','community-upload'])elements[id]=new Element();
const form=elements['community-form'];form.elements=Object.fromEntries(['language','enabled','alt','caption','name','quote'].map(name=>[name,{value:'',checked:false}]));form.reset=()=>{};form.reportValidity=()=>true;form.querySelector=()=>({disabled:false});elements.community.querySelectorAll=()=>[];
const draft={},published={};let updates=0;const render=setupCommunityPanel({getDraft:()=>draft,update:()=>updates++,status(){},upload:async()=>photo.src});render();
elements['community-add-feedback'].onclick();form.elements.name.value='New reviewer';form.elements.quote.value='Helpful teaching';form.onsubmit({preventDefault(){}});assert.equal(draft.community.feedback[0].quote,'Helpful teaching');assert.deepEqual(published,{},'Applying changes must not publish them');assert.equal(updates,1);
const section=elements['community-items'].children[1],actions=section.children[1].children[0].children[2];actions.children.find(b=>b.textContent==='Hide').onclick();assert.equal(draft.community.feedback[0].enabled,false);
elements['community-add-photo'].onclick();elements['community-file'].files=[{name:'photo.jpg'}];await elements['community-file'].onchange();form.elements.alt.value='Dancers in studio';form.onsubmit({preventDefault(){}});assert.equal(draft.community.photos[0].src,photo.src);assert.equal(draft.community.photos[0].alt,'Dancers in studio');
console.log('PASS: photo upload/draft workflow, feedback creation/hiding, publication separation, safe text rendering, language visibility, homepage scope and idempotent DOM updates.');
