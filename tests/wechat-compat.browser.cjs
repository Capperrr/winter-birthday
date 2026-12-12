/* Native automated touch with a WeChat UA and explicit failure injection.
   This does not pretend to run the proprietary WeChat app on physical hardware. */
const {chromium,webkit,devices}=require('playwright');
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const web=process.env.WINTER_ENGINE==='webkit';
const injectFault=process.env.WINTER_SKIP_MEDIA_FAULT!=='1';
const base=process.env.WINTER_PREVIEW_URL||'http://127.0.0.1:4310/';
const out=process.env.WINTER_REVIEW_DIR||'/workspace/artifacts/winter-wechat-compat';
fs.mkdirSync(out,{recursive:true});
(async()=>{
 const browser=await(web?webkit.launch({headless:true}):chromium.launch({executablePath:'/usr/bin/chromium',args:['--no-sandbox','--use-angle=swiftshader','--enable-unsafe-swiftshader']}));
 try{
  const context=await browser.newContext({...devices['iPhone 13'],viewport:{width:390,height:844},deviceScaleFactor:2,ignoreHTTPSErrors:true,userAgent:devices['iPhone 13'].userAgent+' MicroMessenger/8.0.55 NetType/WIFI Language/zh_CN',reducedMotion:'reduce',...(process.env.WINTER_RECORD_VIDEO==='1'?{recordVideo:{dir:path.join(out,'recordings'),size:{width:390,height:844}}}:{})});
  await context.addInitScript(()=>{
   window.nativeVoiceTaps=[];
   document.addEventListener('click',event=>{
    if(event.target.closest?.('#winter-voice-tap')&&event.isTrusted){window.lastNativeVoiceTap=performance.now();nativeVoiceTaps.push({trusted:true,active:navigator.userActivation?.isActive??null});}
   },true);
   const original=HTMLMediaElement.prototype.play;
   HTMLMediaElement.prototype.play=function(...args){
    // Model an in-app browser which does not delegate activation from a child iframe.
    if(this.src.includes('/api/gwen-voice')&&performance.now()-(window.lastNativeVoiceTap??-Infinity)>100)
      return Promise.reject(new DOMException('Needs a tap in the player document','NotAllowedError'));
    return original.apply(this,args);
   };
  });
  const p=await context.newPage();p.setDefaultTimeout(35000);const errors=[],voiceRequests=[];
  p.on('pageerror',e=>errors.push(e.message));
  const mediaResponses=[],failedMedia=[];
  p.on('requestfailed',r=>{if(r.url().includes('/api/gwen-voice'))failedMedia.push({url:r.url(),failure:r.failure()});});
  p.on('response',r=>{if(r.url().includes('/api/gwen-voice'))mediaResponses.push({url:r.url(),status:r.status(),type:r.headers()['content-type'],range:r.headers()['content-range']});});
  let rejectFirst=true;
  p.on('request',request=>{if(request.url().includes('/api/gwen-voice'))voiceRequests.push(request.url());});
  if(injectFault&&process.env.WINTER_NATIVE_MEDIA_FAULT!=='1')await p.route('**/api/gwen-voice*',route=>{
   if(rejectFirst){rejectFirst=false;return route.fulfill({status:503,contentType:'application/json',body:'{"error":"temporary failure"}'});}
   return route.continue();
  });
  const tap=async locator=>{await locator.scrollIntoViewIfNeeded();const r=await locator.boundingBox();await p.touchscreen.tap(r.x+r.width/2,r.y+r.height/2);};
  await p.goto(new URL('#home',base).href,{waitUntil:'domcontentloaded'});
  const home=p.frameLocator('#night-bloom-frame');await home.locator('#ui.on').waitFor();await home.locator('#sound').evaluate(()=>window.winterBloom.setActive(false));
  const control=p.locator('#winter-voice-tap');await control.waitFor();
  const hit=await control.boundingBox();assert.ok(hit.height>=44);
  await tap(control);if(injectFault){await p.waitForFunction(()=>{const a=document.getElementById('winter-voice-player');return a.error!==null||(!a.paused&&a.currentTime>.3);});if(await p.evaluate(()=>document.getElementById('winter-voice-player').error!==null))await tap(control);}try{await p.waitForFunction(()=>{const a=document.getElementById('winter-voice-player');return !a.paused&&a.currentTime>.3;});}catch(error){
   const failure=await p.evaluate(()=>({state:WINTER_VOICE.diagnostics(),taps:nativeVoiceTaps,source:document.getElementById('winter-voice-player').src,notice:document.getElementById('night-bloom-frame').contentDocument.getElementById('notice').textContent}));
   fs.writeFileSync(path.join(out,(web?'webkit':'chromium')+'-failure.json'),JSON.stringify({failure,voiceRequests,mediaResponses,failedMedia,errors},null,2));console.error(JSON.stringify({failure,failedMedia}));throw error;
  }
  const audio=await p.evaluate(()=>({state:WINTER_VOICE.diagnostics(),taps:nativeVoiceTaps,duration:document.getElementById('winter-voice-player').duration,players:document.querySelectorAll('#winter-voice-player').length}));
  assert.equal(audio.state.trustedTap,true);assert.equal(audio.players,1);assert.ok(Math.abs(audio.duration-163.136)<.25);if(injectFault)assert.ok(voiceRequests.some(u=>u.includes('?retry=')));
  await p.screenshot({path:path.join(out,(web?'webkit':'chromium')+'-voice.png')});
  await tap(p.locator('#tab-about'));await p.waitForFunction(()=>document.querySelector('#main').dataset.page==='about');
  assert.equal(await control.isVisible(),false);
  await tap(p.locator('#tab-our-world'));await p.waitForFunction(()=>window.WINTER_OUR_WORLD?.diagnostics().phase==='open');
  const q=id=>p.locator('#winter-our-world-surface #'+id);
  let send;
  if(web){const proxy=p._connection.toImpl(p).delegate._pageProxySession;send=(type,points)=>proxy.send('Input.dispatchTouchEvent',{type,touchPoints:points.map(v=>({...v,x:Math.round(v.x),y:Math.round(v.y)})),modifiers:0});}
  else{const cd=await context.newCDPSession(p);send=(type,points)=>cd.send('Input.dispatchTouchEvent',{type,touchPoints:type==='touchEnd'?[]:points});}
  const pin=p.locator('#winter-our-world-surface .pin.active');await pin.scrollIntoViewIfNeeded();
  const r=await pin.boundingBox(),x=r.x+r.width/2,y=r.y+r.height/2;
  const before=await p.evaluate(()=>WINTER_WORLD.diagnostics());
  await send('touchStart',[{x,y,id:7}]);
  for(let i=1;i<=7;i++){await send('touchMove',[{x:x+i*10,y:y-i*2,id:7}]);await p.waitForTimeout(35);}
  await send('touchEnd',[{x:x+70,y:y-14,id:7}]);
  await p.waitForFunction(lon=>Math.abs(WINTER_WORLD.diagnostics().lon-lon)>.2,before.lon);
  assert.equal(await q('destination').evaluate(e=>e.hidden),true,'dragging a pin must not click/open it');
  const dragged=await p.evaluate(()=>WINTER_WORLD.diagnostics());
  await p.waitForTimeout(750);
  const g=await q('globe').boundingBox(),cx=g.x+g.width/2,cy=g.y+g.height*.65;
  const points=d=>[{x:cx-g.width*d,y:cy,id:7},{x:cx+g.width*d,y:cy,id:8}];
  const zoom=await p.evaluate(()=>WINTER_WORLD.diagnostics().zoomTarget);
  await send('touchStart',points(.10));
  for(let i=1;i<=5;i++){await send('touchMove',points(.10+i*.018));await p.waitForTimeout(35);}
  await send('touchEnd',points(.19));
  assert.ok(await p.evaluate(z=>WINTER_WORLD.diagnostics().zoomTarget>z+.15,zoom));
  await p.waitForTimeout(800);
  await tap(q('recenter'));await p.waitForTimeout(600);
  const current=p.locator('#winter-our-world-surface .pin.active');await tap(current);
  await q('destination').waitFor({state:'visible'});await q('photo').waitFor({state:'visible'});
  await p.waitForFunction(()=>{const e=document.getElementById('winter-our-world-surface').shadowRoot.getElementById('photo');return e.complete&&e.naturalWidth>0;});
  await p.waitForFunction(()=>{const e=document.getElementById('winter-our-world-surface').shadowRoot.getElementById('photo');return Number(getComputedStyle(e).opacity)>.98;});
  await p.screenshot({path:path.join(out,(web?'webkit':'chromium')+'-destination.png')});
  assert.deepEqual(errors,[]);
  const report={engine:web?'WebKit':'Chromium',physicalWeChat:false,viewport:[390,844],nativeTouch:true,recoveryFrom503Tested:injectFault,audio,voiceRequests,pinDragLongitudeChange:Math.abs(dragged.lon-before.lon),singleTapOpensPhotograph:true,pinch:true,errors};
  fs.writeFileSync(path.join(out,(web?'webkit':'chromium')+'-report.json'),JSON.stringify(report,null,2));
  console.log('PASS',JSON.stringify(report));const video=p.video();await context.close();if(video)await video.saveAs(path.join(out,(web?'webkit':'chromium')+'-iphone-touch.webm'));
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
