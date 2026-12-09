import assert from 'node:assert/strict';import {editorUrlAllowed} from '../dist/editor-urls.js';
for(const path of ['/','/class/partnered','/media/photo.png','https://example.org/photo.png','#main','#/classes'])assert(editorUrlAllowed(path));
for(const path of ['javascript:alert(1)','data:text/html,unsafe','//evil.example','/\\evil.example',' https://example.org','https://','bad text'])assert(!editorUrlAllowed(path));
assert(editorUrlAllowed('/media/photo.png',{image:true}));assert(!editorUrlAllowed('#main',{image:true}));console.log('PASS: clean site links and local image paths accepted; executable schemes and malformed URLs rejected.');
