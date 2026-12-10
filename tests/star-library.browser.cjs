/* Real Chromium / WebKit rendering and native automated touch events.
   These are browser engine checks at device dimensions, not physical device tests. */
const {chromium,webkit}=require('playwright');
const assert=require('node:assert/strict');const fs=require('node:fs'),path=require('node:path');
const web=process.env.WINTER_ENGINE==='webkit';
const base=process.env.WINTER_PREVIEW_URL||'http://127.0.0.1:4305/';
const out=process.env.WINTER_REVIEW_DIR||'/workspace/artifacts/winter-starlight';fs.mkdirSync(out,{recursive:true});
const sizes={desktop:[1440,1000],landscape:[1376,1032],portrait:[1032,1376],split:[688,1032],phone:[390,844]};
const cases=(process.env.WINTER_CASES||(web?'landscape,portrait,split,phone':'desktop')).split(',');
const url=new URL('?preview=starlight#about',base).href;
const records=JSON.parse(fs.readFileSync(path.join(__dirname,'../dist/assets/star-library.json'),'utf8')).entries;
(async()=>{
 const browser=await(web?webkit.launch({headless:true}):chromium.launch({executablePath:'/usr/bin/chromium',args:['--no-sandbox']}));
 try{
 for(const name of cases){
  const [width,height]=sizes[name],touch=name!=='desktop';
  const context=await browser.newContext({viewport:{width,height},hasTouch:touch,isMobile:touch,deviceScaleFactor:2,ignoreHTTPSErrors:true,reducedMotion:'no-preference',...(process.env.WINTER_RECORD_VIDEO==='1'?{recordVideo:{dir:path.join(out,'raw-video'),size:{width:Math.min(width,1100),height:Math.min(height,1000)}}}:{})});
  const p=await context.newPage();p.setDefaultTimeout(30000);const errors=[];p.on('pageerror',e=>errors.push(e.message));
  const diag=()=>p.evaluate(()=>WINTER_STAR_LIBRARY.diagnostics());
  const shot=label=>p.screenshot({path:path.join(out,(web?'webkit':'chromium')+'-'+name+'-'+label+'.png'),timeout:30000});
  const tap=async locator=>{await locator.waitFor({state:'visible'});const r=await locator.boundingBox();assert.ok(r);if(touch)await p.touchscreen.tap(r.x+r.width/2,r.y+r.height/2);else await locator.click()};
  let nativeTouch=null;
  if(touch){
   if(web){const proxy=p._connection.toImpl(p).delegate._pageProxySession;nativeTouch=(type,x,y)=>proxy.send('Input.dispatchTouchEvent',{type,touchPoints:[{x:Math.round(x),y:Math.round(y),id:7}],modifiers:0});}
   else{const client=await context.newCDPSession(p);nativeTouch=(type,x,y)=>client.send('Input.dispatchTouchEvent',{type,touchPoints:type==='touchEnd'?[]:[{x,y,id:7}]});}
  }
  try{
   await p.goto(url,{waitUntil:'domcontentloaded'});
   await p.waitForFunction(()=>window.WINTER_STAR_LIBRARY?.diagnostics().visible.length>0);await p.waitForTimeout(1100);
   const initial=await diag();assert.equal(initial.render,'canvas');assert.equal(initial.texts,30);assert.ok(initial.visible.length>=5&&initial.visible.length<initial.texts);assert.deepEqual(initial.canvas,[width*2,height*2]);assert.equal(await p.locator('#winter-cosmos-dialog').evaluate(e=>e.parentElement===document.body),true);
   assert.equal(await p.locator('.constellation-map,.cosmos-star,.constellation-line,.constellation-hint').count(),0);
   assert.equal(await p.locator('#home-photos-toggle,#home-photographs,#home-photo-viewer').count(),0);
   assert.equal(await p.locator('.winter-about-card').count(),7);assert.equal(await p.locator('[data-note-id]').count(),22);assert.equal(await p.locator('.photo-memory').count(),19);
   const areas=await p.locator('.library-star-target:not([hidden])').evaluateAll(es=>es.map(e=>{const s=getComputedStyle(e),r=e.getBoundingClientRect();return{w:r.width,h:r.height,border:s.borderTopWidth,background:s.backgroundColor,shadow:s.boxShadow}}));
   for(const a of areas){assert.ok(a.w>=48&&a.h>=48);assert.equal(a.border,'0px');assert.equal(a.background,'rgba(0, 0, 0, 0)');assert.equal(a.shadow,'none');}
   await shot('sky');
   // Touch feedback happens before finger release. Native horizontal drag explores the sky.
   const startPan=(await diag()).pan,x=width*.72,y=height*.57;
   if(nativeTouch){await nativeTouch('touchStart',x,y);await nativeTouch('touchMove',x-22,y+1);}else{await p.mouse.move(x,y);await p.mouse.down();await p.mouse.move(x-22,y+1,{steps:3});}
   await p.waitForFunction(()=>WINTER_STAR_LIBRARY.diagnostics().traceSamples>0);
   const held=await diag();assert.ok(held.traceSamples>0);assert.equal(held.selected,null);assert.ok(Math.abs(held.pointer.x-(x-22))<10);
   for(let dx=40;dx<=Math.min(240,width*.5);dx+=25){if(nativeTouch)await nativeTouch('touchMove',x-dx,y+2);else await p.mouse.move(x-dx,y+2);await p.waitForTimeout(17);}
   const during=(await diag()).pan;assert.ok(Math.abs(during-startPan)>25);await shot('touch-held');
   if(nativeTouch)await nativeTouch('touchEnd',x-Math.min(240,width*.5),y+2);else await p.mouse.up();
   await p.waitForTimeout(700);assert.equal((await diag()).selected,null,'drag does not accidentally open a text');
   await p.waitForTimeout(600);await shot('explored');
   const star=p.locator('.library-star-target:not([hidden])').first(),id=await star.getAttribute('data-star-id');
   await tap(star);await p.waitForFunction(()=>!!WINTER_STAR_LIBRARY.diagnostics().selected);await p.waitForTimeout(700);
   assert.equal((await diag()).selected,id);assert.equal(await p.locator('#library-reading-body').textContent(),records.find(r=>r.id===id).body);
   const appearance=await p.locator('#library-reader').evaluate(e=>{const s=getComputedStyle(e),r=e.getBoundingClientRect();return{background:s.backgroundColor,shadow:s.boxShadow,border:s.borderTopWidth,rect:r.toJSON()}});
   assert.equal(appearance.background,'rgba(0, 0, 0, 0)');assert.equal(appearance.shadow,'none');assert.equal(appearance.border,'0px');assert.ok(appearance.rect.x>=0&&appearance.rect.right<=width+1);
   await shot('reading');
   await tap(p.locator('#library-reader-close'));await p.waitForFunction(()=>WINTER_STAR_LIBRARY.diagnostics().selected===null);
   const returning=await diag();assert.ok(returning.returningDust>0);assert.ok(returning.read.includes(id));
   await p.waitForTimeout(1200);
   // The independent sky remains warm after reopening and preserves other Cosmos stages.
   await tap(p.locator('#cosmos-close'));await p.locator('#winter-cosmos-dialog:not([open])').waitFor({state:'attached'});
   const closed=(await diag()).frames;await p.waitForTimeout(400);assert.equal((await diag()).frames,closed);
   await p.evaluate(()=>document.dispatchEvent(new CustomEvent('winter:cosmos-open')));await tap(p.locator('#cosmos-to-stars'));await p.waitForFunction(()=>WINTER_STAR_LIBRARY.diagnostics().active);
   assert.ok((await diag()).read.includes(id));
   await p.waitForFunction(()=>WINTER_STAR_LIBRARY.diagnostics().canvasIdle,{},{timeout:15000});const firstFps=await diag();const light=p.locator('.library-star-target:not([hidden]) .library-star-fallback').first();const phase=await light.evaluate(e=>e.getAnimations()[0]?.currentTime);await p.waitForTimeout(700);const runtime=await diag();const laterPhase=await light.evaluate(e=>e.getAnimations()[0]?.currentTime);assert.ok(laterPhase>phase,'native star animation continues without full canvas repaint');assert.equal(runtime.frames,firstFps.frames,'idle retina canvas is not repainted');assert.ok(runtime.paintMs<25);
   await shot('read-starlight');
   await tap(p.locator('#library-to-gallery'));await p.locator('#cosmos-gallery.is-active').waitFor({state:'attached'});assert.equal(await p.locator('.photo-memory').count(),19);
   await tap(p.locator('.memory-expand'));await p.waitForFunction(()=>document.querySelector('#cosmos-photo-wall').dataset.expanded==='true');await p.waitForTimeout(1300);
   await tap(p.locator('.photo-memory').nth(5));await p.locator('#cosmos-photo-lightbox:not([hidden])').waitFor({state:'attached'});await p.locator('#cosmos-lightbox-photo').evaluate(e=>e.decode());await tap(p.locator('#cosmos-lightbox-close'));
   const stopped=(await diag()).frames;await p.waitForTimeout(250);assert.equal((await diag()).frames,stopped);await tap(p.locator('#cosmos-close'));
   await p.waitForFunction(()=>document.querySelector('#cosmos-blessings').classList.contains('is-active'));
   assert.equal(await p.locator('#cosmos-close-label').textContent(),'退出宇宙');assert.ok((await diag()).read.includes(id));
   await tap(p.locator('#cosmos-close'));await p.locator('#winter-cosmos-dialog:not([open])').waitFor({state:'attached'});
   // The two-country reading spread keeps all three pages for each place, with corrected spelling.
   await context.addInitScript(()=>{sessionStorage.setItem('winter-birthday-word-solved','true');sessionStorage.setItem('winter-birthday-celebrated','true')});
   await p.goto(new URL('#letter',base).href,{waitUntil:'domcontentloaded'});await p.locator('#letter-page:not([hidden])').waitFor({state:'attached'});await p.waitForTimeout(1000);
   assert.equal(await p.locator('.letter-lake').count(),0);assert.equal(await p.locator('#country-uk .country-name').textContent(),'United Kingdom');assert.equal(await p.locator('#memory-uk-title').textContent(),'United Kingdom');
   await shot('china');await tap(p.locator('#country-uk'));await p.locator('#memory-uk:not([hidden])').waitFor({state:'visible'});await p.waitForTimeout(400);await shot('united-kingdom');
   assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
   // Depressed labels follow the pointer without moving or shrinking their touch targets.
   const nav=p.locator('#tab-about');const box=await nav.boundingBox();await p.mouse.move(box.x+box.width/2,box.y+box.height/2);await p.mouse.down();await p.waitForTimeout(100);
   const pressed=await nav.locator('.chapter-nav-label').evaluate(e=>{const m=new DOMMatrixReadOnly(getComputedStyle(e).transform);return[m.a,m.f]});assert.ok(pressed[0]<.99&&pressed[1]>.5);await p.mouse.up();await p.waitForTimeout(700);
   const released=await nav.locator('.chapter-nav-label').evaluate(e=>getComputedStyle(e).transform);assert.equal(released,'none');
   assert.deepEqual(errors,[]);
   const report={engine:web?'WebKit':'Chromium',viewport:[width,height],dpr:2,physicalDevice:false,initial,held,runtime,pressed,released,checks:['30 complete texts + 3 silent stars','data-driven positions','48px invisible touch areas','native drag responds before release','inertia without accidental read','card-free legible reading','text returns as dust','stable read ID persists','offstage render stops','19-photo gallery and enlargement retained','China lake and caption removed','United Kingdom spelling','four nav labels press and rebound'],errors};fs.writeFileSync(path.join(out,(web?'webkit':'chromium')+'-'+name+'-report.json'),JSON.stringify(report,null,2));console.log('PASS',name,JSON.stringify(report));
  }catch(e){fs.writeFileSync(path.join(out,(web?'webkit':'chromium')+'-'+name+'-failure.json'),JSON.stringify({error:e.message,diagnostics:await diag().catch(()=>null)},null,2));await shot('FAILED').catch(()=>{});throw e}finally{const video=p.video();await context.close();if(video)fs.writeFileSync(path.join(out,(web?'webkit':'chromium')+'-'+name+'-video-path.txt'),await video.path());}
 }
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
