const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');const path=require('node:path');
const data=JSON.parse(fs.readFileSync(path.join(__dirname,'../dist/assets/star-library.json'),'utf8'));
const byId=new Map(data.entries.map(e=>[e.id,e]));
test('all four original wishes retain their exact private wording',()=>{
 ['蜡烛会灭，你会有黑夜，但我会为你点灯。','希望比起过去的时间，未来的日子里能够更幸福。','我希望你一切都好，希望所有俗套的祝福也都在你身上灵验。','但愿你的道路漫长，充满奇迹，充满发现。'].forEach((text,i)=>assert.equal(byId.get('original-wish-'+(i+1))?.body,text));
});
test('the collection contains at least 30 complete texts and preserves all 23 new contributions',()=>{
 assert.ok(data.entries.filter(e=>e.body.trim()).length>=30);
 const newEntries=data.entries.filter(e=>e.origin==='gwen-provided-2026-12-07');assert.equal(newEntries.length,23);
 assert.equal(byId.get('birth-and-tomorrows').body,'感谢你的出生，感谢你的存在，感谢你幸福健康地活着，明天依旧喜欢你，每天的明天，数不尽的明天。');
 assert.equal(byId.get('a-place-to-rest').body,'往后的日子希望你总能找到一处可以安心停靠的地方，不必时时绷紧神经。');
 assert.equal(data.entries.filter(e=>e.origin==='preserved-home-writing').length,3);
});
test('stable IDs, independent metadata, readable spacing and explicitly unverified book references',()=>{
 assert.equal(byId.size,data.entries.length);
 for(const entry of data.entries){
  assert.match(entry.id,/^[a-z0-9-]+$/);assert.equal(typeof entry.hidden,'boolean');assert.match(entry.color,/^#[a-f0-9]{6}$/i);
  assert.ok(Number.isFinite(entry.position.x)&&entry.position.x>=0);
  assert.ok(entry.position.y>.04&&entry.position.y<.97);assert.ok(entry.position.depth>0&&entry.position.depth<=1);
  assert.equal(typeof entry.category,'string');assert.ok('author'in entry&&'translator'in entry.source&&'url'in entry.source);
  if(entry.source.verification!=='verified'){assert.equal(entry.author,null);assert.equal(entry.source.title,null);assert.equal(entry.source.translator,null);assert.equal(entry.source.url,null);}
 }
 const books=data.entries.filter(e=>e.source.supplied);assert.equal(books.length,5);
 assert.deepEqual(byId.get('towards-spring').source.supplied,{author:'顾乔生',title:'我偏爱这人间荒芜'});
 // Invisible 48px touch areas must not overlap in the smallest supported sky.
 for(let i=0;i<data.entries.length;i++)for(const other of data.entries.slice(i+1)){
  const a=data.entries[i].position,b=other.position;
  if(Math.abs(a.x-b.x)*132<48)assert.ok(Math.abs(a.y-b.y)*430>48,`${data.entries[i].id} / ${other.id}`);
 }
});
