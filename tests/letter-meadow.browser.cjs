// Exercise the hit targets on the canvas, not dispatched DOM clicks.
const { webkit, chromium } = require('playwright');
const assert = require('node:assert/strict');
const { paragraphs } = require('../dist/assets/letters/finite-time.json');
const desktop = process.env.WINTER_ENGINE === 'chromium';
const base = process.env.WINTER_PREVIEW_URL || 'http://127.0.0.1:4310/';
const cases = desktop ? [[1440, 960]] : [[390, 844], [1376, 1032], [1032, 1376], [688, 1032]];
(async () => {
  const browser = desktop ? await chromium.launch({ executablePath:'/usr/bin/chromium',
    args:['--no-sandbox', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }) : await webkit.launch();
  try {
    for (const [width, height] of cases) {
      const page = await browser.newPage({ viewport:{width,height}, isMobile:!desktop,
        hasTouch:!desktop, reducedMotion:'reduce', ignoreHTTPSErrors:true });
      const errors = [];
      page.on('pageerror', error => errors.push(error.message));
      const activate = selector => page.locator(selector)[desktop ? 'click' : 'tap']();
      const panel = page.locator('#panel-private-letter');
      const garden = page.locator('#letter-meadow');
      const line = page.locator('#meadow-line');
      await page.goto(new URL('#private-letter',base).href,{ waitUntil:'domcontentloaded' });
      await activate('#private-letter-seal');
      await page.locator('#private-letter-signature').scrollIntoViewIfNeeded();
      await page.locator('.seed-in-paper').scrollIntoViewIfNeeded();
      const before = await panel.evaluate(el => el.scrollTop);
      await activate('.seed-in-paper');
      await garden.waitFor();
      const flowers = garden.locator('#meadow-flowers button');
      assert.equal(await flowers.count(),25);
      const read = new Set();
      for (const flower of await flowers.all()) {
        const word = await flower.getAttribute('aria-label');
        assert.ok(paragraphs.includes(word));
        const { x,y,width:w,height:h } = await flower.boundingBox();
        assert.ok(w>=44 && h>=44);
        const point = [x+w/2,y+h/2];
        if (desktop) await page.mouse.click(...point);
        else await page.touchscreen.tap(...point);
        assert.equal(await line.textContent(), word);
        assert.equal(await flower.getAttribute('aria-pressed'),'true');
        assert.equal(await garden.locator('[aria-pressed=true]').count(),1);
        read.add(word);
      }
      assert.equal(read.size,25);
      if (desktop || width===390) {
        await activate('#make-print');
        const print = page.locator('#meadow-print[open] img');
        await print.waitFor();
        assert.deepEqual(await print.evaluate(async img => {
          await img.decode();
          return [img.naturalWidth,img.naturalHeight];
        }),[1440,2560]);
        assert.match(await print.getAttribute('src'),/^blob:/);
        await activate('#close-print');
        await print.waitFor({state:'hidden'});
      }
      await activate('#leave-meadow');
      assert.ok(Math.abs(await panel.evaluate(el=>el.scrollTop)-before)<2);
      await activate('.seed-in-paper');
      await garden.waitFor();
      await activate('#tab-about');
      await activate('#tab-private-letter');
      await page.locator('#private-letter-seal').waitFor();
      assert.equal(await garden.isVisible(),false);
      assert.equal(await page.locator('#meadow-paint').evaluate(el=>el.width),1);
      assert.deepEqual(errors,[]);
      console.log('PASS',browser.browserType().name(),width,height);
      await page.close();
    }
  } finally { await browser.close(); }
})().catch(error=>{ console.error(error);process.exitCode=1; });
