const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const crypto = require("node:crypto");
const root = path.resolve(__dirname, "../dist/our-world");
const read = (name) =>
  JSON.parse(fs.readFileSync(path.join(root, name), "utf8"));
const places = read("places.json");
const original = read("archive/photo-credits.original.json");
const hash = (data) => crypto.createHash("sha256").update(data).digest("hex");

test("100 original geographic records retain three local, attributed photographs", () => {
  assert.equal(places.length, 100);
  assert.equal(new Set(places.map((p) => p.id)).size, 100);
  assert.equal(
    places.reduce((n, p) => n + p.media.length, 0),
    300,
  );
  for (const p of places) {
    assert.ok(p.name && p.en && p.country && p.region);
    assert.ok(Number.isFinite(p.lat) && Number.isFinite(p.lon));
    assert.equal(p.media.length, 3, p.id);
    for (const m of p.media) {
      assert.ok(m.author && m.source && m.license, m.image);
      assert.match(m.source, /^https:\/\/commons\.wikimedia\.org\//);
      assert.match(m.image, /^photos\//);
      assert.ok(m.width >= 1920 && m.height >= 1080, m.image);
      for (const name of ["image", "preview", "thumbnail", "print"]) {
        assert.ok(!m[name].includes("://"), `${name} must be local`);
        assert.ok(
          fs.existsSync(path.join(root, decodeURIComponent(m[name]))),
          m[name],
        );
      }
    }
  }
});

test("all 269 deployed original photographs retain their exact bytes and provenance", () => {
  let count = 0;
  for (const p of original) {
    const current = places.find((x) => x.id === p.id);
    for (const previous of p.media) {
      const m = current.media.find((x) => x.sha256 === previous.sha256);
      assert.ok(m, previous.image);
      for (const key of [
        "image",
        "bytes",
        "source",
        "author",
        "license",
        "licenseUrl",
      ]) {
        assert.equal(m[key], previous[key], key + " " + previous.image);
      }
      const bytes = fs.readFileSync(
        path.join(root, decodeURIComponent(m.image)),
      );
      assert.equal(hash(bytes), previous.sha256);
      assert.equal(bytes.length, previous.bytes);
      count++;
    }
  }
  assert.equal(count, 269);
});

test("31 supplements and all 600 optimized images have verified hashes; no upscaling", () => {
  const before = new Set(original.flatMap((p) => p.media.map((m) => m.sha256)));
  let supplements = 0,
    derivatives = 0;
  const unique = new Set();
  for (const p of places)
    for (const m of p.media) {
      assert.ok(!unique.has(m.sha256), "Duplicate photograph " + m.image);
      unique.add(m.sha256);
      if (!before.has(m.sha256)) {
        const bytes = fs.readFileSync(
          path.join(root, decodeURIComponent(m.image)),
        );
        assert.equal(hash(bytes), m.sha256);
        assert.equal(bytes.length, m.bytes);
        supplements++;
      }
      assert.equal(m.derivatives.length, 2);
      for (const d of m.derivatives) {
        const bytes = fs.readFileSync(
          path.join(root, decodeURIComponent(d.image)),
        );
        assert.equal(hash(bytes), d.sha256, d.image);
        assert.equal(bytes.length, d.bytes);
        assert.ok(Math.max(d.width, d.height) <= Math.max(m.width, m.height));
        assert.ok(
          Math.max(d.width, d.height) <= (d.kind === "thumb" ? 420 : 3840),
        );
        if (d.kind === "display") {
          assert.ok(
            d.height >= Math.min(1080, m.height),
            "Print photograph must not upscale its short edge: " + d.image,
          );
          assert.ok(d.width >= Math.min(2288, m.width));
        }
        assert.equal(d.license, m.license);
        derivatives++;
      }
    }
  assert.equal(supplements, 31);
  assert.equal(derivatives, 600);
});

test("credits and the deployed report describe the same complete local archive", () => {
  const credits = read("photo-credits.json"),
    report = read("photo-report.json");
  assert.equal(report.photos, 300);
  assert.equal(report.complete, 100);
  assert.deepEqual(report.missing, []);
  assert.deepEqual(
    credits,
    places.map((p) => ({ id: p.id, media: p.media })),
  );
  assert.equal(
    report.originalBytes,
    places.flatMap((p) => p.media).reduce((n, m) => n + m.bytes, 0),
  );
});
