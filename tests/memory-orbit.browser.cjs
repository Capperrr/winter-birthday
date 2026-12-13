/* The public review query enters the same album as the sky and never writes birthday progress. */
const {webkit,chromium}=require('playwright');
const assert=require('node:assert/strict');
const path=require('node:path');
const fs=require('node:fs');
const out=process.env.WINTER_REVIEW_DIR||'/tmp/winter-memory-review';
const base=process.env.WINTER_PREVIEW_URL||'http://127.0.0.1:4310/';
const web=process.env.WINTER_ENGINE==='webkit';
const cases={phone:[390,844],landscape:[1376,1032],portrait:[1032,1376],compact:[960,720]};
const record=process.env.WINTER_RECORD_VIDEO==='1';
const still=process.env.WINTER_STILL==='1';
fs.mkdirSync(out,{recursive:true});

(async()=>{
 const browser=await (web?webkit.launch():chromium.launch({executablePath:'/usr/bin/chromium',
   args:['--no-sandbox','--use-angle=swiftshader','--enable-unsafe-swiftshader']}));
 try{
  for(const name of (process.env.WINTER_CASES||'phone,landscape').split(',')){
   const [width,height]=cases[name];
   const prefix=(web?'webkit':'chromium')+'-'+name;
   const context=await browser.newContext({
     viewport:{width,height},deviceScaleFactor:1,isMobile:true,hasTouch:true,
     reducedMotion:still?'reduce':'no-preference',ignoreHTTPSErrors:true,
     ...(record?{recordVideo:{dir:path.join(out,'record'),size:{width,height}}}:{})
   });
   const page=await context.newPage(), errors=[];
   page.on('pageerror',e=>errors.push(e.message));
   page.setDefaultTimeout(55000);
   const wall=page.locator('#cosmos-photo-wall'),lightbox=page.locator('#cosmos-photo-lightbox');
   const shot=label=>page.screenshot({path:path.join(out,prefix+'-'+label+'.jpg'),quality:94});
   const tap=s=>page.locator(s).tap();
   const selected=async()=>Number(await wall.getAttribute('data-current'));
   const wait=ms=>page.waitForTimeout(ms);
   const client=web?page._connection.toImpl(page).delegate._pageProxySession:await context.newCDPSession(page);
   const send=(type,x,y)=>client.send('Input.dispatchTouchEvent',{
     type,modifiers:0,touchPoints:!web&&type==='touchEnd'?[]:[{x:Math.round(x),y:Math.round(y),id:6}]
   });
   try{
    await page.goto(new URL('?preview=memories#about',base).href,{waitUntil:'domcontentloaded'});
    await wall.waitFor();
    await page.waitForFunction(()=>document.querySelector('.memory-bloom').width>1 &&
      document.querySelector('#cosmos-root').dataset.filmReady==='gallery' &&
      document.querySelector('.photo-memory[data-current] img').naturalWidth>0);
    await wait(1500);
    assert.equal(await selected(),0);
    assert.equal(await page.locator('.photo-memory').count(),19);
    const centre=page.locator('.photo-memory[data-current]');
    const front=await centre.boundingBox();
    assert.ok(Math.abs(front.x+front.width*.5-width/2)<3,'The cover is centered');
    await shot('orbit');
    const x=width*.56,y=front.y+front.height*.46;
    const distance=Math.min(width*.36,Math.max(165,width*.37)*.86);
    await send('touchStart',x,y);
    for(let i=1;i<=12;i++){
      await send('touchMove',x-i/12*distance,y+2);
      await wait(32);
      if(i===6){
        const at=await page.locator('.photo-memory').first().boundingBox();
        assert.ok(at.x<front.x-25,'Photo moves with finger before release');
        await shot('passing');
      }
    }
    await send('touchEnd',x-distance,y+2);
    await page.waitForFunction(()=>document.querySelector('#cosmos-photo-wall').dataset.current==='1');
    await wait(1000);
    assert.ok(await lightbox.isHidden(),'Drag must not open the lightbox');
    await shot('second');
    await tap('#memory-next');
    await page.waitForFunction(()=>document.querySelector('#cosmos-photo-wall').dataset.current==='2');
    await wait(850);
    await centre.tap();
    await lightbox.waitFor();
    assert.match(await page.locator('#cosmos-lightbox-photo').getAttribute('src'),/memory-03\.webp$/);
    await wait(700);
    await tap('#cosmos-lightbox-close');
    assert.equal(await selected(),2);
    await tap('.memory-expand');
    await page.waitForFunction(()=>[...document.querySelectorAll('.photo-memory')].every(
      card=>!card.getAnimations().some(a=>a.playState==='running') && Number(getComputedStyle(card).opacity)>.99
    ));
    await wait(500);
    assert.equal(await page.locator('.photo-memory[aria-hidden=false]').count(),19);
    await shot('spread');
    await tap('.memory-expand');
    await tap('#memory-previous');
    await page.waitForFunction(()=>document.querySelector('#cosmos-photo-wall').dataset.current==='1');
    await wait(650);
    await tap('#cosmos-close');
    await page.locator('#cosmos-blessings.is-active').waitFor();
    assert.equal(await page.evaluate(()=>sessionStorage.getItem('winter-birthday-word-solved')),null);
    await wait(650);
    await tap('#cosmos-close');
    await page.locator('#winter-cosmos-dialog').waitFor({state:'hidden'});
    await page.waitForFunction(()=>!new URL(location.href).searchParams.has('preview'));
    assert.equal(await page.evaluate(()=>location.hash),'#about');
    assert.deepEqual(errors,[]);
    console.log('PASS',prefix, 'native swipe, tap, original, spread, return to stars',still?'reduced':'motion');
   } finally {
    await context.close();
   }
  }
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
