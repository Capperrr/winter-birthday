/* Native touch verifies shutter hit targets, reset, save and explicit close. */
const {chromium,webkit,devices}=require('playwright');
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const web=process.env.WINTER_ENGINE==='webkit',base=process.env.WINTER_PREVIEW_URL||'http://127.0.0.1:4310/';
const out=process.env.WINTER_REVIEW_DIR||'/workspace/artifacts/winter-phone-fix';fs.mkdirSync(out,{recursive:true});
const sizes={phone:[390,844],small:[320,568],landscape:[844,390],ipad:[1376,1032]};
(async()=>{const b=await(web?webkit.launch({headless:true}):chromium.launch({executablePath:'/usr/bin/chromium',args:['--no-sandbox','--use-angle=swiftshader','--enable-unsafe-swiftshader']}));try{
 for(const [w,h] of (process.env.WINTER_CASES||'phone,small,landscape').split(',').map(name=>sizes[name])){
  const c=await b.newContext({...devices['iPhone 13'],viewport:{width:w,height:h},deviceScaleFactor:1,ignoreHTTPSErrors:true,reducedMotion:'no-preference',...(process.env.WINTER_RECORD_VIDEO==='1'&&w===390?{recordVideo:{dir:path.join(out,'recordings'),size:{width:390,height:844}}}:{})});
  await c.addInitScript(()=>{sessionStorage.setItem('winter-birthday-word-solved','true');sessionStorage.setItem('winter-birthday-celebrated','true');window.phoneClicks=[];document.addEventListener('click',e=>{const id=e.target.closest?.('button')?.id;if(id)phoneClicks.push({id,trusted:e.isTrusted})},true)});
  const p=await c.newPage();p.setDefaultTimeout(35000);const errors=[];p.on('pageerror',e=>errors.push(e.message));
  const tap=async selector=>{const e=p.locator(selector);await e.scrollIntoViewIfNeeded();const r=await e.boundingBox();await p.touchscreen.tap(r.x+r.width/2,r.y+r.height/2)};
  const mode=()=>p.locator('#winter-phone-shell').getAttribute('data-mode');
  await p.goto(new URL('#finale',base).href,{waitUntil:'domcontentloaded'});await tap('#finale-piece-left');await tap('#finale-piece-right');await p.locator('#finale-phone-start').waitFor({state:'visible'});
  await p.waitForFunction(()=>!document.getElementById('finale-phone-start').disabled);
  await p.locator('#finale-phone-start').scrollIntoViewIfNeeded();
  const entry=await p.locator('#finale-phone-start').evaluate(e=>{const r=e.getBoundingClientRect();return {hit:document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)?.closest('button')?.id,clip:getComputedStyle(document.getElementById('finale-surprise')).clipPath}});
  assert.equal(entry.hit,'finale-phone-start');assert.equal(entry.clip,'none');await tap('#finale-phone-start');
  try{await p.locator('#winter-phone-dialog[open]').waitFor();}catch(error){
   console.error('ENTRY FAILURE',JSON.stringify(await p.evaluate(()=>({url:location.href,route:document.getElementById('main').dataset.route,clicks:phoneClicks,buttons:[...document.querySelectorAll('.finale-actions button')].map(e=>({id:e.id,box:e.getBoundingClientRect().toJSON(),hidden:e.hidden}))}))));
   await p.screenshot({path:path.join(out,`${web?'webkit':'chromium'}-${w}-entry-failure.png`)});throw error;
  }
  await p.waitForFunction(()=>!document.getElementById('winter-shutter').disabled);await p.evaluate(()=>document.fonts.ready);
  const geometry=await p.evaluate(()=>{const s=document.getElementById('winter-shutter'),r=s.getBoundingClientRect(),close=document.getElementById('winter-phone-close').getBoundingClientRect();const hits=[];
   for(const [dx,dy] of [[0,0],[-.25,0],[.25,0],[0,-.25],[0,.25]]){const e=document.elementFromPoint(r.x+r.width*(.5+dx),r.y+r.height*(.5+dy));hits.push(e?.closest('button')?.id)}
   return{shutter:r.toJSON(),close:close.toJSON(),hits,viewport:[innerWidth,innerHeight]}});
  assert.ok(geometry.hits.every(id=>id==='winter-shutter'));assert.ok(geometry.close.bottom+10<geometry.shutter.top,'Close is above and separate from the shutter');assert.ok(geometry.shutter.width>=44&&geometry.shutter.height>=44);
  await p.screenshot({path:path.join(out,`${web?'webkit':'chromium'}-${w}-camera.png`)});
  await tap('#winter-shutter');await p.waitForFunction(()=>document.getElementById('winter-phone-shell').dataset.mode==='lock');assert.equal(await p.locator('#winter-phone-dialog').evaluate(e=>e.open),true);
  assert.match(await p.locator('#winter-wallpaper-save').getAttribute('href'),/^data:image\/png/);
  await p.locator('#winter-lock-notification:not([hidden])').waitFor();
  const first=await p.evaluate(()=>phoneClicks);assert.equal(first.filter(e=>e.id==='winter-phone-close').length,0);assert.equal(first.filter(e=>e.id==='winter-shutter').length,1);
  await tap('#winter-phone-reset');assert.equal(await mode(),'camera');await tap('#winter-shutter');await p.waitForFunction(()=>document.getElementById('winter-phone-shell').dataset.mode==='lock');
  await tap('#winter-phone-close');await p.waitForFunction(()=>!document.getElementById('winter-phone-dialog').open);assert.equal(await p.locator('#main').getAttribute('data-destination'),'finale');
  assert.deepEqual(errors,[]);const report={engine:web?'WebKit':'Chromium',geometry,photographsBeforeClose:2,generatedWallpaper:true,explicitCloseOnly:true,clicks:await p.evaluate(()=>phoneClicks),physicalDevice:false,errors};
  fs.writeFileSync(path.join(out,`${web?'webkit':'chromium'}-${w}-report.json`),JSON.stringify(report,null,2));console.log('PASS',JSON.stringify(report));const video=p.video();await c.close();if(video)await video.saveAs(path.join(out,'browser-phone-demo.webm'));
 }
}finally{await b.close()}})().catch(e=>{console.error(e);process.exitCode=1});
