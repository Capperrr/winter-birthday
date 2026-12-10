import fs from "node:fs/promises";
import path from "node:path";
import crypto from "node:crypto";
// Preserve the local archive. This tool only searches for missing photographs.
// --verify performs a read-only hash audit without contacting Wikimedia.
const base = path.resolve("dist/our-world"),
  dataPath = path.join(base, "places.json");
const places = JSON.parse(await fs.readFile(dataPath, "utf8")),
  report = [],
  seen = new Set(),
  hashes = new Set();
const verifyOnly = process.argv.includes("--verify");
let verified = 0;
for (const p of places) {
  for (const m of p.media || []) {
    if (!m.image?.startsWith("photos/"))
      throw Error("Original must be local: " + p.id);
    const file = path.resolve(base, decodeURIComponent(m.image));
    if (!file.startsWith(base + path.sep)) throw Error("Invalid photo path");
    const b = await fs.readFile(file),
      digest = crypto.createHash("sha256").update(b).digest("hex");
    if (digest !== m.sha256 || b.length !== m.bytes)
      throw Error("Original integrity failure: " + m.image);
    if (hashes.has(digest)) throw Error("Duplicate original: " + m.image);
    hashes.add(digest);
    seen.add(m.file);
    verified++;
  }
}
if (verifyOnly) {
  console.log(
    JSON.stringify(
      {
        places: places.length,
        verified,
        complete: places.filter((p) => p.media.length >= 3).length,
        missing: places.filter((p) => p.media.length < 3).map((p) => p.id),
      },
      null,
      2,
    ),
  );
  process.exit(0);
}
const aliases = {
  lofoten: "Lofoten",
  fuji: "Lake Kawaguchi Mount Fuji",
  "patagonia-fitz": "Fitz Roy",
  "petra-desert": "Petra landscape",
  yili: "Ili grassland",
  pinghai: "Pingtan Island coast",
  daoxiang: "Yading",
  iyjen: "Ijen",
  "ice-aurora": "Thingvellir aurora",
  "greece-zante": "Zakynthos Blue Caves",
  "twelve-apostles": "Twelve Apostles Victoria",
  "glacier-us": "Glacier National Park Montana",
  "swiss-olar": "Oeschinensee",
  "hawaii-napali": "Na Pali Coast",
  palawan: "Puerto Princesa Underground River",
  wanaka: "Lake Wanaka",
  lençois: "Lençóis Maranhenses",
};

