/* Failure paths and API plumbing in Chromium. System share is explicitly mocked;
   a real iPad's Photos application is outside a headless browser's control. */
const { chromium } = require("playwright");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const base = process.env.WINTER_PREVIEW_URL || "http://127.0.0.1:4304/";
const out =
  process.env.WINTER_REVIEW_DIR || "/workspace/artifacts/winter-our-world";
(async () => {
  const browser = await chromium.launch({
    executablePath: "/usr/bin/chromium",
    args: [
      "--no-sandbox",
      "--use-angle=swiftshader",
      "--enable-unsafe-swiftshader",
    ],
  });
  const checks = [];
  try {
    const context = await browser.newContext({
      viewport: { width: 1376, height: 1032 },
      ignoreHTTPSErrors: true,
      reducedMotion: "reduce",
    });
    await context.addInitScript(() => {
      Object.defineProperty(navigator, "canShare", {
        configurable: true,
        value: () => true,
      });
      Object.defineProperty(navigator, "share", {
        configurable: true,
        value: async (args) => {
          const f = args.files[0];
          window.shareProbe = {
            name: f.name,
            type: f.type,
            size: f.size,
            userActivation: navigator.userActivation.isActive,
          };
        },
      });
    });
    const page = await context.newPage();
    page.setDefaultTimeout(30000);
    const q = (id) => page.locator("#winter-our-world-surface #" + id);
    let fail = true;
    await page.route("**/our-world/places.json", (route) => {
      if (fail) {
        fail = false;
        return route.fulfill({ status: 503, body: "Unavailable" });
      }
      return route.continue();
    });
    await page.goto(new URL("#about", base).href);
    await page
      .locator('#main[data-film-ready="about"]')
      .waitFor({ state: "attached" });
    await page.locator(".header-actions [data-open-our-world]").click();
    await page.locator("#winter-world-retry:not([hidden])").waitFor();
    assert.equal(
      await page.locator("#main").getAttribute("data-route"),
      "about",
    );
    await page.locator("#winter-world-retry").click();
    await page.waitForFunction(
      () => window.WINTER_OUR_WORLD?.diagnostics().phase === "open",
    );
    assert.equal(await q("globe").count(), 1);
    checks.push(
      "Failed manifest load shows retry; retry creates one renderer and preserves About",
    );
    const supported = await q("globe").evaluate((el) => {
      const gl = el.getContext("webgl");
      window.recovery = gl.getExtension("WEBGL_lose_context");
      if (!window.recovery) return false;
      window.recovery.loseContext();
      return true;
    });
    assert.ok(supported);
    await page.waitForFunction(() => WINTER_WORLD.diagnostics().lost);
    await page.waitForTimeout(700);
    await page.evaluate(() => window.recovery.restoreContext());
    await page.waitForFunction(
      () =>
        !WINTER_WORLD.diagnostics().lost &&
        document
          .getElementById("winter-our-world-surface")
          .shadowRoot.getElementById("globe").dataset.renderer === "webgl",
    );
    assert.equal(await q("globe").count(), 1);
    checks.push(
      "Actual WebGL context loss/restoration rebuilds the renderer without duplicating the atlas",
    );
    let broken = true;
    await page.route("**/our-world/photos/lofoten/1-display.webp", (r) =>
      broken
        ? ((broken = false), r.fulfill({ status: 503, body: "" }))
        : r.continue(),
    );
    await q("enter").click();
    await page.waitForFunction(
      () =>
        document
          .getElementById("winter-our-world-surface")
          .shadowRoot.getElementById("photo-state").textContent ===
        "PHOTO UNAVAILABLE",
    );
    assert.ok(await q("view-original").isEnabled());
    assert.ok(await q("draw").isDisabled());
    await q("photo-next").click();
    await q("photo").waitFor();
    await page.waitForFunction(
      () =>
        !document
          .getElementById("winter-our-world-surface")
          .shadowRoot.getElementById("draw").disabled,
    );
    checks.push(
      "Missing display image preserves original-file access; another real photo restores postcard generation",
    );
    await q("draw").click();
    await page.waitForFunction(
      () =>
        !document
          .getElementById("winter-our-world-surface")
          .shadowRoot.getElementById("export").disabled,
    );
    await q("export").click();
    await q("export-share").waitFor();
    await q("export-share").click();
    const share = await page.evaluate(() => window.shareProbe);
    assert.ok(share.userActivation);
    assert.equal(share.type, "image/png");
    assert.ok(share.size > 50000);
    checks.push(
      "A second explicit share tap carries a real PNG File with fresh user activation (share API mocked; OS destination unverified)",
    );
    for (let i = 0; i < 4; i++) await page.keyboard.press("Escape");
    await page
      .locator("#winter-our-world-dialog:not([open])")
      .waitFor({ state: "attached" });
    await page.waitForFunction(() => location.hash === "#about");
    assert.equal(
      await page.locator("#main").getAttribute("data-route"),
      "about",
    );
    checks.push(
      "Escape dismisses export, postcard and destination before restoring the underlying page",
    );
    const cd = await context.newCDPSession(page);
    await cd.send("HeapProfiler.collectGarbage");
    const before = (await cd.send("Runtime.getHeapUsage")).usedSize;
    const reference = await page.evaluate(() => {
      window.firstAtlas = WINTER_WORLD;
      return true;
    });
    for (let i = 0; i < 6; i++) {
      await page.evaluate(() => WINTER_OUR_WORLD.open());
      await page.evaluate(() => WINTER_OUR_WORLD.close());
    }
    await cd.send("HeapProfiler.collectGarbage");
    const after = (await cd.send("Runtime.getHeapUsage")).usedSize;
    assert.ok(await page.evaluate(() => firstAtlas === WINTER_WORLD));
    assert.equal(await q("globe").count(), 1);
    assert.ok(after - before < 4000000);
    checks.push(
      "Six repeated openings retain one atlas/renderer; JS heap delta after forced GC " +
        (after - before) +
        " bytes (GPU/process memory not measured)",
    );
    await context.close();
    const fallback = await browser.newContext({
      viewport: { width: 1032, height: 1376 },
      reducedMotion: "reduce",
      ignoreHTTPSErrors: true,
    });
    await fallback.addInitScript(() => {
      const get = HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext = function (type, ...args) {
        if (this.id === "globe" && type === "webgl") return null;
        return get.call(this, type, ...args);
      };
    });
    const p = await fallback.newPage();
    await p.goto(new URL("#about", base).href);
    await p.locator(".header-actions [data-open-our-world]").click();
    await p.waitForFunction(
      () => window.WINTER_WORLD?.diagnostics().engine === "canvas",
    );
    assert.equal(
      (await p.evaluate(() => WINTER_WORLD.diagnostics())).photos,
      300,
    );
    await p.locator("#winter-our-world-surface #next").click();
    assert.notEqual(
      (await p.evaluate(() => WINTER_WORLD.diagnostics())).selected,
      "lofoten",
    );
    await p.screenshot({
      path: path.join(out, "compatible-globe.png"),
      animations: "disabled",
    });
    checks.push(
      "WebGL unavailable: existing spherical CPU fallback remains interactive; all 300 photographs stay available",
    );
    await fallback.close();
    fs.writeFileSync(
      path.join(out, "recovery-report.json"),
      JSON.stringify(
        { checks, shareApiMocked: true, systemPhotosVerified: false },
        null,
        2,
      ),
    );
    console.log("PASS", JSON.stringify(checks));
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
