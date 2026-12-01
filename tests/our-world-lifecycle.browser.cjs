const { chromium } = require("playwright");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const out =
  process.env.WINTER_REVIEW_DIR || "/workspace/artifacts/winter-our-world";
const base = process.env.WINTER_PREVIEW_URL || "http://127.0.0.1:4304/";
(async () => {
  const b = await chromium.launch({
    executablePath: "/usr/bin/chromium",
    args: [
      "--no-sandbox",
      "--use-fake-device-for-media-stream",
      "--use-fake-ui-for-media-stream",
      "--use-angle=swiftshader",
      "--enable-unsafe-swiftshader",
    ],
  });
  try {
    const c = await b.newContext({
      viewport: { width: 1376, height: 1032 },
      ignoreHTTPSErrors: true,
    });
    await c.grantPermissions(["camera"]);
    await c.addInitScript(() => {
      sessionStorage.setItem("winter-birthday-word-solved", "true");
      window.handFrames = 0;
      document.addEventListener("winter:hand-frame", () => handFrames++);
      const draw = WebGLRenderingContext.prototype.drawArrays;
      WebGLRenderingContext.prototype.drawArrays = function (...args) {
        window.glDraws = (window.glDraws || 0) + 1;
        return draw.apply(this, args);
      };
    });
    const p = await c.newPage();
    p.setDefaultTimeout(60000);
    const checks = [];
    await p.goto(new URL("#cake", base).href);
    await p.locator('#cake-page[data-scene-ready="true"]').waitFor();
    await p.locator("#winter-cake-camera-enable").click();
    await p.waitForFunction(
      () => document.getElementById("main").dataset.cakeHandReady === "true",
    );
    await p.locator("#winter-cake-video").evaluate((v) => v.pause());
    const geometry = () =>
      p.evaluate(() =>
        [
          "cake-art-slot",
          "cake-setting",
          "cake-slab",
          "cake-pastry",
          "grand-lighter",
        ].map((id) => {
          const r = document.getElementById(id).getBoundingClientRect();
          return { id, x: r.x, y: r.y, width: r.width, height: r.height };
        }),
      );
    let before;
    async function light(index) {
      await p.evaluate(async (i) => {
        const canvas = document.getElementById("cake-art-slot");
        const selector =
          canvas.dataset.aspect === "portrait"
            ? ".candles-tall"
            : ".candles-wide";
        const wick = canvas
          .querySelectorAll(selector + " .grand-candle-wick")
          [i].getBoundingClientRect();
        const target = { x: wick.x + wick.width / 2, y: wick.y };
        const fire = (y) =>
          document.dispatchEvent(
            new CustomEvent("winter:hand-frame", {
              detail: {
                hands: [
                  {
                    hand: "Right",
                    visible: true,
                    pinching: true,
                    x: target.x / innerWidth,
                    y: y / innerHeight,
                  },
                ],
              },
            }),
          );
        for (let k = 0; k < 12; k++) fire(target.y + 52);
        for (let k = 0; k < 12; k++) fire(target.y);
        for (let k = 0; k < 45; k++) {
          fire(target.y);
          if (
            document
              .querySelector(".winter-candle-count")
              .textContent.trim() ===
            i + 1 + " / 5"
          )
            return;
          await new Promise((r) => setTimeout(r, 25));
        }
      }, index);
    }
    await light(0);
    await light(1);
    assert.equal(
      (await p.locator(".winter-candle-count").textContent()).trim(),
      "2 / 5",
    );
    before = await geometry();
    await p.locator(".header-actions [data-open-our-world]").click();
    await p.waitForFunction(
      () =>
        window.WINTER_WORLD && WINTER_OUR_WORLD.diagnostics().phase === "open",
    );
    await light(2);
    assert.equal(
      (await p.locator(".winter-candle-count").textContent()).trim(),
      "2 / 5",
    );
    assert.equal(await p.evaluate(() => WINTER_GESTURES.active), true);
    await p.evaluate(() => WINTER_OUR_WORLD.close());
    await p
      .locator("#winter-our-world-dialog:not([open])")
      .waitFor({ state: "attached" });
    const after = await geometry();
    for (let i = 0; i < before.length; i++)
      for (const key of ["x", "y", "width", "height"])
        assert.ok(
          Math.abs(after[i][key] - before[i][key]) < 0.1,
          before[i].id + " " + key + " geometry moved",
        );
    for (let i = 2; i < 5; i++) await light(i);
    assert.equal(
      (await p.locator(".winter-candle-count").textContent()).trim(),
      "5 / 5",
    );
    await p.locator("#grand-blow-dialog[open]").waitFor();
    checks.push(
      "Synthetic test camera initialized actual MediaPipe; 2/5 retained while Our World blocked hand events; 5/5 completes after returning; cake/slab geometry unchanged",
    );
    await p.screenshot({
      path: out + "/cake-after-atlas.png",
      animations: "disabled",
    });
    await p.locator("#grand-blow-confirm").click();
    await p.locator("#cake-continue").waitFor({ timeout: 25000 });
    await p.locator("#cake-continue").click();
    await p
      .locator('#main[data-destination="letter"]')
      .waitFor({ state: "attached" });
    checks.push("Original blow-out and letter continuation");
    // Cosmos is its own top-layer dialog. The atlas must nest above it and restore the same stage.
    await p.evaluate(() =>
      document.dispatchEvent(new CustomEvent("winter:cosmos-open")),
    );
    await p.locator("#winter-cosmos-dialog[open]").waitFor();
    const stage = await p.locator(".cosmos-stage.is-active").getAttribute("id");
    await p.locator(".cosmos-world-entry").click();
    await p.waitForFunction(
      () => WINTER_OUR_WORLD.diagnostics().phase === "open",
    );
    await p.evaluate(() => WINTER_OUR_WORLD.close());
    await p
      .locator("#winter-our-world-dialog:not([open])")
      .waitFor({ state: "attached" });
    assert.ok(
      await p.locator("#winter-cosmos-dialog").evaluate((el) => el.open),
    );
    assert.equal(
      await p.locator(".cosmos-stage.is-active").getAttribute("id"),
      stage,
    );
    await p.locator("#cosmos-close").click();
    checks.push("Nested Cosmos access restores original modal and stage");
    // The original flower scene is not edited; its renderer sleeps while covered.
    await p.locator("#tab-home").click();
    const frame = p.frameLocator("#night-bloom-frame");
    await frame.locator("#valley").waitFor();
    await p.waitForFunction(
      () =>
        document.getElementById("night-bloom-frame").contentWindow.winterBloom,
    );
    await p.waitForTimeout(800);
    await p.locator(".header-actions [data-open-our-world]").click();
    await p.waitForFunction(
      () => WINTER_OUR_WORLD.diagnostics().phase === "open",
    );
    await p.waitForTimeout(500);
    const homeCount = () =>
      frame.locator("#valley").evaluate(() => window.glDraws || 0);
    const n = await homeCount();
    await p.waitForTimeout(600);
    assert.equal(await homeCount(), n);
    await p.evaluate(() => WINTER_OUR_WORLD.close());
    await p
      .locator("#winter-our-world-dialog:not([open])")
      .waitFor({ state: "attached" });
    await frame
      .locator("#valley")
      .evaluate(() => new Promise((r) => requestAnimationFrame(r)));
    assert.ok((await homeCount()) > n);
    checks.push(
      "Unchanged flower WebGL stops under atlas and resumes on return",
    );
    await p.screenshot({
      path: out + "/home-after-atlas.png",
      animations: "disabled",
    });
    fs.writeFileSync(
      out + "/lifecycle-report.json",
      JSON.stringify(
        { checks, syntheticCamera: true, physicalHands: false },
        null,
        2,
      ),
    );
    console.log("PASS", checks);
    await c.close();
  } finally {
    await b.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