const landmark = {
  lofoten: "Reine Hamnøy fjord",
  godafoss: "waterfall horseshoe",
  torres: "Cuernos del Paine Lake Pehoé",
  sossusvlei: "Deadvlei dunes",
  moraine: "Ten Peaks turquoise",
  milford: "Mitre Peak fjord",
  uyuni: "reflection salt flats",
  bled: "lake island mountains",
  zhangjiajie: "Wulingyuan sandstone pillars",
  fuji: "Kawaguchiko lake Mount Fuji",
  dolomites: "Tre Cime di Lavaredo peaks",
  faroe: "Gásadalur Múlafossur",
  "patagonia-fitz": "Fitz Roy Laguna de los Tres",
  iguazu: "Devils Throat waterfall",
  lençois: "dunes lagoons",
  atacama: "Valle de la Luna",
  vinicunca: "Rainbow Mountain",
  galapagos: "landscape coast",
  "wadi-rum": "sandstone desert mountains",
  victoria: "waterfall gorge",
  kilimanjaro: "snow summit",
  ngorongoro: "crater panorama",
  tsingy: "limestone pinnacles",
  seychelles: "Anse Source d Argent granite",
  jeju: "Seongsan Ilchulbong crater",
  huangshan: "granite pine cloud sea",
  daoxiang: "Yading snow mountains lake",
  yulong: "Jade Dragon Snow Mountain",
  kanas: "Kanas lake autumn",
  komodo: "Padar Island panorama",
  bromo: "Bromo Tengger Semeru sunrise",
  iyjen: "crater lake",
  chocolate: "Chocolate Hills panorama",
  ladakh: "Pangong lake mountains",
  tekapo: "turquoise lake mountains",
  wanaka: "lake Wanaka tree",
  "great-barrier": "coral reef aerial",
  "twelve-apostles": "limestone sea stacks",
  cradle: "Dove Lake",
  whitehaven: "Hill Inlet aerial",
  "hawaii-napali": "Na Pali cliffs coast",
  yosemite: "Tunnel View El Capitan",
  yellowstone: "Grand Prismatic Spring aerial",
  antelope: "slot canyon sandstone",
  "grand-canyon": "Colorado canyon panorama",
  peyto: "Peyto Lake overlook",
  "swiss-zermatt": "Matterhorn Riffelsee",
  "swiss-olar": "Oeschinensee lake mountains",
  "norway-geiranger": "Geirangerfjord Seven Sisters",
  "ice-jokul": "icebergs glacier lagoon",
  "ice-skog": "waterfall rainbow",
  "scotland-glencoe": "Three Sisters mountains",
  "ireland-moher": "sea cliffs Atlantic",
  "portugal-azores": "Sete Cidades twin lakes",
  "greece-zante": "blue caves sea",
  "turkey-cappa": "fairy chimneys Göreme",
};
const nature = {
  coast: "coast ocean sea cliffs bay fjord island",
  mountain: "mountain peaks summit snow valley panorama",
  water: "waterfall cascade river",
  lake: "lake water reflection mountains",
  desert: "dune desert sandstone canyon",
  forest: "forest woodland trees valley",
  ice: "ice glacier snow iceberg",
  volcano: "volcano crater landscape",
  island: "island ocean bay coast",
};
const prior = "https://winter-earth-atlas-photos.vercel.app/";
const headers = {
  "User-Agent":
    "WinterEarthAtlas/2.0 (https://github.com/Capperrr/winter-birthday; licensed nature photo archive)",
};
let requests = 0,
  stop = false,
  bytes = 0;
const delay = (ms) => new Promise((r) => setTimeout(r, ms));
async function req(url, commons = true, limit = 2) {
  for (let i = 0; i < limit; i++) {
    if (commons && stop) throw Error("Wikimedia paused due to rate limit");
    try {
      if (commons) await delay(350);
      requests++;
      const r = await fetch(url, {
        headers,
        signal: AbortSignal.timeout(25000),
      });
      if (commons && (r.status === 429 || r.status === 503)) {
        const wait = Number(r.headers.get("retry-after")) || 15;
        if (wait > 60 || i === limit - 1) {
          stop = true;
          throw Error("rate limit " + r.status);
        }
        await delay(wait * 1000);
        continue;
      }
      if (!r.ok) throw Error("HTTP " + r.status);
      return r;
    } catch (e) {
      if ((commons && stop) || i === limit - 1) throw e;
      await delay(1200);
    }
  }
}
const clean = (s) =>
  String(s || "")
    .replace(/<[^>]*>/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/\s+/g, " ")
    .trim();
const meta = (x, k) => clean(x.extmetadata?.[k]?.value);
const norm = (s) =>
  s
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
const bad =
  /\b(map|flag|logo|diagram|coat of arms|locator|icon|illustration|painting|drawing|sign|poster|screenshot|portrait|stamp|satellite|selfie|collage|ai generated|bus|hotel|restaurant|airport|station|ticket|souvenir|museum|interior|parking|tourists|people|bridge|road sign|signboard|information board)\b/i;
let previous = new Map();
if (places.some((p) => (p.media || []).length < 3))
  try {
    const priorManifest = await (
      await req(prior + "photo-credits.json", false)
    ).json();
    previous = new Map(priorManifest.map((p) => [p.id, p.media]));
    console.log("PREVIOUS_ARCHIVE", previous.size);
  } catch (e) {
    console.log("PREVIOUS_ARCHIVE_UNAVAILABLE", String(e));
  }
