/* Actual browser integration audit. WPE WebKit uses native touch input, not synthetic PointerEvents.
   Physical device performance and the operating-system Photos destination require owner testing. */
const { chromium, webkit, devices } = require("playwright");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const out =
  process.env.WINTER_REVIEW_DIR || "/workspace/artifacts/winter-our-world";
const base = process.env.WINTER_PREVIEW_URL || "http://127.0.0.1:4304/";
const wpe = process.env.WINTER_ENGINE === "webkit";
const names = (
  process.env.WINTER_CASES ||
  (wpe ? "ipad-landscape,ipad-portrait,ipad-split,iphone" : "desktop")
).split(",");
const sizes = {
  desktop: [1440, 1000],
  "chromium-ipad": [1376, 1032],
  "ipad-landscape": [1376, 1032],
  "ipad-portrait": [1032, 1376],
  "ipad-split": [688, 1032],
  iphone: [390, 844],
};
fs.mkdirSync(out, { recursive: true });
const results = [];
async function exercise(browser, name) {
  const [width, height] = sizes[name],
    touch = name !== "desktop";
  const context = await browser.newContext({
    ...(touch ? devices["iPad (gen 7)"] : {}),
    viewport: { width, height },
    deviceScaleFactor: 2,
    ignoreHTTPSErrors: true,
    acceptDownloads: true,
    recordVideo: {
      dir: path.join(out, "raw-video"),
      size: { width: 960, height: 720 },
    },
  });
  const page = await context.newPage();
  page.setDefaultTimeout(45000);
  const errors = [],
    photos = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("response", (r) => {
    if (r.url().includes("/our-world/photos/")) {
      photos.push({ url: r.url(), status: r.status() });
      if (r.status() >= 400) errors.push(r.status() + " " + r.url());
    }
  });
  const s = "#winter-our-world-surface ",
    q = (id) => page.locator(s + "#" + id);
  const state = () => page.evaluate(() => WINTER_OUR_WORLD.diagnostics());
  const shot = (label) =>
    page.screenshot({
      path: path.join(out, name + "-" + label + ".png"),
      animations: "disabled",
    });
  async function tap(locator) {
    await locator.scrollIntoViewIfNeeded();
    const b = await locator.boundingBox();
    assert.ok(b);
    if (touch)
      await page.touchscreen.tap(b.x + b.width / 2, b.y + b.height / 2);
    else await locator.click();
  }
  const checks = [];
  try {
    await page.goto(new URL("#about", base).href, {
      waitUntil: "domcontentloaded",
    });
    await page
      .locator('#main[data-film-ready="about"]')
      .waitFor({ state: "attached" });
    await page.evaluate(() => {
      document.getElementById("page-content").scrollTop = 480;
      localStorage.setItem("winter-world-regression-marker", "retained");
    });
    const original = await page.evaluate(() => ({
      hash: location.hash,
      scroll: document.getElementById("page-content").scrollTop,
      birthday: sessionStorage.getItem("winter-birthday-word-solved"),
    }));
    await tap(page.locator("#tab-our-world"));
    await page.waitForFunction(() => window.WINTER_WORLD?.diagnostics().engine);
    assert.equal((await state()).photos, 300);
    assert.equal((await state()).sourceRoute, "about");
    assert.equal(
      await page.evaluate(() =>
        sessionStorage.getItem("winter-birthday-word-solved"),
      ),
      original.birthday,
    );
    assert.equal(await q("random").textContent(), "随机漫游");
    assert.equal(
      await page.locator("#winter-our-world-surface iframe").count(),
      0,
    );
    await page.waitForTimeout(800);
    await q("place-field-photo").evaluate((image) => image.decode());
    assert.equal(photos.length, 1, "Only the selected print is downloaded on the globe");
    assert.match(photos[0].url, /-thumb\.webp$/);
    await shot("globe");
    assert.ok(
      await page.evaluate(() => {
        const r = document.getElementById(
          "winter-our-world-surface",
        ).shadowRoot;
        return (
          r.host.scrollWidth <= innerWidth + 1 &&
          r.querySelector(".app").scrollWidth <= innerWidth + 1
        );
      }),
      "No horizontal overflow",
    );
    checks.push(
      "independent entry, no unlock, native mount, lazy photography, responsive bounds",
    );

    // One-finger/mouse rotation and physical release inertia.
    await q("globe").scrollIntoViewIfNeeded();
    const box = await q("globe").boundingBox(),
      cx = box.x + box.width / 2,
      cy = box.y + box.height / 2;
    const start = await state();
    let send;
    if (touch && wpe) {
      const proxy = page._connection.toImpl(page).delegate._pageProxySession;
      send = (type, points) =>
        proxy.send("Input.dispatchTouchEvent", {
          type,
          touchPoints: points.map((p) => ({
            ...p,
            x: Math.round(p.x),
            y: Math.round(p.y),
          })),
          modifiers: 0,
        });
    } else if (touch) {
      const cd = await context.newCDPSession(page);
      send = (type, points) =>
        cd.send("Input.dispatchTouchEvent", {
          type,
          touchPoints: type === "touchEnd" ? [] : points,
        });
    }
    if (send) {
      const x = cx - box.width * 0.2,
        y = cy + box.width * 0.11;
      await send("touchStart", [{ x, y, id: 6 }]);
      for (let i = 1; i <= 7; i++) {
        await send("touchMove", [
          { x: x + box.width * 0.025 * i, y: y - box.width * 0.004 * i, id: 6 },
        ]);
        await page.waitForTimeout(45);
      }
      await send("touchEnd", [
        { x: x + box.width * 0.175, y: y - box.width * 0.028, id: 6 },
      ]);
    } else {
      await page.mouse.move(cx - box.width * 0.2, cy + box.width * 0.11);
      await page.mouse.down();
      await page.mouse.move(cx - box.width * 0.025, cy + box.width * 0.082, {
        steps: 9,
      });
      await page.mouse.up();
    }
    const released = await state();
    await page.waitForFunction(
      (lon) => Math.abs(WINTER_WORLD.diagnostics().lon - lon) > 0.1,
      start.lon,
    );
    await page.waitForFunction(
      (lon) => Math.abs(WINTER_WORLD.diagnostics().lon - lon) > 0.0001,
      released.lon,
    );
    const drift = await state();
    assert.ok(
      Math.abs(drift.lon - start.lon) > 0.1,
      "Actual native drag must rotate globe",
    );
    assert.ok(
      Math.abs(drift.lon - released.lon) > 0.0001,
      "Release retains movement",
    );
    checks.push("native drag and release inertia");
    if (send) {
      const current = await q("globe").boundingBox(),
        x = current.x + current.width / 2,
        y = current.y + current.height * 0.68;
      const z = (await state()).zoomTarget;
      const points = (dist) => [
        { x: x - current.width * dist, y, id: 6 },
        { x: x + current.width * dist, y, id: 7 },
      ];
      await send("touchStart", points(0.13));
      for (let i = 1; i <= 6; i++) {
        await send("touchMove", points(0.13 + i * 0.022));
        await page.waitForTimeout(45);
      }
      await send("touchEnd", points(0.262));
      await page.waitForTimeout(400);
      assert.ok(
        (await state()).zoomTarget > z + 0.15,
        "Two native fingers must zoom",
      );
      checks.push("native two-finger pinch");
    } else {
      const z = (await state()).zoomTarget;
      await q("zoomin").click();
      assert.ok((await state()).zoomTarget > z);
    }
    await shot("rotated");
    await tap(q("random"));
    assert.notEqual((await state()).selected, "lofoten");

    // Search, categories, favorites and a real, supplemented nature photograph.
    await tap(q("index-open"));
    if (send && !wpe) {
      await q("index").evaluate((el) =>
        Promise.all(el.getAnimations().map((a) => a.finished.catch(() => {}))),
      );
      const x = width * 0.65,
        y = height * 0.78;
      await send("touchStart", [{ x, y, id: 6 }]);
      for (let i = 1; i <= 6; i++) {
        await send("touchMove", [{ x, y: y - 30 * i, id: 6 }]);
        await page.waitForTimeout(65);
      }
      await send("touchEnd", [{ x, y: y - 180, id: 6 }]);
      await page.waitForFunction(
        () =>
          document
            .getElementById("winter-our-world-surface")
            .shadowRoot.getElementById("index").scrollTop > 20,
      );
      await q("index").evaluate((el) => {
        el.scrollTop = 0;
      });
      checks.push("native vertical scrolling outside the globe");
    } else if (send) {
      // WPE's low-level touch dispatcher emits PointerEvents but has no UIKit pan recognizer.
      // A minimal plain HTML scroller also stays at scrollTop=0 with that dispatcher.
      await q("index").evaluate((el) => {
        el.scrollTop = 180;
      });
      assert.equal(await q("index").evaluate((el) => el.scrollTop), 180);
      assert.equal(
        await q("index").evaluate((el) => getComputedStyle(el).touchAction),
        "auto",
      );
      await q("index").evaluate((el) => {
        el.scrollTop = 0;
      });
      checks.push(
        "vertical scrollport/range verified; WPE native default-pan unavailable (tested separately in Chromium)",
      );
    }
    await q("search").fill("Soca");
    assert.equal(
      await q("list").locator(".index-row").count(),
      1,
      "Search normalizes diacritics",
    );
    await q("search").fill("");
    await tap(q("filters").locator('[data-filter="lake"]'));
    const lakes = await q("list").locator(".index-row").count();
    assert.ok(lakes > 0 && lakes < 100);
    await tap(q("filters").locator('[data-filter="all"]'));
    await q("search").fill("Quilotoa");
    await tap(q("list").locator(".index-row"));
    await q("photo").waitFor();
    await q("draw").waitFor({ state: "visible" });
    await page.waitForFunction(
      () =>
        !document
          .getElementById("winter-our-world-surface")
          .shadowRoot.getElementById("draw").disabled,
    );
    assert.equal((await state()).selected, "quilotoa");
    assert.ok(
      (await q("photo").getAttribute("src")).startsWith(
        new URL("our-world/photos/", base).href,
      ),
    );
    assert.equal(await q("photo-count").textContent(), "1/3");
    await tap(q("photo-next"));
    await page.waitForFunction(
      () =>
        !document
          .getElementById("winter-our-world-surface")
          .shadowRoot.getElementById("draw").disabled,
    );
    assert.equal(await q("photo-count").textContent(), "2/3");
    await tap(q("save-wish"));
    assert.ok(
      await page.evaluate(() =>
        JSON.parse(localStorage.getItem("winter-atlas-wish")).includes(
          "quilotoa",
        ),
      ),
    );
    await shot("photograph");
    checks.push(
      "100-place search/categories, accented query, three real photos, persisted wish",
    );
    const frames = (await state()).frames;
    await page.waitForTimeout(400);
    assert.equal(
      (await state()).frames,
      frames,
      "Covered globe renderer sleeps",
    );

    await tap(q("draw"));
    await q("export").waitFor();
    await page.waitForFunction(
      () =>
        !document
          .getElementById("winter-our-world-surface")
          .shadowRoot.getElementById("export").disabled,
    );
    assert.equal(await q("photo-options").locator("button").count(), 3);
    await shot("postcard-front");
    await tap(q("back-tab"));
    await q("post-to").fill("Winter");
    await q("post-address").fill("A little place in our world");
    await q("post-message").fill("想把这片风景寄给你。");
    await shot("postcard-back");
    const draft = await page.evaluate(
      () =>
        JSON.parse(localStorage.getItem("winter-atlas-postcards-v1")).find(
          ([id]) => id === "quilotoa",
        )[1],
    );
    assert.equal(draft.address, "A little place in our world");
    await tap(q("export"));
    await q("export-preview").waitFor();
    await page.waitForFunction(
      () =>
        document
          .getElementById("winter-our-world-surface")
          .shadowRoot.getElementById("export-preview").naturalWidth === 2400,
    );
    assert.deepEqual(
      await q("export-preview").evaluate((el) => [
        el.naturalWidth,
        el.naturalHeight,
      ]),
      [2400, 1440],
    );
    const downloadPromise = page.waitForEvent("download");
    await tap(q("export-download"));
    const download = await downloadPromise;
    assert.match(download.suggestedFilename(), /back\.png$/);
    await download.saveAs(path.join(out, name + "-back-2400.png"));
    await tap(q("export-close"));
    await tap(q("export-both"));
    await page.waitForFunction(
      () =>
        document
          .getElementById("winter-our-world-surface")
          .shadowRoot.getElementById("export-preview").naturalHeight === 2928,
    );
    const combined = page.waitForEvent("download");
    await tap(q("export-download"));
    await (await combined).saveAs(path.join(out, name + "-combined-2400.png"));
    await shot("export");
    checks.push(
      "postcard flip, address/message draft, actual 2400×1440 and 2400×2928 PNG downloads",
    );

    await tap(q("export-panel").locator("[data-exit-world]"));
    await page
      .locator("#winter-our-world-dialog:not([open])")
      .waitFor({ state: "attached" });
    await page.waitForFunction((hash) => location.hash === hash, original.hash);
    assert.equal((await state()).sourceRoute, "about");
    assert.equal(
      await page.evaluate(
        () => document.getElementById("page-content").scrollTop,
      ),
      original.scroll,
    );
    assert.equal(
      await page.evaluate(() =>
        localStorage.getItem("winter-world-regression-marker"),
      ),
      "retained",
    );
    const stopped = (await state()).frames;
    await page.waitForTimeout(400);
    assert.equal((await state()).frames, stopped);
    await tap(page.locator("#tab-our-world"));
    await page.waitForFunction(
      () => WINTER_OUR_WORLD.diagnostics().phase === "open",
    );
    assert.equal((await state()).selected, "quilotoa");
    await page.goBack();
    await page
      .locator("#winter-our-world-dialog:not([open])")
      .waitFor({ state: "attached" });
    await page.goForward();
    await page.waitForFunction(
      () => WINTER_OUR_WORLD.diagnostics().phase === "open",
    );
    await page.evaluate(() => WINTER_OUR_WORLD.close());
    await page
      .locator("#winter-our-world-dialog:not([open])")
      .waitFor({ state: "attached" });
    await page.waitForFunction(() => location.hash === "#about");
    checks.push(
      "return restores About scroll/state; closed renderer stops; browser back/forward",
    );
    // An in-document link restores its actual underlying chapter.
    await page.evaluate(() => {
      location.hash = "our-world/fuji";
    });
    await page.waitForFunction(
      () => window.WINTER_WORLD?.diagnostics().selected === "fuji",
    );
    await q("photo").waitFor();
    await tap(q("destination").locator("[data-exit-world]"));
    await page
      .locator("#winter-our-world-dialog:not([open])")
      .waitFor({ state: "attached" });
    assert.equal(await page.evaluate(() => location.hash), "#about");
    assert.equal((await state()).sourceRoute, "about");
    // A genuinely cold deep link rests over Home, without granting birthday progress.
    const direct = new URL(base);
    direct.searchParams.set("atlas-entry", "direct");
    direct.hash = "our-world/fuji";
    await page.goto(direct.href, { waitUntil: "domcontentloaded" });
    await page.waitForFunction(
      () => window.WINTER_WORLD?.diagnostics().selected === "fuji",
    );
    await tap(q("destination").locator("[data-exit-world]"));
    await page
      .locator("#winter-our-world-dialog:not([open])")
      .waitFor({ state: "attached" });
    assert.equal(await page.evaluate(() => location.hash), "#home");
    assert.equal((await state()).sourceRoute, "home");
    assert.equal(
      await page.evaluate(() =>
        sessionStorage.getItem("winter-birthday-word-solved"),
      ),
      original.birthday,
    );
    checks.push(
      "direct place deep link; returns Home without bypassing birthday gates",
    );
    assert.deepEqual(errors, []);
    const diagnostics = await state();
    const r = {
      name,
      viewport: { width, height },
      engine: wpe ? "WebKit" : "Chromium",
      checks,
      diagnostics,
      photoRequests: photos.length,
      errors,
    };
    results.push(r);
    console.log("PASS", JSON.stringify(r));
  } catch (e) {
    console.error("FAIL", name, e);
    await shot("failure").catch(() => {});
    throw e;
  } finally {
    const video = page.video();
    await context.close();
    if (video) await video.saveAs(path.join(out, name + "-walkthrough.webm"));
  }
}
(async () => {
  const browser = await (wpe
    ? webkit.launch({ headless: true })
    : chromium.launch({
        executablePath: "/usr/bin/chromium",
        args: [
          "--no-sandbox",
          "--use-angle=swiftshader",
          "--enable-unsafe-swiftshader",
        ],
      }));
  try {
    for (const name of names) await exercise(browser, name);
  } finally {
    await browser.close();
    fs.writeFileSync(
      path.join(out, (wpe ? "webkit" : "chromium") + "-report.json"),
      JSON.stringify(results, null, 2),
    );
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
