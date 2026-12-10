const {test}=require('node:test');
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const {createHash}=require('node:crypto');
const path=require('node:path');
test('the full private letter retains the supplied title, 173 paragraphs, line breaks and signature',()=>{
 const letter=JSON.parse(readFileSync(path.join(__dirname,'../dist/assets/letters/finite-time.json'),'utf8'));
 assert.equal(letter.title,'Loving the Tangible You in Finite Time');assert.equal(letter.salutation,'见字如面。');assert.equal(letter.paragraphs.length,173);assert.equal(letter.signature,'Gwen');
 const supplied=[letter.title,letter.salutation,...letter.paragraphs].join('\n\n')+'\n'+letter.signature;
 assert.equal(createHash('sha256').update(supplied).digest('hex'),'3fc5e31e1508870209386df236813626cf10d9356d2e5891eaae4334f09e0039');
 assert.equal(supplied.length,7711);
});