async function search(q) {
  const u = new URL("https://commons.wikimedia.org/w/api.php");
  u.search = new URLSearchParams({
    action: "query",
    format: "json",
    formatversion: "2",
    generator: "search",
    gsrnamespace: "6",
    gsrlimit: "50",
    gsrsearch: q + " filetype:bitmap",
    prop: "imageinfo",
    iiprop: "url|size|mime|sha1|extmetadata",
    iiextmetadatafilter:
      "Artist|LicenseShortName|LicenseUrl|ImageDescription|Categories|ObjectName",
  });
  return (await (await req(u)).json()).query?.pages || [];
}
function candidates(p, pages, q, secondary = false) {
  const key = norm(q);
  const scenic =
    (nature[p.type] || "landscape panorama nature") +
    " landscape panorama scenic aerial sunrise sunset reflection";
  const specific = norm(landmark[p.id] || "")
    .split(" ")
    .filter((t) => t.length > 2);
  return pages
    .map((pg) => ({ pg, x: pg.imageinfo?.[0] }))
    .filter(({ pg, x }) => {
      if (
        !x ||
        x.mime !== "image/jpeg" ||
        x.width < 2000 ||
        x.height < 1050 ||
        x.width / x.height < 1.23 ||
        x.width / x.height > 3.5 ||
        x.size > 5000000 ||
        x.size < 150000 ||
        !x.sha1 ||
        seen.has(x.sha1) ||
        !x.url?.startsWith("https://upload.wikimedia.org/")
      )
        return false;
      const title = pg.title.replace(/^File:/, ""),
        desc = meta(x, "ImageDescription"),
        categories = meta(x, "Categories"),
        lic = meta(x, "LicenseShortName");
      if (
        !/^(CC BY(-SA)? [234]\.[05]|CC0|Public domain)$/i.test(lic) ||
        (!meta(x, "Artist") && !/^(CC0|Public domain)$/i.test(lic))
      )
        return false;
      const body = norm(title + " " + desc + " " + categories);
      return (
        !bad.test(title) &&
        (body.includes(key) ||
          (!secondary &&
            key
              .split(" ")
              .filter((w) => w.length > 3)
              .every((w) => body.includes(w))))
      );
    })
    .map((o) => {
      const t = norm(o.pg.title),
        d = norm(meta(o.x, "ImageDescription") + " " + meta(o.x, "Categories")),
        all = t + " " + d;
      let score =
        Math.min(6, o.x.width / 800) +
        Math.min(3, o.x.height / 1000) +
        (o.x.width / o.x.height >= 1.5 ? 2 : 0);
      if (t.includes(key)) score += 4;
      score += specific.reduce(
        (n, k) => n + (t.includes(k) ? 2.5 : all.includes(k) ? 0.8 : 0),
        0,
      );
      score += scenic.split(" ").filter((k) => t.includes(k)).length * 0.7;
      if (
        /featured pictures|featured picture|quality images|quality image|valued images|picture of the year/.test(
          d,
        )
      )
        score += 6;
      if (/panorama|sunrise|sunset|reflection|aerial|landscape/.test(t))
        score += 2;
      if (o.x.width >= 3000 && o.x.height >= 1600) score += 3;
      return { ...o, score };
    })
    .sort((a, b) => b.score - a.score);
}
async function save(p, folder, found, b, m, quality) {
  if (
    b.length < 85000 ||
    b.length > 5000000 ||
    b[0] !== 255 ||
    b[1] !== 216 ||
    b.at(-2) !== 255 ||
    b.at(-1) !== 217 ||
    bytes + b.length > 1500000000
  )
    return false;
  const digest = crypto.createHash("sha256").update(b).digest("hex");
  if (hashes.has(digest) || seen.has(m.file)) return false;
  const name = String(found.length + 1) + ".jpg";
  await fs.writeFile(path.join(folder, name), b);
  hashes.add(digest);
  seen.add(m.file);
  bytes += b.length;
  found.push({
    ...m,
    image: "photos/" + encodeURIComponent(p.id) + "/" + name,
    bytes: b.length,
    sha256: digest,
    quality,
  });
  return true;
}
for (const p of places) {
  const found = [...(p.media || [])];
  let error = "";
  if (found.length >= 3) {
    report.push({
      id: p.id,
      name: p.en,
      count: found.length,
      hd: found.filter((m) => m.width >= 1920 && m.height >= 1080).length,
      error,
    });
    continue;
  }
  const q = aliases[p.id] || p.en;
  const folder = path.join(base, "photos", p.id);
  await fs.mkdir(folder, { recursive: true });
  try {
    if (!stop) {
      const pages = await search('"' + q + '"');
      let cs = candidates(p, pages, q);
      if (cs.length < 5 && landmark[p.id]) {
        try {
          const tokens = landmark[p.id].split(" ").slice(0, 3).join(" ");
          const extra = await search('"' + q + '" ' + tokens);
          cs = [...cs, ...candidates(p, extra, q, true)].sort(
            (a, b) => b.score - a.score,
          );
        } catch (e) {
          error = String(e);
        }
      }
      const attempted = new Set();
      for (const { pg, x, score } of cs) {
        if (found.length === 3 || stop) break;
        if (attempted.has(x.sha1) || seen.has(x.sha1)) continue;
        attempted.add(x.sha1);
        try {
          const b = Buffer.from(await (await req(x.url)).arrayBuffer());
          if (b.length !== x.size) continue;
          const ok = await save(
            p,
            folder,
            found,
            b,
            {
              file: pg.title,
              source: x.descriptionurl,
              author: meta(x, "Artist") || "Public domain",
              license: meta(x, "LicenseShortName"),
              licenseUrl: meta(x, "LicenseUrl"),
              width: x.width,
              height: x.height,
              score,
            },
            "HD original",
          );
          if (ok) seen.add(x.sha1);
        } catch (e) {
          error = String(e);
        }
      }
    }
  } catch (e) {
    error = String(e);
  }
  for (const m of previous.get(p.id) || []) {
    if (found.length === 3) break;
    if (seen.has(m.file) || !m.image?.startsWith("photos/")) continue;
    try {
      const b = Buffer.from(
        await (await req(new URL(m.image, prior), false)).arrayBuffer(),
      );
      await save(
        p,
        folder,
        found,
        b,
        m,
        "previous original; resolution may be lower",
      );
    } catch (e) {
      error = String(e);
    }
  }
  p.media = found;
  report.push({
    id: p.id,
    name: p.en,
    count: found.length,
    hd: found.filter((m) => m.quality === "HD original").length,
    error,
  });
  console.log("PLACE", p.id, found.length, report.at(-1).hd, error);
}
const total = places.reduce((a, p) => a + p.media.length, 0),
  hd = report.reduce((a, p) => a + p.hd, 0);
