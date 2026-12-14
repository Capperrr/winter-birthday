// Real recording and native browser playback. No fake audio and no autoplay-policy override.
const {chromium,webkit,devices}=require('playwright');
const assert=require('node:assert/strict');
const fs=require('node:fs');const path=require('node:path');
const wpe=process.env.WINTER_ENGINE==='webkit';
const base=process.env.WINTER_PREVIEW_URL||'http://127.0.0.1:4305/';
const out=process.env.WINTER_REVIEW_DIR||'/workspace/artifacts/winter-direct-voice';fs.mkdirSync(out,{recursive:true});
(async()=>{const browser=await(wpe?webkit.launch({headless:true}):chromium.launch({executablePath:'/usr/bin/chromium',args:['--no-sandbox','--use-angle=swiftshader','--enable-unsafe-swiftshader']}));
try{const context=await browser.newContext({...(wpe?devices['iPad (gen 7)']:{}),viewport:{width:1376,height:1032},deviceScaleFactor:1,ignoreHTTPSErrors:true,reducedMotion:'reduce'});
await context.addInitScript(()=>{
 window.audioProbe=[];window.gainProbe=[];window.voiceActivations=[];
 const AudioClass=window.Audio;window.Audio=new Proxy(AudioClass,{construct(target,args){const audio=Reflect.construct(target,args);window.audioProbe.push(audio);return audio;}});
 const originalPlay=HTMLMediaElement.prototype.play;HTMLMediaElement.prototype.play=function(...args){if(this.src.includes('/api/gwen-voice'))window.voiceActivations.push(navigator.userActivation?.isActive??null);return originalPlay.apply(this,args);};
 const Context=window.AudioContext||window.webkitAudioContext;
 if(Context){const wrap=new Proxy(Context,{construct(target,args){const ctx=Reflect.construct(target,args),create=ctx.createGain.bind(ctx);ctx.createGain=()=>{const gain=create();window.gainProbe.push(gain);return gain;};return ctx;}});if(window.AudioContext)window.AudioContext=wrap;else window.webkitAudioContext=wrap;}
});
const page=await context.newPage();page.setDefaultTimeout(60000);const errors=[],requests=[];
page.on('pageerror',e=>errors.push(e.message));page.on('request',r=>{if(r.url().includes('/api/gwen-voice'))requests.push({url:r.url(),method:r.method(),authorization:!!r.headers().authorization,privateCookie:(r.headers().cookie||'').includes('__Secure-winter-voice')});});
await page.goto(new URL('#home',base).href,{waitUntil:'domcontentloaded'});const home=page.frameLocator('#night-bloom-frame');await home.locator('#ui.on').waitFor();
// Pause only the unchanged flower renderer in this software-GPU test, leaving its real UI active.
await home.locator('#sound').evaluate(()=>window.winterBloom.setActive(false));
assert.ok(!(await context.cookies()).some(c=>c.name==='__Secure-winter-voice'));
async function tap(locator){if(wpe){const b=await locator.boundingBox();await page.touchscreen.tap(b.x+b.width/2,b.y+b.height/2);}else await locator.click();}
const voiceState=()=>page.evaluate(()=>{const a=audioProbe.find(a=>a.src.includes('/api/gwen-voice'));return{paused:a.paused,ended:a.ended,time:a.currentTime,duration:a.duration,muted:a.muted,error:a.error?.code||null,src:a.currentSrc||a.src,activations:voiceActivations,decodedBytes:a.webkitAudioDecodedByteCount};});
const voiceControl=page.locator('#winter-voice-tap');await voiceControl.waitFor();
await tap(voiceControl);
await page.waitForFunction(()=>{const a=audioProbe.find(a=>a.src.includes('/api/gwen-voice'));return !a.paused&&a.currentTime>.5;});
const first=await voiceState();assert.ok(Math.abs(first.duration-163.136)<.25);assert.equal(first.muted,false);assert.equal(first.error,null);assert.equal(first.activations.length,1,'The first tap starts playback');
assert.equal(await home.locator('#sound').getAttribute('aria-pressed'),'true');
await page.screenshot({path:path.join(out,(wpe?'webkit':'chromium')+'-first-tap.png'),animations:'disabled'});
// Preserve the current position on pause; then start the actual existing pretty preview.
await tap(voiceControl);assert.equal((await voiceState()).paused,true);
await tap(page.locator('#winter-music-list'));await tap(page.locator('[data-winter-song="pretty"]'));
await page.waitForFunction(()=>audioProbe.some(a=>/itunes\.apple\.com|\/api\/pretty-preview/.test(a.src)&&!a.paused&&a.currentTime>.3));
await tap(page.locator('#winter-music-close'));await tap(voiceControl);
await page.waitForFunction(()=>{const a=audioProbe.find(a=>a.src.includes('/api/gwen-voice'));return !a.paused&&gainProbe.some(g=>g.gain.value<.02);});
const muted=await page.evaluate(()=>gainProbe.map(g=>g.gain.value));
const before=(await voiceState()).time;await tap(page.locator('#tab-about'));await page.locator('#main[data-route="about"]').waitFor({state:'attached'});await page.waitForTimeout(1000);assert.ok((await voiceState()).time>before+.5);
const beforeLetter=(await voiceState()).time;await tap(page.locator('#tab-private-letter'));await page.waitForFunction(()=>window.WINTER_PRIVATE_LETTER?.diagnostics().active);await page.waitForTimeout(700);assert.equal(await page.locator('#private-letter-sheet-content').evaluate(e=>e.hidden),true);assert.ok((await voiceState()).time>beforeLetter+.3);
await tap(page.locator('#tab-our-world'));await page.waitForFunction(()=>WINTER_OUR_WORLD.diagnostics().phase==='open');assert.equal((await voiceState()).paused,false);
await page.evaluate(()=>WINTER_OUR_WORLD.close());await page.locator('#winter-our-world-dialog:not([open])').waitFor({state:'attached'});
// Native seeking tests the M4A tail/range path, and the real ended event restores music.
await page.evaluate(()=>{const a=audioProbe.find(a=>a.src.includes('/api/gwen-voice'));a.currentTime=a.duration-.75;});
await page.waitForFunction(()=>audioProbe.find(a=>a.src.includes('/api/gwen-voice')).ended);
await page.waitForFunction(()=>gainProbe.some(g=>Math.abs(g.gain.value-.36)<.02));
const restored=await page.evaluate(()=>gainProbe.map(g=>g.gain.value));
assert.ok(await page.evaluate(()=>audioProbe.some(a=>/itunes\.apple\.com|\/api\/pretty-preview/.test(a.src)&&!a.paused)));
assert.ok(requests.every(r=>r.method!=='POST'&&!r.authorization&&!r.privateCookie));assert.deepEqual(errors,[]);
const report={engine:wpe?'WebKit':'Chromium',url:base,firstTap:first,musicDuringVoice:muted,musicAfterVoice:restored,continuedAcross:['About Me','Letter','Our World'],noPrivateLink:true,requests,errors,physicalDevice:false};fs.writeFileSync(path.join(out,(wpe?'webkit':'chromium')+'-report.json'),JSON.stringify(report,null,2));console.log('PASS',JSON.stringify(report));await context.close();
}finally{await browser.close()}})().catch(e=>{console.error(e);process.exitCode=1;});
