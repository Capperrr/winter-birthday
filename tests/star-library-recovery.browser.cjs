const {chromium}=require('playwright');const assert=require('node:assert/strict');const fs=require('node:fs'),path=require('node:path');
const base=process.env.WINTER_PREVIEW_URL||'http://127.0.0.1:4305/';const out=process.env.WINTER_REVIEW_DIR||'/workspace/artifacts/winter-starlight';
const data=JSON.parse(fs.readFileSync(path.join(__dirname,'../dist/assets/star-library.json'),'utf8'));
(async()=>{const browser=await chromium.launch({executablePath:'/usr/bin/chromium',args:['--no-sandbox']});const results=[];
try{for(const name of ['reduced','motion-paused','no-canvas','storage-denied','retry','expanded-130']){
 const context=await browser.newContext({viewport:{width:390,height:844},deviceScaleFactor:2,hasTouch:true,isMobile:true,reducedMotion:name==='reduced'?'reduce':'no-preference'});const p=await context.newPage();p.setDefaultTimeout(20000);const errors=[];p.on('pageerror',e=>errors.push(e.message));
 if(name==='motion-paused')await context.addInitScript(()=>localStorage.setItem('winter-ambient-motion-paused','true'));
 if(name==='no-canvas')await context.addInitScript(()=>{const get=HTMLCanvasElement.prototype.getContext;HTMLCanvasElement.prototype.getContext=function(...args){return this.id==='library-sky'?null:get.apply(this,args)}});
 if(name==='storage-denied')await context.addInitScript(()=>{for(const method of ['getItem','setItem']){const fn=Storage.prototype[method];Storage.prototype[method]=function(key,...args){if(key==='winter-star-library-read-v1')throw new DOMException('Blocked','SecurityError');return fn.call(this,key,...args)}}});
 let attempts=0;
 if(name==='retry')await p.route('**/assets/star-library.json',route=>{attempts++;return route.fulfill({status:attempts===1?503:200,contentType:'application/json',body:attempts===1?'{}':JSON.stringify(data)})});
 if(name==='expanded-130'){
  const expanded=JSON.parse(JSON.stringify(data));while(expanded.entries.length<130){let i=expanded.entries.length;expanded.entries.push({...data.entries[4],id:'future-entry-'+i,body:i===129?'未来新增的长文字。'.repeat(200):'仅用于测试未来扩充的内容。',position:{x:12+i*.57,y:.18+(i%4)*.18,depth:.6}})}
  await context.addInitScript(()=>localStorage.setItem('winter-star-library-read-v1',JSON.stringify(['original-wish-1','future-unknown-id'])));
  await p.route('**/assets/star-library.json',route=>route.fulfill({status:200,contentType:'application/json',body:JSON.stringify(expanded)}));
 }
 await p.goto(new URL('?preview=starlight#about',base).href,{waitUntil:'domcontentloaded'});
 if(name==='retry'){await p.waitForFunction(()=>document.querySelector('#star-library').dataset.state==='error');assert.ok(await p.locator('#library-retry').isVisible());await p.locator('#library-retry').tap();}
 await p.waitForFunction(()=>window.WINTER_STAR_LIBRARY?.diagnostics().visible.length>0);const diag=()=>p.evaluate(()=>WINTER_STAR_LIBRARY.diagnostics());
 if(name==='reduced'||name==='motion-paused'||name==='no-canvas'){await p.waitForTimeout(800);const before=(await diag()).frames;await p.waitForTimeout(400);assert.equal((await diag()).frames,before,'non-essential continuous rendering is stopped');}
 if(name==='no-canvas'){assert.equal((await diag()).render,'dom');assert.ok(await p.locator('.library-star-target:not([hidden]) .library-star-fallback').first().isVisible())}
 await p.locator('.library-star-target:not([hidden])').first().tap();await p.waitForFunction(()=>!!WINTER_STAR_LIBRARY.diagnostics().selected);assert.ok((await p.locator('#library-reading-body').textContent()).length>0);await p.keyboard.press('Escape');await p.waitForFunction(()=>WINTER_STAR_LIBRARY.diagnostics().selected===null);await p.waitForTimeout(1150);
 if(name==='expanded-130'){
  const d=await diag();assert.equal(d.entries,130);assert.ok(d.visible.length<20);assert.ok(d.read.includes('original-wish-1')&&d.read.includes('future-unknown-id'));
  // Keyboard exploration uses the same pan mechanism as touch, with no index-based reset.
  await p.locator('#library-field').focus();const pan=d.pan;await p.keyboard.press('ArrowRight');assert.ok((await diag()).pan>pan);
  await p.locator('.library-star-target:not([hidden])').first().tap();await p.waitForFunction(()=>!!WINTER_STAR_LIBRARY.diagnostics().selected);await p.waitForTimeout(700);await p.mouse.click(6,420);await p.waitForFunction(()=>WINTER_STAR_LIBRARY.diagnostics().selected===null);
 }
 if(name==='retry')assert.equal(attempts,2);
 assert.deepEqual(errors,[]);const result={case:name,diagnostics:await diag(),errors};results.push(result);console.log('PASS',name);await context.close();
}fs.writeFileSync(path.join(out,'recovery-report.json'),JSON.stringify({engine:'Chromium',physicalDevice:false,results},null,2));}finally{await browser.close()}})().catch(e=>{console.error(e);process.exitCode=1});
