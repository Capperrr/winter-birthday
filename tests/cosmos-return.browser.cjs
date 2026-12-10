/* Real browser navigation with native pointer/touch input. No physical-device claim. */
const {chromium,webkit}=require('playwright');
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const web=process.env.WINTER_ENGINE==='webkit';
const base=process.env.WINTER_PREVIEW_URL||'http://127.0.0.1:4305/';
const out=process.env.WINTER_REVIEW_DIR||'/workspace/artifacts/winter-cosmos-return';
fs.mkdirSync(out,{recursive:true});
const sizes={desktop:[1440,1000],landscape:[1376,1032],portrait:[1032,1376],split:[688,1032],phone:[390,844]};
const cases=(process.env.WINTER_CASES||(web?'landscape,portrait,split,phone':'desktop')).split(',');
const records=JSON.parse(fs.readFileSync(path.join(__dirname,'../dist/assets/star-library.json'),'utf8')).entries;
(async()=>{
 const browser=await(web?webkit.launch({headless:true}):chromium.launch({executablePath:'/usr/bin/chromium',args:['--no-sandbox','--use-angle=swiftshader','--enable-unsafe-swiftshader']}));
 try{for(const name of cases){
  const [width,height]=sizes[name],touch=name!=='desktop',prefix=(web?'webkit':'chromium')+'-'+name;
  const context=await browser.newContext({viewport:{width,height},hasTouch:touch,isMobile:touch,deviceScaleFactor:2,ignoreHTTPSErrors:true,reducedMotion:process.env.WINTER_REDUCED==='1'?'reduce':'no-preference',...(process.env.WINTER_RECORD_VIDEO==='1'?{recordVideo:{dir:path.join(out,'video'),size:{width:Math.min(width,1100),height:Math.min(height,1000)}}}:{})});
  const p=await context.newPage();p.setDefaultTimeout(25000);const errors=[];p.on('pageerror',e=>errors.push(e.message));
  const diag=()=>p.evaluate(()=>WINTER_STAR_LIBRARY.diagnostics());
  const shot=label=>p.screenshot({path:path.join(out,prefix+'-'+label+'.png')});
  const tap=async selector=>{const node=typeof selector==='string'?p.locator(selector):selector;await node.waitFor({state:'visible'});if(touch){const r=await node.boundingBox();await p.touchscreen.tap(r.x+r.width/2,r.y+r.height/2);}else await node.click();};
  const stage=async id=>p.waitForFunction(id=>document.querySelector('#'+id).classList.contains('is-active'),id);
  const assertSky=async()=>{await stage('cosmos-blessings');assert.equal(await p.locator('#winter-cosmos-dialog').evaluate(e=>e.open),true);assert.equal(await p.locator('#cosmos-close-label').textContent(),'退出宇宙');};
  try{
   await p.goto(new URL('?preview=starlight#about',base).href,{waitUntil:'domcontentloaded'});
   await p.waitForFunction(()=>window.WINTER_STAR_LIBRARY?.diagnostics().state==='ready');await assertSky();await p.waitForTimeout(650);
   assert.match(await p.locator('.library-explore-hint').innerText(),/轻点星星，阅读并收集/);assert.match(await p.locator('.library-explore-hint').innerText(),/向右轻滑/);
   const header=await p.locator('.library-heading').boundingBox(),back=await p.locator('#cosmos-close').boundingBox();assert.ok(back.height>=44);assert.ok(header.y>back.y+back.height);assert.ok(header.x>=0&&header.x+header.width<=width+1);
   const targets=await p.locator('.library-star-target:not([hidden])').evaluateAll(es=>es.map(e=>e.getBoundingClientRect().toJSON()));for(const r of targets)assert.ok(r.y>=header.y+header.height+8,'hint does not overlap star touch areas');
   await shot('sky-hint');
   // Swipe right with native events, then read a star with a native tap/click.
   const before=(await diag()).pan,x=width*.33,y=height*.56,end=x+Math.min(230,width*.43);
   let native=null;
   if(touch&&web){const proxy=p._connection.toImpl(p).delegate._pageProxySession;native=(type,x)=>proxy.send('Input.dispatchTouchEvent',{type,touchPoints:[{x:Math.round(x),y:Math.round(y),id:9}],modifiers:0});}
   if(native)await native('touchStart',x);else{await p.mouse.move(x,y);await p.mouse.down();}
   for(let next=x+18;next<end;next+=18){if(native)await native('touchMove',next);else await p.mouse.move(next,y);await p.waitForTimeout(25);}
   if(native)await native('touchEnd',end);else await p.mouse.up();
   await p.waitForTimeout(1600);assert.ok(Math.abs((await diag()).pan-before)>50);assert.equal((await diag()).selected,null);assert.ok((await diag()).visible.length>0,'rightward exploration keeps readable stars reachable');
   const star=p.locator('.library-star-target:not([hidden])').first(),id=await star.getAttribute('data-star-id');await tap(star);await p.waitForFunction(()=>!!WINTER_STAR_LIBRARY.diagnostics().selected);
   assert.equal(await p.locator('#library-reading-body').textContent(),records.find(r=>r.id===id).body);assert.ok((await diag()).read.includes(id));assert.equal(await p.locator('#cosmos-close-label').textContent(),'返回星空');
   await tap('#cosmos-close');await p.waitForFunction(()=>document.querySelector('#library-reader').hidden);await assertSky();
   const saved=await diag();
   await tap('#library-to-gallery');await stage('cosmos-gallery');assert.equal(await p.locator('#cosmos-close-label').textContent(),'返回星空');
   await tap('.memory-expand');await p.waitForTimeout(1300);await tap(p.locator('.photo-memory').nth(5));await p.locator('#cosmos-photo-lightbox:not([hidden])').waitFor();await p.locator('#cosmos-lightbox-photo').evaluate(e=>e.decode());
   assert.match(await p.locator('#cosmos-lightbox-close').innerText(),/返回相册\s*×/);await shot('photo-return');await tap('#cosmos-lightbox-close');assert.equal(await p.locator('#cosmos-photo-lightbox').evaluate(e=>e.hidden),true);await stage('cosmos-gallery');assert.equal(await p.locator('#cosmos-photo-wall').getAttribute('data-expanded'),'true');await shot('album-return');
   await tap('#cosmos-close');await assertSky();assert.ok((await diag()).read.includes(id));assert.ok(Math.abs((await diag()).pan-saved.pan)<1,'album returns to the same sky position');
   await tap('#cosmos-to-apod');await stage('cosmos-apod');assert.equal(await p.locator('#cosmos-close-label').textContent(),'返回星空');await shot('apod-return');await tap('#cosmos-close');await assertSky();
   // Keyboard/native dialog cancel follows the same hierarchy, including nested zoom.
   await tap('#cosmos-to-apod');await stage('cosmos-apod');await p.keyboard.press('Escape');await assertSky();
   await tap('#library-to-gallery');await stage('cosmos-gallery');await tap('.memory-expand');await p.waitForTimeout(1100);await tap(p.locator('.photo-memory').nth(5));await p.locator('#cosmos-photo-lightbox:not([hidden])').waitFor();await p.keyboard.press('Escape');assert.equal(await p.locator('#cosmos-photo-lightbox').evaluate(e=>e.hidden),true);await stage('cosmos-gallery');await p.keyboard.press('Escape');await assertSky();
   // Explore to a real supplied book, then open it normally; no unverified status notice.
   await p.evaluate(()=>{const d=WINTER_STAR_LIBRARY.diagnostics(),spacing=Math.max(115,Math.min(420,innerWidth*.34));WINTER_STAR_LIBRARY.explore(7.367*spacing-innerWidth*.5-d.pan)});
   const book=p.locator('[data-star-id="towards-spring"]');await book.waitFor({state:'visible'});await p.waitForTimeout(250);await tap(book);await p.waitForFunction(()=>WINTER_STAR_LIBRARY.diagnostics().selected==='towards-spring');
   assert.equal(await p.locator('#library-reading-body').textContent(),records.find(r=>r.id==='towards-spring').body);assert.equal(await p.locator('#library-reading-source').textContent(),'');assert.equal(await p.locator('#cosmos-blessings').innerText().then(x=>x.includes('出处待核对')),false);await shot('book-no-status');
   await p.keyboard.press('Escape');await p.waitForFunction(()=>document.querySelector('#library-reader').hidden);await assertSky();
   await tap('#cosmos-close');await p.waitForFunction(()=>!document.querySelector('#winter-cosmos-dialog').open);assert.equal(await p.evaluate(()=>location.hash),'#about');
   assert.deepEqual(errors,[]);
   const report={engine:web?'WebKit':'Chromium',version:browser.version(),viewport:[width,height],dpr:2,physicalDevice:false,reduced:process.env.WINTER_REDUCED==='1',checks:['tap/read/collect and right-swipe hint visible','right drag works','read saves stable star ID','reader back stays in sky','zoom back stays in expanded album','album back restores sky pan and read state','astronomy back stays in sky','Escape follows same hierarchy','book original retained without source warning','only explicit root exit returns to About'],saved,errors};fs.writeFileSync(path.join(out,prefix+'-report.json'),JSON.stringify(report,null,2));console.log('PASS',prefix);
  }catch(error){await shot('FAILED').catch(()=>{});fs.writeFileSync(path.join(out,prefix+'-failure.json'),JSON.stringify({error:error.stack,diagnostics:await diag().catch(()=>null)},null,2));throw error;}
  finally{const video=p.video();await context.close();if(video)fs.writeFileSync(path.join(out,prefix+'-video-path.txt'),await video.path());}
 }}finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
