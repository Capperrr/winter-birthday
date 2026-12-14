const {test}=require('node:test');
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const {createHash,pbkdf2Sync,createDecipheriv}=require('node:crypto');
const path=require('node:path');
const box=JSON.parse(readFileSync(path.join(__dirname,'../dist/assets/letters/finite-time.json'),'utf8'));
const decode=s=>Buffer.from(s,'base64');
function readLetter(secret){
 const key=pbkdf2Sync(secret,decode(box.salt),box.iterations,32,'sha256');
 const decipher=createDecipheriv('aes-256-gcm',key,decode(box.iv));
 const bytes=decode(box.ciphertext);
 decipher.setAuthTag(bytes.subarray(-16));
 return JSON.parse(Buffer.concat([decipher.update(bytes.subarray(0,-16)),decipher.final()]).toString());
}
test('the deployed letter is encrypted and rejects an incorrect password',()=>{
 assert.deepEqual(Object.keys(box).sort(),['ciphertext','iterations','iv','salt']);
 assert.equal(decode(box.ciphertext).length,23475+16);
 assert.throws(()=>readLetter('invalid password'),/authenticate/i);
});
test('the full private letter retains the supplied title, 173 paragraphs, line breaks and signature',{skip:!process.env.WINTER_LETTER_KEY},()=>{
 const letter=readLetter(process.env.WINTER_LETTER_KEY);
 assert.equal(letter.title,'Loving the Tangible You in Finite Time');assert.equal(letter.salutation,'见字如面。');assert.equal(letter.paragraphs.length,173);assert.equal(letter.signature,'Gwen');
 const supplied=[letter.title,letter.salutation,...letter.paragraphs].join('\n\n')+'\n'+letter.signature;
 assert.equal(createHash('sha256').update(supplied).digest('hex'),'3fc5e31e1508870209386df236813626cf10d9356d2e5891eaae4334f09e0039');
 assert.equal(supplied.length,7711);
});
