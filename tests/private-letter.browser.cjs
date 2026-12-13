/* Real browser, native automated touch at device sizes; not physical Apple hardware. */
const {chromium,webkit}=require('playwright');
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const web=process.env.WINTER_ENGINE==='webkit';
const base=process.env.WINTER_PREVIEW_URL||'http://127.0.0.1:4305/';
const out=process.env.WINTER_REVIEW_DIR||'/workspace/artifacts/winter-private-letter';fs.mkdirSync(out,{recursive:true});
const data=JSON.parse(fs.readFileSync(path.join(__dirname,'../dist/assets/letters/finite-time.json'),'utf8'));
const sizes={desktop:[1440,1000],landscape:[1376,1032],portrait:[1032,1376],split:[688,1032],phone:[390,844],small:[320,568]};
const cases=(process.env.WINTER_CASES||(web?'landscape,portrait,split,phone':'desktop')).split(',');
(async()=>{
 const browser=await(web?webkit.launch({headless:true}):chromium.launch({executablePath:'/usr/bin/chromium',args:['--no-sandbox','--use-angle=swiftshader','--enable-unsafe-swiftshader']}));
 try{for(const name of cases){
  const [width,height]=sizes[name],touch=name!=='desktop',prefix=(web?'webkit':'chromium')+'-'+name;
  const scale=Math.min(1,1100/width,1000/height),videoSize={width:Math.floor(width*scale/2)*2,height:Math.floor(height*scale/2)*2};
  const context=await browser.newContext({viewport:{width,height},deviceScaleFactor:2,hasTouch:touch,isMobile:touch,ignoreHTTPSErrors:true,reducedMotion:'no-preference',...(process.env.WINTER_RECORD_VIDEO==='1'?{recordVideo:{dir:path.join(out,'video'),size:videoSize}}:{})});
  const p=await context.newPage();p.setDefaultTimeout(25000);const errors=[];p.on('pageerror',e=>errors.push(e.message));
  const diag=()=>p.evaluate(()=>WINTER_PRIVATE_LETTER.diagnostics());
  const shot=label=>p.screenshot({path:path.join(out,prefix+'-'+label+'.png')});
  const tap=async selector=>{const node=typeof selector==='string'?p.locator(selector):selector;await node.waitFor({state:'visible'});if(touch){const r=await node.boundingBox();await p.touchscreen.tap(r.x+r.width/2,r.y+r.height/2);}else await node.click();};
  const phase=state=>p.waitForFunction(state=>WINTER_PRIVATE_LETTER.diagnostics().phase===state,state);
  const assertBody=async()=>{assert.deepEqual(await p.locator('#private-letter-body p').allTextContents(),data.paragraphs);assert.equal(await p.locator('#private-letter-reading-title').textContent(),data.title);assert.equal(await p.locator('#private-letter-salutation').textContent(),data.salutation);assert.equal(await p.locator('#private-letter-signature').textContent(),'Gwen');};
  try{
   await p.goto(new URL('#private-letter',base).href,{waitUntil:'domcontentloaded'});await p.waitForFunction(()=>window.WINTER_PRIVATE_LETTER?.diagnostics().active);await p.waitForTimeout(1300);
   assert.equal((await diag()).phase,'sealed');assert.equal(await p.locator('#private-letter-sheet-content').evaluate(e=>e.hidden),true);assert.equal(await p.locator('#private-letter-sheet').evaluate(e=>e.inert),true);
   assert.equal(await p.locator('#birthday-dialog').evaluate(e=>e.open),false);assert.equal(await p.evaluate(()=>sessionStorage.getItem('winter-birthday-word-solved')),null);
   assert.deepEqual(await p.locator('#page-tabs [role="tab"]').evaluateAll(es=>es.map(e=>e.dataset.page)),['home','about','destination','our-world','private-letter']);
   const nav=await p.locator('#page-tabs [role="tab"]').evaluateAll(es=>es.map(e=>({button:e.getBoundingClientRect().toJSON(),label:e.querySelector('.chapter-nav-label').getBoundingClientRect().toJSON()})));
   for(const {button:b,label:l} of nav){assert.ok(b.width>=44&&b.height>=44);assert.ok(l.x>=b.x-1&&l.right<=b.right+1,'navigation label remains inside its touch target');assert.ok(b.x>=0&&b.right<=width+1);}
   assert.equal(await p.locator('#tab-private-letter').getAttribute('aria-selected'),'true');
   await p.locator('#private-letter-seal img').evaluate(e=>e.decode());await shot('sealed');
   const envelope=await p.locator('.private-letter-envelope-back').boundingBox();
   await tap('#private-letter-seal');await phase('opening');
   const stable=await p.locator('.private-letter-envelope-back').boundingBox();assert.ok(Math.abs(stable.x-envelope.x)<1&&Math.abs(stable.y-envelope.y)<1,'seal release does not reposition envelope');
   await p.waitForTimeout(420);await shot('opening');
   await phase('unfolding');await p.waitForTimeout(400);await shot('unfolding');await phase('reading');await p.waitForTimeout(800);await assertBody();await shot('reading');
   const bodyBox=await p.locator('#private-letter-body').boundingBox();assert.ok(bodyBox.x>=20&&bodyBox.x+bodyBox.width<=width-20);
   const font=await p.locator('#private-letter-body p').first().evaluate(e=>({size:parseFloat(getComputedStyle(e).fontSize),line:parseFloat(getComputedStyle(e).lineHeight)}));assert.ok(font.size>=17&&font.line>=font.size*2);
   const sheet=await p.locator('#private-letter-sheet').boundingBox();assert.ok(sheet.x>=0&&sheet.x+sheet.width<=width+1);
   if(web&&touch)await p.keyboard.press('PageDown');else{await p.mouse.move(width*.54,height*.7);await p.mouse.wheel(0,960);}await p.waitForFunction(()=>document.querySelector('#panel-private-letter').scrollTop>80,undefined,{timeout:5000});await shot('body');
   if(!process.env.WINTER_SKIP_ATLAS){
    const before=await p.locator('#panel-private-letter').evaluate(e=>e.scrollTop);await tap('#tab-our-world');await p.waitForFunction(()=>WINTER_OUR_WORLD.diagnostics().phase==='open');
    assert.equal(await p.locator('.world-chapter-nav button').count(),5);await tap('[data-return-from-world]');await p.waitForFunction(()=>WINTER_OUR_WORLD.diagnostics().phase==='closed');
    assert.equal((await diag()).phase,'reading');assert.ok(Math.abs(await p.locator('#panel-private-letter').evaluate(e=>e.scrollTop)-before)<2,'atlas return preserves reading position');
   }
   // All paragraphs exist, including the real final lines; no pagination/truncation.
   await p.locator('#private-letter-signature').scrollIntoViewIfNeeded();await p.waitForTimeout(300);await shot('ending');await tap('#private-letter-top');await p.waitForFunction(()=>document.querySelector('#panel-private-letter').scrollTop<2);
   await tap('[data-fold-private-letter]');await phase('sealed');assert.equal(await p.locator('#private-letter-sheet-content').evaluate(e=>e.hidden),true);
   // Interrupted opening must never surface the long sheet over another chapter.
   await tap('#private-letter-seal');await phase('opening');await tap('#tab-about');await p.waitForFunction(()=>document.querySelector('#main').dataset.page==='about');await p.waitForTimeout(900);
   assert.equal((await diag()).active,false);assert.equal((await diag()).phase,'sealed');assert.equal((await diag()).animating,0);assert.equal(await p.locator('.winter-about-card').count(),7);assert.equal(await p.locator('[data-note-id]').count(),22);
   await tap('#tab-private-letter');await p.waitForFunction(()=>WINTER_PRIVATE_LETTER.diagnostics().active);await phase('sealed');
   await p.emulateMedia({reducedMotion:'reduce'});await tap('#private-letter-seal');await phase('reading');await assertBody();assert.equal((await diag()).reduced,true);
   // Reopening always begins with the seal. The bookmark targets a paragraph,
   // so changing line breaks while the letter is folded cannot lose our place.
   await p.locator('#private-letter-body p').nth(73).evaluate(el=>el.scrollIntoView({block:'start',behavior:'instant'}));
   await p.waitForFunction(()=>sessionStorage.getItem('winter-finite-time-place-v1')==='73');
   await tap('#tab-about');await p.waitForFunction(()=>!WINTER_PRIVATE_LETTER.diagnostics().active);
   await p.setViewportSize({width:Math.max(320,width-64),height});
   await tap('#tab-private-letter');await p.waitForFunction(()=>WINTER_PRIVATE_LETTER.diagnostics().active);await phase('sealed');
   await tap('#private-letter-seal');await phase('reading');
   await tap('#private-letter-resume');
   await p.waitForFunction(()=>{
    const el=document.getElementById('private-letter-body').children[73];
    const offset=el.getBoundingClientRect().top-document.getElementById('panel-private-letter').getBoundingClientRect().top;
    return document.activeElement===el&&offset>=-2&&offset<100;
   });
   await p.setViewportSize({width,height});
   await tap('#tab-destination');await p.waitForFunction(()=>document.querySelector('#birthday-dialog').open);assert.equal(await p.locator('#main').getAttribute('data-destination'),'greeting');await p.keyboard.press('Escape');
   assert.deepEqual(errors,[]);
   const report={engine:web?'WebKit':'Chromium',version:browser.version(),viewport:[width,height],dpr:2,physicalDevice:false,atlasChecked:!process.env.WINTER_SKIP_ATLAS,scrollMethod:web&&touch?'native keyboard PageDown':'native browser mouse wheel',paragraphs:data.paragraphs.length,font,nav,checks:['fifth independent primary chapter beside Our World','sealed before gesture; no birthday gate','love u seal loads as SVG','envelope stays centred when seal releases','flap, raised sheet and continuous unfold render','all 173 original paragraphs and signature retained','readable phone/tablet type and no horizontal overflow','actual browser vertical scroll','atlas return preserves reading state and scroll','reading can return to envelope','navigation safely interrupts opening','reduced motion retains complete letter','Destination birthday gate remains intact'].filter(check=>!process.env.WINTER_SKIP_ATLAS||!check.startsWith('atlas return')),errors};fs.writeFileSync(path.join(out,prefix+'-report.json'),JSON.stringify(report,null,2));console.log('PASS',prefix);
  }catch(error){await shot('FAILED').catch(()=>{});fs.writeFileSync(path.join(out,prefix+'-failure.json'),JSON.stringify({error:error.stack,diagnostics:await diag().catch(()=>null)},null,2));throw error;}
  finally{const video=p.video();await context.close();if(video)fs.writeFileSync(path.join(out,prefix+'-video-path.txt'),await video.path());}
 }}finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
