import fs from 'node:fs';import vm from 'node:vm';import assert from 'node:assert/strict';
const context={Intl};vm.createContext(context);vm.runInContext(fs.readFileSync('dist/class-count.js','utf8'),context);
for(const [n,phrase] of [[1,'1 zajęcie'],[2,'2 zajęcia'],[5,'5 zajęć'],[12,'12 zajęć'],[14,'14 zajęć'],[22,'22 zajęcia'],[24,'24 zajęcia'],[4,'4 zajęcia']])assert.equal(context.classCountPhrase(n,'pl'),phrase);
assert.equal(context.classCountPhrase(1,'en'),'1 class');assert.equal(context.classCountPhrase(12,'en'),'12 classes');
console.log('PASS: Polish counts 1, 2, 4, 5, 12, 14, 22, 24 and English singular/plural.');
