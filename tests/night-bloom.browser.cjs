// Run against a Vercel preview or a local server. WINTER_ENGINE=webkit uses WPE touch events.
const { chromium, webkit, devices } = require('playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const wpe = process.env.WINTER_ENGINE === 'webkit';
const base = process.env.WINTER_PREVIEW_URL || 'http://127.0.0.1:4286/';
const out = process.env.WINTER_BLOOM_RESULTS || '/tmp/winter-bloom-browser';

async function run(browser, name, viewport, device) {
  const context = await browser.newContext({ ...devices[device], viewport, hasTouch: Boolean(device), ignoreHTTPSErrors: true });
  try {
    await context.addInitScript(() => {
      if (!location.pathname.endsWith('/night-bloom.html')) return;
      const probe = window.bloomProbe = { renders: 0, uniforms: {}, lights: [], bubbles: [], butterflyDraws: 0 };
      const gl = WebGLRenderingContext.prototype;
      const locationNames = new WeakMap();
      const getUniformLocation = gl.getUniformLocation;
      gl.getUniformLocation = function (program, name) {
        const uniform = getUniformLocation.call(this, program, name);
        if (uniform) locationNames.set(uniform, name);
        return uniform;
      };
      const set = gl.uniform1f;
      gl.uniform1f = function (uniform, value) {
        probe.uniforms[locationNames.get(uniform)] = value;
        return set.call(this, uniform, value);
      };
      const lights = gl.uniform4fv;
      gl.uniform4fv = function (uniform, data) {
        if (locationNames.get(uniform) === 'uTouchLights[0]') probe.lights = Array.from(data);
        return lights.call(this, uniform, data);
      };
      const clear = gl.clear;
      gl.clear = function (mask) { probe.renders++; return clear.call(this, mask); };
      const draw = gl.drawArrays;
      gl.drawArrays = function (mode, ...args) {
        if (mode === this.TRIANGLES) probe.butterflyDraws++;
        return draw.call(this, mode, ...args);
      };
      const ctx = CanvasRenderingContext2D.prototype;
      const clearBubbles = ctx.clearRect;
      ctx.clearRect = function (...args) {
        if (this.canvas.id === 'bubble-field') probe.bubbles = [];
        return clearBubbles.apply(this, args);
      };
      const drawBubble = ctx.drawImage;
      ctx.drawImage = function (...args) {
        if (this.canvas.id === 'bubble-field') {
          const { e, f } = this.getTransform();
          probe.bubbles.push([e * innerWidth / this.canvas.width, f * innerHeight / this.canvas.height]);
        }
        return drawBubble.apply(this, args);
      };
    });
    const page = await context.newPage();
    page.setDefaultTimeout(60000);
    const errors = [];
    const reliefLoads = [];
    page.on('pageerror', error => errors.push(error.message));
    page.on('request', req => { if (/\/winter-relief|\/secret-garden-|\/winter-herbarium/.test(req.url())) reliefLoads.push(req.url()); });
    const response = await page.goto(base + '#home', { waitUntil: 'domcontentloaded' });
    assert.equal(response.status(), 200);
    const home = page.frameLocator('#night-bloom-frame');
    await home.locator('#ui.on').waitFor();
    const scene = page.frames().find(frame => frame.url().includes('/night-bloom.html'));
    await scene.waitForFunction(() => window.bloomProbe?.renders >= 4);
    const geometry = await home.locator('.js-canvas-container canvas').evaluate(canvas => {
      const box = canvas.getBoundingClientRect();
      const gl = canvas.getContext('webgl');
      const switchButton = getComputedStyle(document.getElementById('go'));
      const voice = document.getElementById('sound').getBoundingClientRect();
      return { rect: [box.x,box.y,box.width,box.height], pixels:[canvas.width,canvas.height],
        webgl:gl.getParameter(gl.VERSION), arrow:[switchButton.borderTopWidth,switchButton.backgroundColor],
        voice:[voice.x,voice.y,voice.right,voice.bottom], overflow:document.documentElement.scrollWidth > innerWidth };
    });
    assert.deepEqual(geometry.rect,[0,0,viewport.width,viewport.height]);
    assert.deepEqual(geometry.arrow,['0px','rgba(0, 0, 0, 0)']);
    assert.equal(geometry.overflow,false);
    assert.ok(geometry.voice[0]>=0 && geometry.voice[2] <= viewport.width && geometry.voice[3] <= viewport.height);
    assert.equal(await page.evaluate(() => document.documentElement.scrollHeight), viewport.height);
    const nav = await page.locator('.site-header').boundingBox();
    const nameBox = await home.locator('h1').boundingBox();
    assert.ok(nav.y + nav.height < nameBox.y);
    const state = () => scene.evaluate(() => window.bloomProbe);
    const tap = async (x,y) => {
      if (device) await page.touchscreen.tap(x,y);
      else await page.mouse.click(x,y);
    };
    const tapControl = async locator => {
      const box = await locator.boundingBox();
      assert.ok(box);
      return tap(box.x + box.width/2, box.y + box.height/2);
    };
    assert.ok((await state()).butterflyDraws > 0);
    await page.screenshot({ path: `${out}/${name}-flowers.jpg`, quality: 94, scale: 'css' });

    let touchSequence;
    if (device && wpe) {
      const proxy = page._connection.toImpl(page).delegate._pageProxySession;
      touchSequence = (type, x, y) => proxy.send('Input.dispatchTouchEvent', {
        type, touchPoints: [{ x: Math.round(x), y: Math.round(y), id: 7 }], modifiers: 0
      });
    } else if (device) {
      const client = await context.newCDPSession(page);
      touchSequence = (type, x, y) => client.send('Input.dispatchTouchEvent', {
        type, touchPoints: type === 'touchEnd' ? [] : [{ x, y, id: 7 }]
      });
    }
    if (touchSequence) {
      const x = Math.round(viewport.width * .24);
      const y = Math.round(viewport.height * .78);
      const travel = (await state()).uniforms.uTravel;
      await touchSequence('touchStart',x,y);
      await scene.waitForFunction(() => window.bloomProbe.lights.some((value,i) => i%4===3 && value===1));
      for (let dy=10;dy<=60;dy+=10) await touchSequence('touchMove',x,y-dy);
      await touchSequence('touchEnd',x,y-60);
      await scene.waitForFunction(start => {
        const change = (window.bloomProbe.uniforms.uTravel - start + 100) % 100;
        return change > 6 && change < 30;
      }, travel);
    } else {
      await page.mouse.wheel(0,160);
      await page.mouse.click(viewport.width*.24,viewport.height*.78);
      await scene.waitForFunction(() => window.bloomProbe.lights.some((value,i) => i%4===3 && value===1));
    }
    await tapControl(home.locator('#go'));
    await scene.waitForFunction(() => window.bloomProbe.uniforms.uHover > .90 && window.bloomProbe.bubbles.length === 11);
    assert.equal(new URL(page.url()).hash, '#home');
    await page.screenshot({ path: `${out}/${name}-particles.jpg`, quality: 94, scale: 'css' });

    const bubble = (await state()).bubbles.find(([x,y]) => x<viewport.width*.40 && y>nav.height+10 && y<viewport.height-100);
    assert.ok(bubble);
    await tap(...bubble);
    await scene.waitForFunction(() => window.bloomProbe.bubbles.length > 12);
    const afterPop = (await state()).bubbles;
    let gap;
    for (const x of [.07,.12,.92,.96]) {
      for (const y of [.30,.44,.68,.80]) {
        const p = [x*viewport.width,y*viewport.height];
        if (afterPop.every(([bx,by]) => Math.hypot(p[0]-bx,p[1]-by) > 62)) { gap = p; break; }
      }
      if (gap) break;
    }
    assert.ok(gap);
    await tap(...gap);
    await scene.waitForFunction(count => window.bloomProbe.bubbles.length === count + 1, afterPop.length);

    await tapControl(home.locator('#go'));
    await scene.waitForFunction(() => window.bloomProbe.uniforms.uHover < .05);
    await tapControl(page.locator('#home-photos-toggle'));
    const album = page.locator('#home-photographs');
    await album.locator('.home-photo-bay:enabled').waitFor();
    await album.locator('.home-photo-bay').click();
    await page.locator('#home-photo-viewer[open] img').waitFor();
    await page.locator('.home-photo-viewer-close').click();
    await album.locator('[data-print-step="1"]').click();
    await album.locator('[data-active-photo="road"]').waitFor();
    for (const photo of ['couple','sand']) {
      await album.locator(`[data-photo="${photo}"]`).scrollIntoViewIfNeeded();
      await album.locator(`[data-photo="${photo}"]:enabled`).waitFor();
    }
    await album.locator('.home-photographs-close').click();

    await tapControl(page.locator('#tab-about'));
    await page.waitForURL('**/#about');
    const stopped = (await state()).renders;
    await page.waitForTimeout(500);
    assert.equal((await state()).renders, stopped);
    assert.equal(await page.locator('[data-note-id]').count(),22);
    assert.equal(await page.locator('.winter-about-card').count(),7);
    assert.equal(await page.locator('.journey-story-card').count(),5);
    await page.locator('#tab-home').click();
    await scene.waitForFunction(stopped => window.bloomProbe?.renders > stopped+1,stopped);
    assert.equal(page.frames().filter(frame => frame.url().includes('/night-bloom.html')).length,1);
    assert.equal(await home.locator('.js-canvas-container canvas').count(),1);
    assert.deepEqual(reliefLoads,[]);
    assert.deepEqual(errors,[]);
    console.log(name, JSON.stringify({ ...geometry, pausedDrawCount: stopped, bubbleCountAfterPop: afterPop.length }));
  } finally { await context.close(); }
}

(async () => {
  await fs.mkdir(out,{recursive:true});
  const browser = await (wpe ? webkit : chromium).launch(wpe ? {} : {
    executablePath:'/usr/bin/chromium',args:['--no-sandbox','--enable-webgl','--use-angle=swiftshader','--enable-unsafe-swiftshader']
  });
  try {
    if (wpe) {
      await run(browser,'ipad-landscape',{width:1376,height:1032},'iPad (gen 7)');
      await run(browser,'ipad-portrait',{width:1032,height:1376},'iPad (gen 7)');
      await run(browser,'iphone',{width:390,height:844},'iPhone 13');
    } else await run(browser,'desktop',{width:1440,height:900});
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode=1; });
