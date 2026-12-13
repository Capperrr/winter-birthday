// Real Chromium with all third-party browser requests disabled.
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const base=process.env.WINTER_PREVIEW_URL||'http://127.0.0.1:4310/';
const out=process.env.WINTER_REVIEW_DIR||'/workspace/artifacts/winter-cloudflare/offline-dependencies';
fs.mkdirSync(out,{recursive:true});
(async()=>{
 const browser=await chromium.launch({executablePath:'/usr/bin/chromium',args:['--no-sandbox','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 try{
  const context=await browser.newContext({viewport:{width:1376,height:1032},deviceScaleFactor:2,reducedMotion:'reduce'});
  const page=await context.newPage();page.setDefaultTimeout(45000);
  const foreign=[],errors=[],fonts=[];const origin=new URL(base).origin;
  await page.route('**/*',route=>{
   const url=route.request().url();
   if(/^https?:/.test(url)&&new URL(url).origin!==origin){foreign.push(url);return route.abort();}
   return route.continue();
  });
  page.on('pageerror',e=>errors.push(e.message));
  page.on('response',r=>{if(r.url().endsWith('.woff2'))fonts.push({url:r.url(),status:r.status()});});
  await page.goto(new URL('#home',base).href,{waitUntil:'domcontentloaded'});
  const home=page.frameLocator('#night-bloom-frame');await home.locator('#ui.on').waitFor();
  await home.locator('#sound').evaluate(()=>window.winterBloom.setActive(false));
  await page.evaluate(()=>document.fonts.ready);
  await page.screenshot({path:path.join(out,'home.png')});
  await page.locator('#tab-about').click();
  await page.waitForFunction(()=>document.querySelector('#main').dataset.route==='about');
  assert.equal(await page.locator('.winter-about-card').count(),7);
  assert.equal(await page.locator('[data-note-id]').count(),22);
  const loaded=await page.evaluate(async()=>{
   await document.fonts.load('500 18px "Noto Serif SC"','见字如面你走过的路');
   await document.fonts.load('400 24px "Cormorant Garamond"','Dear me WINTER');
   return {chinese:document.fonts.check('500 18px "Noto Serif SC"','见字如面'),
           latin:document.fonts.check('400 24px "Cormorant Garamond"','WINTER')};
  });
  assert.deepEqual(loaded,{chinese:true,latin:true});
  await page.screenshot({path:path.join(out,'about-local-fonts.png')});
  await page.locator('#tab-our-world').click();
  await page.waitForFunction(()=>WINTER_OUR_WORLD.diagnostics().phase==='open');
  const atlas=await page.evaluate(async()=>{
   const r=await fetch('our-world/places.json');const data=await r.json();
   return {status:r.status,places:Array.isArray(data)?data.length:data.places?.length};
  });
  assert.equal(atlas.status,200);assert.equal(atlas.places,100);
  await page.evaluate(()=>WINTER_OUR_WORLD.close());
  await page.waitForFunction(()=>WINTER_OUR_WORLD.diagnostics().phase==='closed');
  assert.equal(foreign.length,0,'No Google, jsDelivr or other external requests during primary navigation');
  assert.ok(fonts.length>0&&fonts.every(f=>f.status===200));assert.deepEqual(errors,[]);
  fs.writeFileSync(path.join(out,'report.json'),JSON.stringify({physicalDevice:false,engine:'Chromium',viewport:[1376,1032],dpr:2,loaded,fonts,atlas,foreignRequests:foreign,errors},null,2));
  console.log('PASS: Home, local original fonts, seven portraits, 22 notes and 100-place atlas with all third-party requests blocked');
  await context.close();
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
