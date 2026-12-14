// Serve dist/ locally, then run with Playwright. Replace only the network
// streams with range-enabled audio so that the browser plays and ends natively.
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const path=require('node:path');
const bytes=require('node:fs').readFileSync(path.join(__dirname,'../dist/assets/for-winter.mp3'));
const base=process.env.WINTER_PREVIEW_URL||'http://127.0.0.1:8519/';
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium',
  args:['--no-sandbox','--disable-dev-shm-usage','--disable-webgl','--autoplay-policy=user-gesture-required']});
 try{
  for(const [width,height] of [[390,844],[1180,820]]){
   const page=await browser.newPage({viewport:{width,height},hasTouch:true,isMobile:true,reducedMotion:'reduce'});
   const errors=[],requests=[];
   page.on('pageerror',err=>errors.push(err.message));
   page.on('request',req=>{if(/apple\.com|itunes\.|pretty-preview/.test(req.url()))requests.push(req.url());});
   page.setDefaultTimeout(9000);
   await page.route('**/api/letter-*',route=>{
     const range=route.request().headers().range;
     const start=parseInt(range?.slice(6))||0;
     return route.fulfill({status:range?206:200,body:bytes.subarray(start),contentType:'audio/mpeg',
      headers:{'Accept-Ranges':'bytes',...range&&{'Content-Range':'bytes '+start+'-'+(bytes.length-1)+'/'+bytes.length}}});
   });
   await page.addInitScript(()=>{
     window.music=()=>document.querySelector('#winter-letter-song');
     window.started=[];
     document.addEventListener('play',e=>{if(e.target===music())started.push(e.target.getAttribute('src'))},true);
   });
   const hears=id=>page.waitForFunction(id=>music().src.endsWith(id)&&!music().paused&&music().currentTime>.1,id);
   await page.goto(base,{waitUntil:'domcontentloaded'});
   await page.touchscreen.tap(120,385);
   await page.tap('#tab-about');
   await page.waitForTimeout(350);
   assert.deepEqual(await page.evaluate(()=>started),[]);
   await page.tap('#tab-private-letter');
   await hears('letter-first');
   await page.tap('#private-letter-seal');
   assert.equal(await page.locator('#winter-music-panel').isVisible(),false);
   await page.evaluate(()=>music().currentTime=music().duration-.4);
   await hears('letter-second');
   assert.deepEqual(await page.evaluate(()=>started),['api/letter-first','api/letter-second']);
   await page.tap('#winter-music-toggle');
   await page.waitForFunction(()=>music().paused);
   await page.tap('#winter-music-toggle');
   await hears('letter-second');
   await page.tap('#tab-about');
   await page.waitForFunction(()=>music().paused);
   await page.tap('#winter-music-list');
   await page.tap('#winter-more-songs > summary');
   await page.tap('[data-winter-song=score]');
   await hears('for-winter.mp3');
   await page.tap('#winter-music-close');
   await page.tap('#winter-music-toggle');
   await page.tap('#tab-our-world');
   await page.waitForFunction(()=>window.WINTER_OUR_WORLD?.diagnostics().phase==='open');
   await page.tap('[data-world-route=private-letter]');
   await hears('letter-first');
   await page.waitForFunction(()=>document.getElementById('main').dataset.route==='private-letter');
   assert.equal(await page.evaluate(()=>music().paused),false);
   assert.deepEqual(requests,[]);
   assert.deepEqual(errors,[]);
   console.log('PASS',width,'quiet start, Letter, queue, pause, exit, piano, atlas');
   await page.close();
  }
 }finally{await browser.close()}
})().catch(error=>{console.error(error);process.exitCode=1});
