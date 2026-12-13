/* Real browser evidence. Session flags restore access to already-completed birthday chapters. */
const {chromium,webkit,devices}=require('playwright');
const assert=require('node:assert/strict');
const fs=require('node:fs/promises');
const path=require('node:path');
const base=process.env.WINTER_PREVIEW_URL||'http://127.0.0.1:4294/';
const out=process.env.WINTER_SCENE_RESULTS||'/tmp/winter-scenes-review';
const useWebKit=process.env.WINTER_ENGINE==='webkit';
const orientation=process.env.WINTER_SCENE_SIZE||'landscape';
const viewport=orientation==='portrait'?{width:1032,height:1376}:orientation==='phone'?{width:390,height:844}:{width:1376,height:1032};
const hold=Number(process.env.WINTER_HOLD_MS||10000);
const computer=orientation==='desktop';
const activate=computer?'click':'tap';
const evidence=[];

(async()=>{
 await fs.mkdir(out,{recursive:true});
 const browser=await (useWebKit?webkit:chromium).launch(useWebKit?{}:{executablePath:'/usr/bin/chromium',args:['--no-sandbox','--enable-webgl','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 const context=await browser.newContext({...(computer?{}:devices['iPad (gen 7)']),viewport,deviceScaleFactor:1,ignoreHTTPSErrors:true,
   recordVideo:{dir:path.join(out,'recording'),size:{width:960,height:720}}});
 try{
 await context.addInitScript(()=>{
   sessionStorage.setItem('winter-birthday-word-solved','true');
   sessionStorage.setItem('winter-birthday-celebrated','true');
 });
 const page=await context.newPage();
 page.setDefaultTimeout(35000);
 const errors=[],missing=[];
 page.on('pageerror',error=>errors.push(error.message));
 page.on('response',r=>{if(r.status()>=400&&r.url().startsWith(base))missing.push([r.status(),r.url()]);});
 const started=Date.now();
 async function scene(key,root='#main'){
   await page.locator(`${root}[data-film-ready="${key}"]`).waitFor();
   if(key!=='cake')await page.waitForFunction(([root,key])=>{
     const scene=document.querySelector(`${root} .film-shot[data-shot="${key}"][data-exposure="in"]`);
     return scene&&Number(getComputedStyle(scene).opacity)>.99;
   },[root,key]);
 }
 async function capture(name,key,root='#main'){
   await scene(key,root);
   await page.waitForTimeout(1000);
   const info=await page.evaluate(root=>{
     const host=document.querySelector(root);
     const active=host.querySelector('.film-shot[data-exposure="in"]');
     return {key:host.dataset.filmReady,quality:host.dataset.filmQuality,
       layers:active?[...active.querySelectorAll('img')].map(x=>[x.getAttribute('src'),x.naturalWidth]):[],
       ambient:[...(active||document.getElementById('cake-page')).getAnimations({subtree:true})].map(a=>({name:a.animationName,time:a.currentTime,state:a.playState})),
       overflow:document.documentElement.scrollWidth>innerWidth};
   },root);
   assert.equal(info.overflow,false,name+' horizontal overflow');
   if(key!=='cake')assert.ok(info.layers[0]?.[1]>1000,name+' decoded scene');
   const mark={name,from:(Date.now()-started)/1000,...info};
   const before=await page.screenshot({path:path.join(out,`${orientation}-${name}.jpg`),quality:93,scale:'css'});
   await page.waitForTimeout(hold);
   const time=await page.evaluate(root=>{
     const host=document.querySelector(root);
     const shot=host.querySelector('.film-shot[data-exposure="in"]')||document.getElementById('cake-page');
     return shot.getAnimations({subtree:true}).map(a=>a.currentTime);
   },root);
   assert.ok(info.ambient.some((a,i)=>a.state==='running'&&Number(time[i])-Number(a.time)>=hold*.75),name+' environment advances without input');
   mark.to=(Date.now()-started)/1000;evidence.push(mark);
   await fs.writeFile(path.join(out,`${orientation}-evidence.json`),JSON.stringify({viewport,engine:useWebKit?'WebKit':'Chromium',hold,scenes:evidence},null,2));
   const after=await page.screenshot({path:path.join(out,`${orientation}-${name}-10s.jpg`),quality:93,scale:'css'});
   assert.equal(before.equals(after),false,name+' motion must reach the visible picture');
   console.log('SCENE',name,key,info.quality);
 }
 async function swipe(target,dx,dy=0){
   const rect=await target.boundingBox();
   const x=Math.round(rect.x+rect.width/2),y=Math.round(rect.y+rect.height/2);
   if(computer){
     await page.mouse.move(x,y);await page.mouse.down();
     await page.mouse.move(x+dx,y+dy,{steps:8});await page.mouse.up();return;
   }
   let send;
   if(useWebKit){
     const proxy=page._connection.toImpl(page).delegate._pageProxySession;
     send=(type,x,y)=>proxy.send('Input.dispatchTouchEvent',{type,touchPoints:[{x,y,id:6}],modifiers:0});
   }else{
     const client=await context.newCDPSession(page);
     send=(type,x,y)=>client.send('Input.dispatchTouchEvent',{type,touchPoints:type==='touchEnd'?[]:[{x,y,id:6}]});
   }
   await send('touchStart',x,y);
   for(let n=1;n<=8;n++){await send('touchMove',Math.round(x+dx*n/8),Math.round(y+dy*n/8));await page.waitForTimeout(30);}
   await send('touchEnd',x+dx,y+dy);
 }
 async function hash(route){await page.evaluate(route=>{location.hash=route;},route);await page.waitForFunction(route=>document.getElementById('main').dataset.route===route,route);}
 await page.goto(base+'#about',{waitUntil:'domcontentloaded'});
 await capture('about','about');
 assert.equal(await page.locator('.winter-about-card').count(),7);
 await page.locator('.winter-about-next')[activate]();
 await page.waitForFunction(()=>document.querySelector('.winter-about-stage-status').textContent.includes('05 / 07'));
 await page.locator('.winter-about-to-notes')[activate]();
 await capture('notes','notes');
 assert.equal(await page.locator('[data-note-id]').count(),22);
 await page.locator('[data-note-id="1"]')[activate]();
 await page.locator('#note-input').fill('留在这本影像馆的一句话。');
 await page.locator('#note-form button[type="submit"]')[activate]();
 await page.locator('#open-journey')[activate]();
 await capture('journey','journey-dazhou');
 await swipe(page.locator('#journey-frame'),-130);
 await page.waitForFunction(()=>Number(document.querySelector('#journey-page').dataset.stop)>0);
 await page.locator('[data-journey-stop="0"]')[activate]();
 await scene('journey-dazhou');
 for(const [i,key] of ['school','chongqing','southampton','together'].entries()){
   await page.locator(`[data-journey-stop="${i+1}"]`)[activate]();
   await scene('journey-'+key);
   const visible=await page.locator('.journey-photo').evaluateAll(cards=>cards.filter(el=>getComputedStyle(el).visibility!=='hidden'&&Number(getComputedStyle(el).opacity)>.05).length);
   assert.ok(visible>=2,'Photographs retain their neighbouring planes');
 }
 await page.locator('.journey-story-write').last()[activate]();
 await page.locator('#journey-note-input').fill('我们一起记下这一站。');
 await page.locator('#journey-note-form button[type="submit"]')[activate]();
 await page.locator('#tab-destination')[activate]();
 await page.locator('#birthday-okay-one')[activate]();
 await capture('envelope','envelope');
 const before=await page.locator('#gift-envelope').boundingBox();
 await page.locator('#open-envelope')[activate]();
 await page.waitForFunction(()=>document.querySelector('#main').dataset.destination==='untying');
 const untying=await page.locator('#gift-envelope').boundingBox();
 assert.ok(Math.hypot(before.x+before.width/2-untying.x-untying.width/2,before.y+before.height/2-untying.y-untying.height/2)<1,'Envelope retains its centre');
 await page.waitForFunction(()=>document.querySelector('#main').dataset.destination==='unlock');
 await scene('unlock');
 await page.locator('#birthday-word').fill('bIrThDaY');
 await page.locator('#birthday-unlock-form button[type="submit"]')[activate]();
 await page.locator('#winter-cake-guide[open]').waitFor();
 await page.locator('#cake-guide-later')[activate]();
 await capture('birthday','cake');
 assert.equal(await page.locator('.grand-candle-flame.candle-is-lit').count(),0,'Idle scene never lights a candle');
 await hash('letter');
 await capture('letter','letter');
 await page.locator('[data-country="uk"]')[activate]();
 await page.locator('#memory-uk')[activate]();
 assert.ok((await page.locator('#memory-uk').textContent()).includes('两年前'));
 await page.locator('[data-country="china"]')[activate]();
 await page.locator('#memory-china')[activate]();
 assert.ok((await page.locator('#memory-china').textContent()).includes('天空'));
 await page.locator('#letter-next')[activate]();
 await capture('afterword','afterword');
 await page.locator('#afterword-continue')[activate]();
 await capture('finale','finale');
 const mat=await page.locator('#finale-newspaper').evaluate(el=>[getComputedStyle(el).backgroundColor,getComputedStyle(el).borderWidth,getComputedStyle(el).boxShadow]);
 assert.deepEqual(mat,['rgba(0, 0, 0, 0)','0px','none']);
 await swipe(page.locator('#finale-piece-left'),-20);
 assert.equal(await page.locator('#main').getAttribute('data-finale-joined'),'false');
 await page.waitForTimeout(450);
 await swipe(page.locator('#finale-piece-left'),70);
 await page.waitForTimeout(400);
 await page.locator('#finale-piece-right')[activate]();
 await page.waitForFunction(()=>document.getElementById('main').dataset.finaleJoined==='true');
 await page.waitForTimeout(1800);
 await page.screenshot({path:path.join(out,`${orientation}-joined.jpg`),quality:93,scale:'css'});
 await page.locator('#finale-phone-start')[activate]();
 await page.locator('#winter-shutter:enabled').waitFor();
 await page.locator('#winter-shutter')[activate]();
 await page.locator('#winter-lock-notification').waitFor();
 assert.ok((await page.locator('#winter-lock-notification').textContent()).includes('生日快乐'));
 await page.screenshot({path:path.join(out,`${orientation}-phone.jpg`),quality:93,scale:'css'});
 await page.locator('#winter-phone-power:enabled')[activate]();
 await page.locator('#winter-cosmos-dialog[open]').waitFor();
 await capture('cosmos','universe','#cosmos-root');
 await page.locator('#cosmos-to-stars')[activate]();
 await page.locator('#cosmos-blessings.is-active').waitFor();
 await page.waitForFunction(()=>window.WINTER_STAR_LIBRARY?.diagnostics().state==='ready');
 await page.locator('.library-star-target:not([hidden])').first()[activate]();
 await page.locator('#library-reader:not([hidden])').waitFor();
 await page.locator('#library-reader-close')[activate]();
 await page.locator('#cosmos-to-apod')[activate]();
 await page.locator('#cosmos-apod.is-active').waitFor();
 await page.locator('#cosmos-to-gallery')[activate]();
 await capture('memories','gallery','#cosmos-root');
 assert.equal(await page.locator('.photo-memory').count(),19);
 await page.locator('.memory-expand')[activate]();
 await page.waitForTimeout(900);
 await page.locator('.photo-memory').nth(8)[activate]();
 await page.locator('#cosmos-photo-lightbox:not([hidden])').waitFor();
 await page.locator('#cosmos-lightbox-close')[activate]();
 await page.locator('#cosmos-gallery-to-creator')[activate]();
 await capture('studio','creator','#cosmos-root');
 const drawing=await page.locator('#winter-creator-canvas').boundingBox();
 await page.mouse.move(drawing.x+drawing.width*.43,drawing.y+drawing.height*.55);
 await page.mouse.down();await page.mouse.move(drawing.x+drawing.width*.57,drawing.y+drawing.height*.62,{steps:6});await page.mouse.up();
 assert.ok(await page.locator('#winter-creator-canvas').evaluate(c=>c.getContext('2d').getImageData(0,0,c.width,c.height).data.some((v,i)=>i%4===3&&v)));
 await page.locator('#cosmos-to-closing')[activate]();
 await capture('closing','closing','#cosmos-root');
 await page.locator('#cosmos-closing-home')[activate]();
 await page.waitForFunction(()=>document.getElementById('main').dataset.page==='home');
 const flowers=page.frameLocator('#night-bloom-frame');
 await flowers.locator('#ui.on').waitFor();
 const homeStart=(Date.now()-started)/1000;
 await page.waitForTimeout(hold);
 evidence.push({name:'home',from:homeStart,to:(Date.now()-started)/1000,key:'home',quality:'original V17'});
 // Capture the last drawn frame after the recorded idle interval. Software
 // WebGL otherwise competes with the video encoder on this test computer.
 await flowers.locator('#valley').evaluate(()=>window.winterBloom.setActive(false));
 await page.screenshot({path:path.join(out,`${orientation}-home.jpg`),quality:93,scale:'css'});
 await page.locator('#tab-about')[activate]({force:true});
 await scene('about');
 // New navigation cancels old transition work without blocking the next chapter.
 await page.evaluate(()=>{
   document.getElementById('tab-destination').click();
   setTimeout(()=>document.getElementById('tab-home').click(),40);
   setTimeout(()=>document.getElementById('tab-about').click(),80);
 });
 await page.waitForFunction(()=>document.getElementById('main').dataset.page==='about'&&document.getElementById('main').dataset.transition==='idle');
 await scene('about');
 await page.waitForTimeout(1100);
 assert.equal(await page.locator('.film-ground .film-shot').count(),1,'Retired scenes are released');
 await context.route('**/assets/winter-v2/about/far.webp',route=>route.abort());
 await page.reload({waitUntil:'domcontentloaded'});
 await scene('about');
 assert.equal(await page.locator('#main').getAttribute('data-film-quality'),'fallback');
 assert.ok(await page.locator('.winter-about-next').isVisible());
 await page.emulateMedia({reducedMotion:'reduce'});
 await page.waitForFunction(()=>document.getElementById('main').dataset.motion==='off');
 await scene('about');
 assert.ok(await page.locator('.film-ground').evaluate(el=>el.getAnimations({subtree:true}).filter(a=>a.playState==='running').length===0));
 assert.deepEqual(errors,[]);
 assert.deepEqual(missing,[]);
 await fs.writeFile(path.join(out,`${orientation}-evidence.json`),JSON.stringify({viewport,engine:useWebKit?'WebKit':'Chromium',hold,scenes:evidence,errors},null,2));
 console.log('PASS',orientation,'scene motion, story controls, interruption, image fallback and reduced motion');
 const video=page.video();await context.close();
 await video.saveAs(path.join(out,`${orientation}-walkthrough.webm`));
 }finally{await context.close();await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