const result = {
  places: places.length,
  photos: total,
  hd,
  complete: report.filter((r) => r.count === 3).length,
  requests,
  bytes,
  missing: report.filter((r) => r.count < 3),
  visualReview:
    "Automatic landmark, landscape, Commons metadata and resolution ranking; not individually visually reviewed",
  details: report,
};
await fs.writeFile(dataPath, JSON.stringify(places, null, 2));
const priorReport = JSON.parse(
  await fs
    .readFile(path.join(base, "photo-report.json"), "utf8")
    .catch(() => "{}"),
);
await fs.writeFile(
  path.join(base, "photo-report.json"),
  JSON.stringify(
    {
      ...priorReport,
      ...result,
      originalBytes: places.reduce(
        (a, p) => a + p.media.reduce((b, m) => b + m.bytes, 0),
        0,
      ),
      visualReview: priorReport.visualReview || result.visualReview,
    },
    null,
    2,
  ),
);
await fs.writeFile(
  path.join(base, "photo-credits.json"),
  JSON.stringify(
    places.map((p) => ({ id: p.id, media: p.media })),
    null,
    2,
  ),
);
console.log(
  "PHOTO_REPORT",
  JSON.stringify({
    total,
    hd,
    complete: result.complete,
    bytes,
    requests,
    retained: verified,
  }),
);
