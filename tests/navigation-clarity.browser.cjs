/* Real browser checks for the primary chapter navigation and About reading path.
   WebKit is touch emulation, not a physical iPad. No birthday unlock is pre-seeded. */
const {chromium,webkit,devices}=require('playwright');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const wpe=process.env.WINTER_ENGINE==='webkit';
const base=process.env.WINTER_PREVIEW_URL||'http://127.0.0.1:4305/';
const out=process.env.WINTER_REVIEW_DIR||'/workspace/artifacts/winter-navigation';
const dpr=Number(process.env.WINTER_DPR||2);
const sizes={desktop:[1440,1000],landscape:[1376,1032],portrait:[1032,1376],split:[688,1032],phone:[390,844]};
const cases=(process.env.WINTER_CASES||(wpe?'landscape,portrait,split,phone':'desktop')).split(',');
fs.mkdirSync(out,{recursive:true});
(async()=>{
 const browser=await(wpe?webkit.launch({headless:true}):chromium.launch({executablePath:'/usr/bin/chromium',args:['--no-sandbox','--use-angle=swiftshader','--enable-unsafe-swiftshader']}));
 try {for(const name of cases){
  const [width,height]=sizes[name],touch=name!=='desktop';
  const context=await browser.newContext({...(touch?devices['iPad (gen 7)']:{}),viewport:{width,height},deviceScaleFactor:dpr,ignoreHTTPSErrors:true,reducedMotion:name==='desktop'?'no-preference':'reduce',...(wpe||process.env.WINTER_RECORD_VIDEO==='1'?{recordVideo:{dir:path.join(out,'raw-video'),size:{width:960,height:720}}}:{})});
  const p=await context.newPage();p.setDefaultTimeout(45000);const errors=[];p.on('pageerror',e=>errors.push(e.message));
  const shot=label=>process.env.WINTER_SKIP_SCREENSHOTS?Promise.resolve():p.screenshot({path:path.join(out,name+'-'+label+'.png'),animations:'disabled'});
  async function tap(locator){await locator.scrollIntoViewIfNeeded();if(touch){const r=await locator.boundingBox();assert.ok(r);await p.touchscreen.tap(r.x+r.width/2,r.y+r.height/2);}else await locator.click();}
  async function assertHeader(selector){const boxes=await p.locator(selector).evaluateAll(items=>items.map(e=>{const r=e.getBoundingClientRect();return{x:r.x,y:r.y,width:r.width,height:r.height,text:e.textContent.trim()}}));assert.equal(boxes.length,4);for(const b of boxes){assert.ok(b.x>=-1&&b.x+b.width<=innerWidth+1,b.text);assert.ok(b.height>=44,b.text);}for(let i=1;i<boxes.length;i++)assert.ok(boxes[i].x>=boxes[i-1].x+boxes[i-1].width-1);}
  // Keep the viewport width in Node assertions explicit, not a simulated DOM constant.
  const innerWidth=width;
  const worldState=()=>p.evaluate(()=>WINTER_OUR_WORLD.diagnostics().phase);
  try{
   await p.goto(new URL('#about',base).href,{waitUntil:'domcontentloaded'});
   await p.locator('#panel-about[data-about-mode="intro"]').waitFor({state:'attached'});
   await p.locator('.winter-about-card').first().waitFor();
   await assertHeader('#page-tabs [role="tab"]');
   assert.equal(await p.locator('#page-tabs #tab-our-world').count(),1);
   assert.equal(await p.locator('.header-actions [data-open-our-world]').count(),0);
   assert.match(await p.locator('#tab-our-world').textContent(),/一起看世界/);
   assert.equal(await p.locator('.about-chapter-nav button').count(),3);
   await shot('about-photos');
   await tap(p.locator('.winter-about-to-notes'));
   await p.locator('#panel-about[data-about-mode="notes"]').waitFor({state:'attached'});
   await p.waitForFunction(()=>document.querySelector('.about-reading-hint-copy').textContent.includes('走过的路'));
   await p.locator('.about-reading-hint').waitFor({state:'visible'});
   const hint=await p.locator('.about-reading-hint').boundingBox();assert.ok(hint.y>=0&&hint.y+hint.height<=height);
   assert.equal(await p.locator('[data-note-id]').count(),22);
   await shot('notes-guide');
   await tap(p.locator('[data-note-id="1"]'));await p.locator('#note-input').fill('Navigation regression · 留在原处。');await tap(p.locator('.editor-save'));
   await tap(p.locator('.about-reading-hint'));
   await p.waitForFunction(()=>{const r=document.querySelector('#about-journey-bridge').getBoundingClientRect();return r.y<innerHeight&&r.bottom>100});
   await shot('journey-invitation');
   await tap(p.locator('#open-journey'));
   await p.locator('#main[data-route="journey"]').waitFor({state:'attached'});
   await p.waitForFunction(()=>document.querySelector('.about-chapter-nav [data-about-section="journey"]').getAttribute('aria-current')==='step');
   assert.equal(await p.evaluate(()=>sessionStorage.getItem('winter-birthday-word-solved')),null);
   await shot('journey');
   console.log(name,'journey reached');
   for(let i=0;i<5;i++){await tap(p.locator('[data-journey-stop="'+i+'"]'));await p.waitForFunction(i=>document.querySelector('#journey-page').dataset.stop===String(i),i);}
   await p.waitForFunction(()=>{const y=document.querySelector('#panel-about').scrollTop;if(window.lastReadingY===y){window.stableReadingFrames=(window.stableReadingFrames||0)+1;}else window.stableReadingFrames=0;window.lastReadingY=y;return window.stableReadingFrames>=5;});
   const before=await p.evaluate(()=>({hash:location.hash,scroll:document.querySelector('#panel-about').scrollTop,mode:document.querySelector('#panel-about').dataset.aboutMode,stop:document.querySelector('#journey-page').dataset.stop}));
   await tap(p.locator('#tab-our-world'));await p.waitForFunction(()=>WINTER_OUR_WORLD.diagnostics().phase==='open');
   await assertHeader('.world-chapter-nav button');
   assert.equal(await p.locator('#tab-our-world').getAttribute('aria-selected'),'true');
   assert.equal(await p.locator('.world-chapter-nav [aria-current="page"]').count(),1);
   assert.equal(await p.locator('#winter-our-world-surface #random').textContent(),'随机漫游');
   await shot('our-world');
   console.log(name,'Our World reached');
   await tap(p.locator('[data-return-from-world]'));await p.waitForFunction(()=>WINTER_OUR_WORLD.diagnostics().phase==='closed');
   const after=await p.evaluate(()=>({hash:location.hash,scroll:document.querySelector('#panel-about').scrollTop,mode:document.querySelector('#panel-about').dataset.aboutMode,stop:document.querySelector('#journey-page').dataset.stop}));
   assert.equal(after.hash,before.hash);assert.ok(Math.abs(after.scroll-before.scroll)<=2);assert.equal(after.mode,before.mode);assert.equal(after.stop,before.stop);
   console.log(name,'journey position restored');
   await tap(p.locator('[data-about-section="notes"]'));await p.locator('#main[data-route="about"]').waitFor({state:'attached'});await p.locator('#panel-about[data-about-mode="notes"]').waitFor({state:'attached'});
   assert.match(await p.locator('[data-note-id="1"]').textContent(),/Navigation regression/);
   await tap(p.locator('[data-about-section="journey"]'));await p.locator('#main[data-route="journey"]').waitFor({state:'attached'});
   await tap(p.locator('[data-about-section="photos"]'));await p.locator('#main[data-route="about"]').waitFor({state:'attached'});await p.locator('#panel-about[data-about-mode="intro"]').waitFor({state:'attached'});
   await tap(p.locator('#tab-our-world'));await p.waitForFunction(()=>WINTER_OUR_WORLD.diagnostics().phase==='open');
   await tap(p.locator('[data-world-route="destination"]'));await p.waitForFunction(()=>WINTER_OUR_WORLD.diagnostics().phase==='closed');
   await p.locator('#birthday-dialog[open]').waitFor({state:'attached'});assert.equal(await p.locator('#main').getAttribute('data-page'),'destination');
   await tap(p.locator('#birthday-okay-one'));assert.equal(await p.locator('#main').getAttribute('data-destination'),'envelope');
   await tap(p.locator('#tab-our-world'));await p.waitForFunction(()=>WINTER_OUR_WORLD.diagnostics().phase==='open');
   await tap(p.locator('[data-world-route="home"]').first());await p.waitForFunction(()=>WINTER_OUR_WORLD.diagnostics().phase==='closed');
   await p.locator('#main[data-route="home"]').waitFor({state:'attached'});
   await assertHeader('#page-tabs [role="tab"]');
   assert.equal(await p.locator('#home-photos-toggle,#home-photographs,#home-photo-viewer').count(),0);assert.ok(await p.locator('#winter-music-toggle .action-label').isVisible());
   // The original flower engine renders normally; pause it after one complete frame for the capture.
   const flower=p.frameLocator('#night-bloom-frame');await flower.locator('#ui.on').waitFor();await flower.locator('#sound').evaluate(()=>window.winterBloom.setActive(false));
   await shot('home-navigation');
   assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
   assert.deepEqual(errors,[]);
   const report={engine:wpe?'WebKit':'Chromium',viewport:[width,height],dpr,checks:['four primary chapters','bilingual labels','three-part About path','visible continuation cue','22 notes retained','five original journey stops','return restores scroll and station','explicit route navigation','Destination gate retained','Home artwork and controls retained'],before,after,errors,physicalDevice:false};
   fs.writeFileSync(path.join(out,name+'-report.json'),JSON.stringify(report,null,2));console.log('PASS',name,JSON.stringify(report));
  }catch(e){await shot('FAILED').catch(()=>{});console.error('FAIL',name,e);throw e;}
  finally{const video=p.video();await context.close();if(video)fs.writeFileSync(path.join(out,name+'-video-path.txt'),await video.path());}
 }}finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
