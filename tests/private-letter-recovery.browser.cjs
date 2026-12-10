const {chromium}=require('playwright');
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const base=process.env.WINTER_PREVIEW_URL||'http://127.0.0.1:4305/';
const out=process.env.WINTER_REVIEW_DIR||'/workspace/artifacts/winter-private-letter';fs.mkdirSync(out,{recursive:true});
const original=JSON.parse(fs.readFileSync(path.join(__dirname,'../dist/assets/letters/finite-time.json'),'utf8'));
(async()=>{
 const browser=await chromium.launch({executablePath:'/usr/bin/chromium',args:['--no-sandbox','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 const results=[];
 try{
  const context=await browser.newContext({viewport:{width:390,height:844},hasTouch:true,isMobile:true,deviceScaleFactor:2,ignoreHTTPSErrors:true,reducedMotion:'reduce'});
  const page=await context.newPage();page.setDefaultTimeout(30000);let requests=0;
  await page.route('**/assets/letters/finite-time.json',route=>{requests++;return requests<=2?route.fulfill({status:503,contentType:'application/json',body:'{}'}):route.continue();});
  await page.goto(new URL('#private-letter',base).href,{waitUntil:'domcontentloaded'});await page.waitForFunction(()=>window.WINTER_PRIVATE_LETTER?.diagnostics().active);await page.waitForTimeout(200);
  const tap=async(p,selector)=>{const rect=await p.locator(selector).boundingBox();assert.ok(rect);await p.touchscreen.tap(rect.x+rect.width/2,rect.y+rect.height/2);};
  await tap(page,'#private-letter-seal');await page.waitForFunction(()=>WINTER_PRIVATE_LETTER.diagnostics().phase==='error');assert.equal(await page.locator('#private-letter-seal').isEnabled(),true);assert.equal(await page.locator('#private-letter-sheet-content').evaluate(e=>e.hidden),true);assert.match(await page.locator('#private-letter-status').textContent(),/请再轻点火漆/);
  await tap(page,'#private-letter-seal');await page.waitForFunction(()=>WINTER_PRIVATE_LETTER.diagnostics().phase==='reading');assert.deepEqual(await page.locator('#private-letter-body p').allTextContents(),original.paragraphs);results.push({case:'failed preload and first opening recover on retry',passed:true,requests,paragraphs:173});
  const cdp=await context.newCDPSession(page),x=195;
  await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y:750,id:1}]});
  for(let y=730;y>=335;y-=25){await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x,y,id:1}]});await page.waitForTimeout(25);}
  await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});await page.waitForTimeout(750);
  const scrollTop=await page.locator('#panel-private-letter').evaluate(e=>e.scrollTop);assert.ok(scrollTop>80,'native vertical touch scroll is not intercepted');results.push({case:'native Chromium touch scroll',passed:true,scrollTop});
  await context.close();

  const historyContext=await browser.newContext({viewport:{width:390,height:844},hasTouch:true,isMobile:true,deviceScaleFactor:2,ignoreHTTPSErrors:true,reducedMotion:'reduce'});
  const p=await historyContext.newPage();p.setDefaultTimeout(30000);const errors=[];p.on('pageerror',e=>errors.push(e.message));
  await p.goto(new URL('#about',base).href,{waitUntil:'domcontentloaded'});await p.locator('.winter-about-card').first().waitFor();await tap(p,'#tab-our-world');await p.waitForFunction(()=>WINTER_OUR_WORLD.diagnostics().phase==='open');
  await tap(p,'[data-world-route="private-letter"]');await p.waitForFunction(()=>WINTER_OUR_WORLD.diagnostics().phase==='closed'&&WINTER_PRIVATE_LETTER.diagnostics().active);
  assert.equal(await p.locator('#winter-our-world-dialog').evaluate(e=>e.open),false);assert.equal(await p.locator('#birthday-dialog').evaluate(e=>e.open),false);assert.equal(await p.evaluate(()=>location.hash),'#private-letter');assert.equal(await p.locator('#private-letter-sheet-content').evaluate(e=>e.hidden),true);
  await p.goBack();await p.waitForFunction(()=>document.querySelector('#main').dataset.page==='about');await p.goForward();await p.waitForFunction(()=>WINTER_PRIVATE_LETTER.diagnostics().active);assert.equal(await p.evaluate(()=>WINTER_PRIVATE_LETTER.diagnostics().phase),'sealed');results.push({case:'Our World first entry into Letter and browser back/forward',passed:true});
  await p.emulateMedia({reducedMotion:'no-preference'});await tap(p,'#private-letter-seal');await p.waitForFunction(()=>WINTER_PRIVATE_LETTER.diagnostics().phase==='opening');await p.setViewportSize({width:1032,height:1376});await p.waitForFunction(()=>WINTER_PRIVATE_LETTER.diagnostics().phase==='reading');await p.waitForTimeout(1600);
  assert.deepEqual(await p.locator('#private-letter-body p').allTextContents(),original.paragraphs);const sheet=await p.locator('#private-letter-sheet').boundingBox();assert.ok(sheet.x>=0&&sheet.x+sheet.width<=1033);assert.equal(await p.evaluate(()=>WINTER_PRIVATE_LETTER.diagnostics().sheet),'private-letter-paper-slot');results.push({case:'orientation change during unfolding resolves to a complete readable sheet',passed:true});
  await tap(p,'[data-fold-private-letter]');await tap(p,'#private-letter-seal');await p.waitForFunction(()=>WINTER_PRIVATE_LETTER.diagnostics().phase==='opening');await p.keyboard.press('Escape');await p.waitForFunction(()=>WINTER_PRIVATE_LETTER.diagnostics().phase==='sealed');assert.equal(await p.locator('#private-letter-sheet-content').evaluate(e=>e.hidden),true);results.push({case:'Escape cancels an opening without leaking the letter',passed:true});
  await tap(p,'#private-letter-seal');await tap(p,'#tab-about');await p.waitForFunction(()=>document.querySelector('#main').dataset.page==='about');await p.waitForTimeout(1800);assert.equal(await p.evaluate(()=>WINTER_PRIVATE_LETTER.diagnostics().animating),0);assert.equal(await p.locator('#panel-private-letter').evaluate(e=>e.hidden),true);assert.deepEqual(errors,[]);
  results.push({case:'rapid navigation cancels pending seal/paper animations',passed:true});await historyContext.close();
  fs.writeFileSync(path.join(out,'recovery-report.json'),JSON.stringify({engine:'Chromium',physicalDevice:false,results,errors:[]},null,2));console.log('PASS',JSON.stringify(results));
 }finally{await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
