/* Real browser onboarding and next-action feedback; not a physical WeChat test. */
const {chromium,webkit,devices}=require('playwright');
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const web=process.env.WINTER_ENGINE==='webkit';
const base=process.env.WINTER_PREVIEW_URL||'http://127.0.0.1:4310/';
const out=process.env.WINTER_REVIEW_DIR||'/workspace/artifacts/winter-cake-guide';
const fixture=process.env.WINTER_HAND_VIDEO;
const sizes={phone:[390,844],small:[320,568],landscape:[1376,1032]};
fs.mkdirSync(out,{recursive:true});
(async()=>{
 const browser=await(web?webkit.launch({headless:true}):chromium.launch({executablePath:'/usr/bin/chromium',args:['--no-sandbox','--use-angle=swiftshader','--enable-unsafe-swiftshader','--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream',...(fixture?['--use-file-for-fake-video-capture='+fixture]:[])]}));
 try{for(const [w,h] of (process.env.WINTER_CASES||'phone,small,landscape').split(',').map(name=>sizes[name])){
  const context=await browser.newContext({...devices['iPhone 13'],viewport:{width:w,height:h},deviceScaleFactor:1,ignoreHTTPSErrors:true,reducedMotion:'reduce',...(process.env.WINTER_RECORD_VIDEO==='1'&&w===390?{recordVideo:{dir:path.join(out,'recordings'),size:{width:390,height:844}}}:{})});
  await context.grantPermissions(['camera']);
  await context.addInitScript(()=>{
   sessionStorage.setItem('winter-birthday-word-solved','true');window.cameraRequests=[];window.handFrames=0;window.maxDetectedHands=0;
   const original=navigator.mediaDevices.getUserMedia;
   navigator.mediaDevices.getUserMedia=function(...args){cameraRequests.push({active:navigator.userActivation?.isActive??null});return original.apply(this,args)};
   document.addEventListener('winter:hand-frame',e=>{handFrames++;maxDetectedHands=Math.max(maxDetectedHands,e.detail.hands.length)});
  });
  const p=await context.newPage();p.setDefaultTimeout(30000);const errors=[];p.on('pageerror',e=>errors.push(e.message));
  const tap=async selector=>{const e=p.locator(selector);await e.scrollIntoViewIfNeeded();const r=await e.boundingBox();await p.touchscreen.tap(r.x+r.width/2,r.y+r.height/2)};
  await p.goto(new URL('#cake',base).href,{waitUntil:'domcontentloaded'});
  await p.locator('#winter-cake-guide[open]').waitFor();await p.evaluate(()=>document.fonts.ready);
  const bounds=await p.locator('#winter-cake-guide').boundingBox();assert.ok(bounds.x>=0&&bounds.y>=0&&bounds.x+bounds.width<=w+1&&bounds.y+bounds.height<=h+1);
  assert.equal(await p.locator('.cake-guide-steps li').count(),3);
  assert.match(await p.locator('#winter-cake-guide').textContent(),/拇指与食指捏在一起/);
  assert.equal(await p.evaluate(()=>cameraRequests.length),0,'The guide itself must not request camera access');
  await p.screenshot({path:path.join(out,`${web?'webkit':'chromium'}-${w}-instructions.png`)});
  if(w===390&&!web&&fixture){
   await tap('#cake-guide-start');await p.waitForFunction(()=>document.getElementById('main').dataset.cakeHandReady==='true'&&handFrames>0,null,{timeout:60000});
   await p.waitForFunction(()=>maxDetectedHands>0,null,{timeout:20000});
   await p.locator('#main[data-cake-camera="on"] #winter-cake-preview[data-visible="true"] .cake-fingertip:not([hidden])').waitFor();
   assert.equal(await p.locator('#winter-cake-camera-note').textContent(),'');
   assert.equal(await p.evaluate(()=>cameraRequests.length),1);assert.equal(await p.evaluate(()=>cameraRequests[0].active),true);
   await p.waitForFunction(()=>document.querySelector('.winter-candle-pinch-hint').textContent.includes('捏合拇指与食指'));
   await p.screenshot({path:path.join(out,'chromium-hand-detected.png')});
   // The real SDK above detects the photographic test hand. Pause capture here
   // and replay a pinch only to verify the UI state and help-modal safety.
   await p.locator('#winter-cake-video').evaluate(e=>e.pause());
   await p.evaluate(()=>document.dispatchEvent(new CustomEvent('winter:hand-frame',{detail:{hands:[{visible:true,hand:'Right',pinching:true,x:.5,y:.55}]}})));
   assert.match(await p.locator('.winter-candle-pinch-hint').textContent(),/捏住了，慢慢移动/);
   assert.equal(await p.locator('#cake-page').getAttribute('data-lighter'),'dragging');
   assert.equal(await p.locator('.cake-fingertip').getAttribute('data-pinch'),'true');
   await p.screenshot({path:path.join(out,'chromium-hold-prompt.png')});
   await tap('#winter-cake-help');await p.locator('#winter-cake-guide[open]').waitFor();
   assert.equal(await p.locator('#cake-page').getAttribute('data-lighter'),'resting');
   assert.equal((await p.locator('.winter-candle-count').textContent()).trim(),'0 / 5');
   await tap('#cake-guide-start');assert.equal(await p.evaluate(()=>cameraRequests.length),1,'Rereading help must not reopen the camera');
   await tap('#winter-gesture-toggle');assert.match(await p.locator('#winter-gesture-instructions').textContent(),/捏合拇指和食指/);
   await tap('#winter-gesture-stop');await p.waitForFunction(()=>!WINTER_GESTURES.active);await tap('#winter-gesture-minimise');
  }else{
   await tap('#cake-guide-later');assert.equal(await p.locator('#winter-cake-guide').evaluate(e=>e.open),false);
   await tap('#winter-cake-help');await p.locator('#winter-cake-guide[open]').waitFor();await tap('#cake-guide-close');
   assert.equal(await p.evaluate(()=>cameraRequests.length),0);
  }
  await tap('#tab-about');await p.waitForFunction(()=>document.getElementById('main').dataset.page==='about');
  assert.equal(await p.locator('#winter-cake-help').isVisible(),false);
  await p.evaluate(()=>location.hash='#cake');await p.waitForFunction(()=>document.getElementById('cake-page').dataset.sceneReady==='true'&&!document.getElementById('cake-page').hidden);
  assert.equal(await p.locator('#winter-cake-guide').evaluate(e=>e.open),false,'Do not repeat a dismissed first-visit lesson');
  assert.deepEqual(errors,[]);
  const report={engine:web?'WebKit':'Chromium',viewport:[w,h],firstVisitGuide:true,reopenHelp:true,noRepeatedGuide:true,realPhotographicHand:!!(!web&&fixture&&w===390),state:await p.evaluate(()=>({cameraRequests,handFrames,maxDetectedHands})),physicalWeChat:false,errors};
  fs.writeFileSync(path.join(out,`${web?'webkit':'chromium'}-${w}-report.json`),JSON.stringify(report,null,2));console.log('PASS',JSON.stringify(report));
  const video=p.video();await context.close();if(video)await video.saveAs(path.join(out,'browser-guide-demo.webm'));
 }}finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
