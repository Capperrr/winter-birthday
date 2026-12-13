import { createGlobeRenderer } from "./globe-renderer.js";
import { bindGlobeGestures } from "./globe-input.js";
export async function createOurWorld(
  root,
  { places, asset, onExit = () => {}, onLocationChange = () => {} },
) {
  const motionQuery = matchMedia("(prefers-reduced-motion: reduce)");
  const P = places,
    $ = (id) => root.getElementById(id),
    rad = Math.PI / 180,
    clamp = (v, a, b) => Math.max(a, Math.min(b, v)),
    pad = (i) => String(i + 1).padStart(3, "0"),
    reduce = motionQuery.matches,
    esc = (s) =>
      String(s ?? "").replace(
        /[&<>"']/g,
        (c) =>
          ({
            "&": "&amp;",
            "<": "&lt;",
            ">": "&gt;",
            '"': "&quot;",
            "'": "&#39;",
          })[c],
      );
  let index = 0,
    activePhoto = 0,
    filter = "all",
    wish = [];
  try {
    wish = JSON.parse(localStorage.getItem("winter-atlas-wish") || "[]");
    if (!Array.isArray(wish)) wish = [];
  } catch {}
  const types = {
    coast: ["海岸 / 海洋", "COAST / OCEAN"],
    water: ["瀑布", "WATER / FALLS"],
    mountain: ["群山", "MOUNTAINS"],
    lake: ["湖泊", "LAKES"],
    desert: ["荒漠", "DESERT"],
    forest: ["森林", "FOREST"],
    ice: ["冰雪", "ICE"],
  };
  let currentLon = 13.61 * rad,
    currentLat = 68.1 * rad,
    targetLon = currentLon,
    targetLat = currentLat,
    zoom = 1,
    zoomTarget = 1;
  const globe = $("globe");
  const renderer = await createGlobeRenderer(
    globe,
    asset("assets/earth-map.webp"),
  );
  let dirty = true,
    drag = null,
    isActive = false,
    frameId = 0,
    lastFrame = 0,
    lastInput = performance.now(),
    velocityLon = 0,
    velocityLat = 0,
    lastPointer = null;
  const pointers = new Map();
  let pinch = null,
    frameTimes = [];
  const sphereR = 0.405;
  const coords = (p) =>
    `${Math.abs(p.lat).toFixed(3)}°${p.lat >= 0 ? "N" : "S"}  /  ${Math.abs(p.lon).toFixed(3)}°${p.lon >= 0 ? "E" : "W"}`;
  function project(p) {
    const a = p.lat * rad,
      b = p.lon * rad - currentLon,
      cl = Math.cos(currentLat),
      sl = Math.sin(currentLat);
    return {
      x: Math.cos(a) * Math.sin(b),
      y: cl * Math.sin(a) - sl * Math.cos(a) * Math.cos(b),
      z: sl * Math.sin(a) + cl * Math.cos(a) * Math.cos(b),
    };
  }
  const pinEls = new Map();
  function pins() {
    const seen = P.map((p, i) => ({ p, i, v: project(p) }))
        .filter((x) => x.v.z > 0.15)
        .sort((a, b) => (b.i === index) - (a.i === index) || b.v.z - a.v.z)
        .slice(0, 23),
      keep = new Set(seen.map((x) => x.i));
    for (const [i, e] of pinEls)
      if (!keep.has(i)) {
        // Keep the active touch's DOM target attached until the finger releases.
        if (pointers.size) { e.style.visibility = 'hidden'; continue; }
        e.remove();
        pinEls.delete(i);
      }
    for (const { p, i, v } of seen) {
      let e = pinEls.get(i);
      if (!e) {
        e = document.createElement("button");
        e.className = "pin";
        e.setAttribute("aria-label", p.name);
        e.dataset.label = p.en;
        e.onclick = () => arrive(i);
        $("pins").append(e);
        pinEls.set(i, e);
      }
      e.classList.toggle("active", i === index);
      e.style.visibility = '';
      e.style.left = 50 + v.x * sphereR * zoom * 100 + "%";
      e.style.top = 50 - v.y * sphereR * zoom * 100 + "%";
      e.style.opacity = i === index ? "1" : String(0.4 + 0.6 * v.z);
    }
  }
  function render() {
    renderer.render({ lon: currentLon, lat: currentLat, zoom });
    globe.style.clipPath = `circle(${(sphereR * zoom + 0.012) * 100}% at 50% 50%)`;
    pins();
  }
  function resize() {
    renderer.resize();
    dirty = true;
    wake();
  }
  const resizeObserver = new ResizeObserver(resize);
  resizeObserver.observe($("instrument"));
  function sheetsOpen() {
    return ["index", "destination", "paint", "export-panel"].some(
      (id) => !$(id).hidden,
    );
  }
  function syncRunning() {
    root.host.toggleAttribute("data-sheet-open", sheetsOpen());
    if (!isActive || document.hidden || sheetsOpen()) {
      cancelAnimationFrame(frameId);
      frameId = 0;
      return;
    }
    wake();
  }
  function wake() {
    if (!frameId && isActive && !document.hidden && !sheetsOpen()) {
      lastFrame = 0;
      frameId = requestAnimationFrame(tick);
    }
  }
  function tick(t) {
    frameId = 0;
    if (!isActive || document.hidden || sheetsOpen()) return;
    const dt = Math.min(0.05, (t - (lastFrame || t - 16)) / 1000);
    lastFrame = t;
    const reduced = motionQuery.matches;
    if (!drag && !pinch) {
      targetLon += velocityLon * dt;
      targetLat = clamp(targetLat + velocityLat * dt, -1.49, 1.49);
      velocityLon *= Math.exp(-dt * 4.8);
      velocityLat *= Math.exp(-dt * 4.8);
    }
    if (
      !reduced &&
      renderer.diagnostics().engine === "webgl" &&
      !drag &&
      !pinch &&
      t - lastInput > 6000
    ) {
      targetLon += dt * 0.0014;
      dirty = true;
    }
    const alpha = reduced ? 1 : 1 - Math.exp(-dt * (drag || pinch ? 26 : 10));
    const dl = targetLon - currentLon,
      da = targetLat - currentLat,
      dz = zoomTarget - zoom;
    const moving =
      Math.abs(dl) + Math.abs(da) + Math.abs(dz) > 0.00003 ||
      Math.abs(velocityLon) + Math.abs(velocityLat) > 0.0001;
    currentLon += dl * alpha;
    currentLat += da * alpha;
    zoom += dz * alpha;
    if (dirty || moving) {
      render();
      dirty = false;
    }
    frameTimes.push(t);
    frameTimes = frameTimes.filter((n) => t - n < 1000);
    if (!reduced || moving) frameId = requestAnimationFrame(tick);
  }
  // The index can scrub past 100 places in a single gesture. Fetch just the
  // selected print once the dial settles, and defer full photos until arrival.
  let printTimer;
  const fieldPrint = $("atlas-print"), fieldPhoto = $("place-field-photo");
  function previewPrint(p) {
    clearTimeout(printTimer);
    const image = p.media[0];
    fieldPrint.setAttribute("aria-label", "看" + p.name + "的风景");
    if (image && fieldPhoto.src === image.thumbnail && fieldPhoto.naturalWidth) {
      fieldPrint.dataset.state = "ready";
      return;
    }
    fieldPrint.dataset.state = "loading";
    $("field-credit").textContent = p.name;
    if (!isActive || !image) return;
    printTimer = setTimeout(() => {
      fieldPhoto.onload = () => {
        if (P[index] !== p || fieldPhoto.src !== image.thumbnail) return;
        fieldPrint.dataset.state = "ready";
        $("field-credit").textContent = [image.author, image.license].filter(Boolean).join("  ·  ");
      };
      fieldPhoto.onerror = () => { fieldPrint.dataset.state = "missing"; };
      fieldPhoto.src = image.thumbnail;
    }, 105);
  }
  function select(i, animate = true) {
    index = (i + P.length) % P.length;
    const p = P[index];
    targetLon =
      currentLon +
      ((((p.lon * rad - currentLon + Math.PI * 3) % (Math.PI * 2)) +
        Math.PI * 2) %
        (Math.PI * 2)) -
      Math.PI;
    targetLat = p.lat * rad;
    zoomTarget = 1;
    velocityLon = velocityLat = 0;
    lastInput = performance.now();
    dirty = true;
    wake();
    previewPrint(p);
    $("num").textContent = pad(index);
    $("place-en").textContent = p.en;
    $("place-cn").textContent = p.name;
    $("location").textContent = p.country + " · " + p.region;
    $("type").textContent = types[p.type]?.[1] || "EARTH";
    $("coords").textContent = coords(p);
    $("dial").value = index;
    $("dial-num").textContent = pad(index) + "/100";
    if (animate && !reduce) {
      $("chapter").classList.remove("fade");
      void $("chapter").offsetWidth;
      $("chapter").classList.add("fade");
    }
  }
  function centroid() {
    const pts = [...pointers.values()];
    return {
      x: (pts[0].x + pts[1].x) / 2,
      y: (pts[0].y + pts[1].y) / 2,
      distance: Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y),
    };
  }
  function beginDrag(e) {
    if (!isActive) return;
    lastInput = performance.now();
    velocityLon = velocityLat = 0;
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointers.size === 1) {
      drag = { x: e.clientX, y: e.clientY, lon: targetLon, lat: targetLat };
      lastPointer = { x: e.clientX, y: e.clientY, t: performance.now() };
    } else if (pointers.size === 2) {
      pinch = {
        ...centroid(),
        zoom: zoomTarget,
        lon: targetLon,
        lat: targetLat,
      };
      drag = null;
      lastPointer = null;
    }
    wake();
  }
  function moveDrag(e) {
    if (!pointers.has(e.pointerId)) return;
    const now = performance.now(),
      w = globe.clientWidth;
    lastInput = now;
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pinch && pointers.size >= 2) {
      const next = centroid();
      zoomTarget = clamp(
        (pinch.zoom * next.distance) / Math.max(1, pinch.distance),
        0.7,
        1.5,
      );
      targetLon = pinch.lon - ((next.x - pinch.x) / w) * 3;
      targetLat = clamp(
        pinch.lat + ((next.y - pinch.y) / w) * 2.6,
        -1.49,
        1.49,
      );
    } else if (drag) {
      targetLon = drag.lon - ((e.clientX - drag.x) / w) * 4;
      targetLat = clamp(drag.lat + ((e.clientY - drag.y) / w) * 3, -1.49, 1.49);
      if (lastPointer) {
        const dt = Math.max(0.008, (now - lastPointer.t) / 1000);
        velocityLon = clamp(
          ((-(e.clientX - lastPointer.x) / w) * 4) / dt,
          -2.2,
          2.2,
        );
        velocityLat = clamp(
          (((e.clientY - lastPointer.y) / w) * 3) / dt,
          -1.2,
          1.2,
        );
      }
      lastPointer = { x: e.clientX, y: e.clientY, t: now };
    }
    dirty = true;
    wake();
  }
  function release(e) {
    if (!pointers.has(e.pointerId)) return;
    pointers.delete(e.pointerId);
    if (pointers.size === 1) {
      const [id, p] = [...pointers][0];
      drag = { x: p.x, y: p.y, lon: targetLon, lat: targetLat };
      lastPointer = { ...p, t: performance.now() };
    } else drag = null;
    pinch = null;
    if (e.type !== "pointerup") velocityLon = velocityLat = 0;
    lastInput = performance.now();
    dirty = true;
    wake();
  }
  const input = bindGlobeGestures($("instrument"), {
    enabled: () => isActive && !sheetsOpen(), start:beginDrag, move:moveDrag, end:release
  });
  $("instrument").addEventListener(
    "wheel",
    (e) => {
      if (!isActive) return;
      e.preventDefault();
      zoomTarget = clamp(zoomTarget - e.deltaY * 0.001, 0.7, 1.5);
      lastInput = performance.now();
      dirty = true;
      wake();
    },
    { passive: false },
  );
  $("zoomin").onclick = () => {
    zoomTarget = clamp(zoomTarget + 0.14, 0.7, 1.5);
    lastInput = performance.now();
    dirty = true;
    wake();
  };
  $("zoomout").onclick = () => {
    zoomTarget = clamp(zoomTarget - 0.14, 0.7, 1.5);
    lastInput = performance.now();
    dirty = true;
    wake();
  };
  $("recenter").onclick = () => select(index, false);
  $("prev").onclick = () => select(index - 1);
  $("next").onclick = () => select(index + 1);
  $("random").onclick = () =>
    select(index + 1 + Math.floor(Math.random() * (P.length - 1)));
  $("dial").oninput = (e) => select(+e.target.value, false);
  function overlay(id, on) {
    $(id).hidden = !on;
    syncRunning();
    if (on) $(id).scrollTop = 0;
  }
  const fs = [
    ["all", "全部"],
    ...Object.entries(types).map(([k, v]) => [k, v[0]]),
    ["wish", "收藏"],
  ];
  $("filters").innerHTML = fs
    .map(([k, v]) => `<button data-filter="${k}">${v}</button>`)
    .join("");
  function list() {
    const normalize = (s) =>
      s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
    const q = normalize($("search").value.trim());
    const results = P.map((p, i) => ({ p, i })).filter(
      ({ p }) =>
        (filter === "all" ||
          (filter === "wish" ? wish.includes(p.id) : p.type === filter)) &&
        (!q ||
          normalize(
            [p.name, p.en, p.country, p.countryEn, p.region].join(" "),
          ).includes(q)),
    );
    $("result").textContent = `${results.length} / 100 DESTINATIONS`;
    $("filters")
      .querySelectorAll("button")
      .forEach((b) =>
        b.classList.toggle("active", b.dataset.filter === filter),
      );
    $("list").innerHTML = results
      .map(
        ({ p, i }) =>
          `<button class="index-row" data-i="${i}"><span class="mono">${pad(i)}</span><div><strong>${esc(p.en)}</strong><small>${esc(p.name)}</small></div><div><small>${esc(p.country + " · " + p.region)}</small></div><span class="arrow">↗</span></button>`,
      )
      .join("");
  }
  function openIndex(f) {
    filter = f;
    $("search").value = "";
    list();
    overlay("index", true);
  }
  $("index-open").onclick = () => openIndex("all");
  $("wish-index").onclick = () => openIndex("wish");
  $("index-close").onclick = () => overlay("index", false);
  $("filters").onclick = (e) => {
    if (e.target.dataset.filter) {
      filter = e.target.dataset.filter;
      list();
    }
  };
  $("search").oninput = list;
  $("list").onclick = (e) => {
    const b = e.target.closest("[data-i]");
    if (b) {
      overlay("index", false);
      arrive(+b.dataset.i);
    }
  };
  let flying = false,
    flightToken = 0;
  const wait = (ms) => new Promise((r) => setTimeout(r, reduce ? 0 : ms));
  async function arrive(i) {
    if (flying) return;
    flying = true;
    const ticket = ++flightToken;
    select(i);
    $("field").classList.add("flying");
    $("flight-text").textContent = P[index].en;
    await wait(450);
    if (ticket !== flightToken || !isActive) return;
    $("flight").classList.remove("exit");
    $("flight").classList.add("on");
    await wait(550);
    if (ticket !== flightToken || !isActive) return;
    openDest();
    $("flight").classList.remove("on");
    $("flight").classList.add("exit");
    $("field").classList.remove("flying");
    await wait(550);
    if (ticket !== flightToken) return;
    $("flight").classList.remove("exit");
    flying = false;
  }
  fieldPrint.onclick = $("enter").onclick = () => arrive(index);
  function openDest() {
    const p = P[index];
    $("dest-index").textContent = `FIELD / ${pad(index)} OF 100`;
    $("hero-num").textContent = pad(index);
    $("hero-kind").textContent = types[p.type]?.[1] || "EARTH";
    $("hero-en").textContent = p.en;
    $("hero-cn").textContent = p.name;
    $("hero-location").textContent = p.country + " · " + p.region;
    $("map-art").replaceChildren();
    $("dest-subtitle").textContent = p.subtitle;
    $("dest-copy").textContent = p.description || p.story;
    $("geo-facts").innerHTML = [
      ["COUNTRY / 国家", p.country],
      ["REGION / 具体位置", p.region],
      ["COORDINATES / 参考坐标", coords(p)],
      ["LANDSCAPE / 景观类型", types[p.type]?.[0] || "自然"],
    ]
      .map(([k, v]) => `<div><span class="mono">${k}</span>${esc(v)}</div>`)
      .join("");
    $("next-name").textContent = P[(index + 1) % P.length].en;
    activePhoto = 0;
    photo();
    updateWish();
    overlay("destination", true);
    onLocationChange(p.id);
  }
  function updateWish() {
    $("wish-count").textContent = wish.length;
    $("save-wish").textContent = wish.includes(P[index].id)
      ? "♥ 已收藏"
      : "♡ 想去";
  }
  $("save-wish").onclick = () => {
    let id = P[index].id;
    wish = wish.includes(id) ? wish.filter((x) => x !== id) : [...wish, id];
    try {
      localStorage.setItem("winter-atlas-wish", JSON.stringify(wish));
    } catch {}
    updateWish();
  };
  function photo() {
    const p = P[index],
      m = p.media?.[activePhoto],
      n = p.media?.length || 0,
      img = $("photo");
    img.hidden = true;
    $("draw").disabled = true;
    $("hero").classList.remove("has-photo");
    $("photo-state").textContent = n
      ? "PHOTO / LOADING"
      : "GEOGRAPHIC STUDY / 非实景";
    $("photo-count").textContent = n ? `${activePhoto + 1}/${n}` : "0/0";
    $("photo-prev").disabled = $("photo-next").disabled = n < 2;
    $("view-original").disabled = true;
    $("credit").textContent = "";
    $("asset-note").textContent = n
      ? "摄影作品按景点保存在本地，原图与许可信息可查阅。"
      : "当前为离线设计预览，真实照片尚未采集；此站暂未取得可靠实景照片，摄影明信片不可用。";
    img.onload = () => {
      if (!m) return;
      img.hidden = false;
      $("hero").classList.add("has-photo");
      $("photo-state").textContent =
        "PHOTO / " +
        String(activePhoto + 1).padStart(2, "0") +
        " · " +
        (m.width || img.naturalWidth) +
        " × " +
        (m.height || img.naturalHeight);
      $("view-original").disabled = false;
      $("draw").disabled = false;
      $("credit").textContent = [m.author, m.license]
        .filter(Boolean)
        .join(" · ");
      if (m.source) {
        const a = document.createElement("a");
        a.href = m.source;
        a.target = "_blank";
        a.rel = "noopener noreferrer";
        a.textContent = " / 来源";
        $("credit").append(a);
      }
    };
    img.onerror = () => {
      $("photo-state").textContent = "PHOTO UNAVAILABLE";
      $("asset-note").textContent =
        "这张照片暂时没有载入，可以切换另一张或打开原图。";
      $("view-original").disabled = !m?.image;
      img.hidden = true;
    };
    if (m?.image) {
      img.alt = p.name + " · 摄影 " + (activePhoto + 1);
      img.src = m.preview || m.image;
    } else img.removeAttribute("src");
  }
  $("photo-prev").onclick = () => {
    const n = P[index].media.length;
    activePhoto = (activePhoto + n - 1) % n;
    photo();
  };
  $("photo-next").onclick = () => {
    activePhoto = (activePhoto + 1) % P[index].media.length;
    photo();
  };
  $("view-original").onclick = () => {
    const m = P[index].media[activePhoto];
    if (m?.image) window.open(m.image, "_blank", "noopener");
  };
  let swipe = null;
  $("hero").addEventListener(
    "touchstart",
    (e) => (swipe = e.touches[0].clientX),
    { passive: true },
  );
  $("hero").addEventListener(
    "touchend",
    (e) => {
      if (swipe === null) return;
      let d = e.changedTouches[0].clientX - swipe;
      swipe = null;
      if (Math.abs(d) > 55 && P[index].media.length > 1)
        $(d < 0 ? "photo-next" : "photo-prev").click();
    },
    { passive: true },
  );
  $("dest-close").onclick = () => {
    overlay("destination", false);
    onLocationChange(null);
  };
  $("dest-next").onclick = () => arrive(index + 1);
  const paper = $("paper"),
    pc = paper.getContext("2d");
  let side = "front",
    drafts = new Map(),
    draft = null,
    cardImage = null,
    cardToken = 0;
  const photoCache = new Map();
  let exportUrl = "",
    exportFile = null;
  try {
    const data = JSON.parse(
      localStorage.getItem("winter-atlas-postcards-v1") || "[]",
    );
    if (Array.isArray(data)) drafts = new Map(data.slice(0, 100));
  } catch {}
  function saveDraft() {
    try {
      localStorage.setItem(
        "winter-atlas-postcards-v1",
        JSON.stringify([...drafts]),
      );
    } catch {}
  }
  function newDraft() {
    return {
      photo: activePhoto,
      message: "想把这片风景寄给你。\n愿我们有一天一起抵达。",
      recipient: "Winter",
      from: "Gwen",
      address: "",
    };
  }
  function line(c, x1, y1, x2, y2, color = "#b7b4a9", w = 1) {
    c.strokeStyle = color;
    c.lineWidth = w;
    c.beginPath();
    c.moveTo(x1, y1);
    c.lineTo(x2, y2);
    c.stroke();
  }
  function circle(c, x, y, r, color) {
    c.fillStyle = color;
    c.beginPath();
    c.arc(x, y, r, 0, Math.PI * 2);
    c.fill();
  }
  function type(
    c,
    t,
    x,
    y,
    size = 20,
    color = "#26362f",
    font = "Arial",
    max = 1100,
  ) {
    c.fillStyle = color;
    c.font = `${size}px ${font}`;
    c.fillText(t, x, y, max);
  }
  function wrapped(c, t, x, y, max, step, limit = 8) {
    let rows = 0;
    for (const para of t.split("\n")) {
      let row = "";
      for (const ch of para) {
        if (c.measureText(row + ch).width > max && row) {
          c.fillText(row, x, y);
          y += step;
          rows++;
          row = "";
          if (rows >= limit) return;
        }
        row += ch;
      }
      c.fillText(row, x, y);
      y += step;
      rows++;
      if (rows >= limit) return;
    }
  }
  function cover(c, img, x, y, w, h) {
    const r = Math.max(w / img.naturalWidth, h / img.naturalHeight),
      sw = w / r,
      sh = h / r;
    c.drawImage(
      img,
      (img.naturalWidth - sw) / 2,
      (img.naturalHeight - sh) / 2,
      sw,
      sh,
      x,
      y,
      w,
      h,
    );
  }
  function media() {
    return P[index].media?.[draft?.photo || 0];
  }
  function creditText(m) {
    return m ? [m.author, m.license].filter(Boolean).join(" / ") : "";
  }
  function fitText(c, t, x, y, size, max, color = "#252926", font = "Arial") {
    while (size > 13) {
      c.font = size + "px " + font;
      if (c.measureText(t).width <= max) break;
      size -= 2;
    }
    type(c, t, x, y, size, color, font, max);
  }
  function imprint(c, m, x, y, w) {
    if (!m) return;
    fitText(c, "PHOTO: " + creditText(m), x, y, 14, w, "#6c706b");
  }
  function front(c) {
    const p = P[index],
      m = media();
    c.fillStyle = "#f9f8f3";
    c.fillRect(0, 0, 1200, 720);
    if (cardImage) cover(c, cardImage, 28, 28, 1144, 540);
    else {
      c.fillStyle = "#e8e8e4";
      c.fillRect(28, 28, 1144, 540);
      type(c, "正在载入当地摄影…", 42, 305, 24, "#656760");
    }
    type(c, "W I N T E R  /  E A R T H  &  U S", 32, 593, 13, "#696d67");
    fitText(c, p.en, 28, 646, 52, 895, "#252926", "Georgia");
    fitText(
      c,
      p.name + " · " + p.country + " · " + p.region,
      32,
      677,
      18,
      890,
      "#535951",
    );
    type(c, "POSTCARD / " + pad(index), 1168 - 179, 594, 13, "#696d67");
    type(c, coords(p), 942, 645, 15, "#535951", "Arial", 228);
    imprint(c, m, 32, 705, 1125);
  }
  function back(c) {
    const p = P[index],
      m = media(),
      ink = "#343935";
    c.fillStyle = "#fbf9f2";
    c.fillRect(0, 0, 1200, 720);
    type(c, "POST CARD", 48, 83, 45, ink, "Georgia");
    type(c, "A LITTLE PIECE OF EARTH, SENT WITH LOVE.", 50, 114, 14, ink);
    line(c, 600, 160, 600, 640, "#c5c4b8", 1.5);
    fitText(
      c,
      "DEAR " + (draft.recipient || "Winter").toUpperCase() + ",",
      48,
      197,
      21,
      510,
      ink,
    );
    c.fillStyle = ink;
    c.font = "28px Arial";
    wrapped(c, draft.message, 48, 253, 510, 44, 7);
    fitText(c, "With love, " + draft.from, 48, 625, 25, 510, ink, "Georgia");
    const sx = 1004,
      sy = 47;
    c.fillStyle = "#e0ded3";
    c.fillRect(sx, sy, 145, 174);
    for (let j = 0; j < 11; j++) {
      circle(c, sx + j * 14, sy, 5, "#fbf9f2");
      circle(c, sx + j * 14, sy + 174, 5, "#fbf9f2");
    }
    for (let j = 0; j < 12; j++) {
      circle(c, sx, sy + j * 15, 5, "#fbf9f2");
      circle(c, sx + 145, sy + j * 15, 5, "#fbf9f2");
    }
    if (cardImage) cover(c, cardImage, sx + 8, sy + 8, 129, 132);
    type(c, "EARTH · " + pad(index), sx + 9, sy + 159, 13, ink);
    c.strokeStyle = "#6e756d";
    c.lineWidth = 1.5;
    for (const r of [61, 53]) {
      c.beginPath();
      c.arc(925, 165, r, 0, Math.PI * 2);
      c.stroke();
    }
    type(c, "OUR WORLD", 880, 160, 13, ink);
    type(c, p.countryEn.toUpperCase(), 873, 181, 12, ink, "Arial", 105);
    for (let j = 0; j < 4; j++)
      line(c, 985, 146 + j * 10, 1120, 146 + j * 10, "#6e756d");
    type(c, "TO / 收件人", 638, 306, 15, ink);
    fitText(c, draft.recipient, 638, 354, 38, 500, ink, "Georgia");
    for (let j = 0; j < 3; j++)
      line(c, 638, 390 + j * 56, 1140, 390 + j * 56, "#b9b8ae");
    c.fillStyle = ink;
    c.font = "20px Arial";
    wrapped(c, draft.address || "", 638, 383, 495, 56, 3);
    fitText(c, "FROM " + p.countryEn.toUpperCase(), 638, 580, 17, 505, ink);
    fitText(c, p.region, 638, 605, 17, 505, ink);
    type(c, coords(p), 638, 632, 16, ink);
    line(c, 48, 657, 1152, 657, "#d3d0c4");
    imprint(c, m, 48, 677, 1050);
    fitText(
      c,
      (m?.source || "") + "  " + (m?.licenseUrl || ""),
      48,
      695,
      12,
      1100,
      "#6c706b",
    );
    type(c, "WINTER / PRIVATE POSTAL COLLECTION", 48, 711, 11, ink);
    type(c, new Date().toLocaleDateString("en-GB"), 1000, 711, 11, ink);
  }
  function renderCard() {
    pc.setTransform(2, 0, 0, 2, 0, 0);
    side === "front" ? front(pc) : back(pc);
    $("front-tab").classList.toggle("chosen", side === "front");
    $("back-tab").classList.toggle("chosen", side === "back");
    $("front-tab").setAttribute("aria-pressed", String(side === "front"));
    $("back-tab").setAttribute("aria-pressed", String(side === "back"));
    $("front-controls").hidden = side !== "front";
    $("back-controls").hidden = side !== "back";
    $("export").disabled = $("export-both").disabled = !cardImage;
  }
  function flip(s) {
    if (side === s) return;
    side = s;
    renderCard();
    if (!reduce)
      paper.animate(
        [
          {
            transform: "perspective(1400px) rotateY(-12deg) scale(.985)",
            opacity: 0.5,
          },
          { transform: "none", opacity: 1 },
        ],
        { duration: 420, easing: "cubic-bezier(.2,.7,.2,1)" },
      );
  }

  async function loadCardPhoto(i) {
    const p = P[index],
      m = p.media[i];
    if (!m) return;
    draft.photo = i;
    saveDraft();
    cardImage = null;
    const token = ++cardToken;
    const opts = $("photo-options");
    opts.innerHTML = "";
    p.media.forEach((item, j) => {
      const b = document.createElement("button");
      b.className = j === i ? "chosen" : "";
      b.setAttribute("aria-pressed", String(j === i));
      const im = document.createElement("img");
      im.src = item.thumbnail || item.preview || item.image;
      im.loading = "lazy";
      im.decoding = "async";
      im.alt = p.name + " 摄影 " + (j + 1);
      b.append(im, document.createTextNode("风景 " + (j + 1)));
      b.onclick = () => loadCardPhoto(j);
      opts.append(b);
    });
    $("post-resolution").textContent = "载入原始摄影";
    const cr = $("post-credit");
    cr.textContent = creditText(m) + " ";
    if (m.source) {
      const a = document.createElement("a");
      a.href = m.source;
      a.target = "_blank";
      a.rel = "noopener noreferrer";
      a.textContent = "摄影来源与许可";
      cr.append(a);
    }
    renderCard();
    try {
      let im = photoCache.get(m.image);
      if (!im) {
        im = new Image();
        await new Promise((resolve, reject) => {
          im.onload = resolve;
          im.onerror = reject;
          im.src = m.print || m.preview || m.image;
        });
        photoCache.clear();
        photoCache.set(m.image, im);
      }
      if (token !== cardToken) return;
      cardImage = im;
      $("post-resolution").textContent =
        m.width + " × " + m.height + " px 原图 · 高清实景摄影";
      renderCard();
    } catch {
      if (token === cardToken)
        $("post-resolution").textContent = "照片未能载入，请选择其他摄影";
    }
  }
  $("draw").onclick = () => {
    const p = P[index];
    if (!p.media?.length) return;
    draft = drafts.get(p.id) || newDraft();
    drafts.set(p.id, draft);
    side = "front";
    $("paint-title").textContent = p.en;
    $("post-place").textContent = p.name + " · " + p.country;
    $("post-message").value = draft.message;
    $("post-to").value = draft.recipient;
    $("post-from").value = draft.from;
    $("post-address").value = draft.address || "";
    overlay("paint", true);
    loadCardPhoto(Math.min(draft.photo, p.media.length - 1));
  };
  $("paint-close").onclick = () => {
    ++cardToken;
    overlay("paint", false);
  };
  $("front-tab").onclick = () => flip("front");
  $("back-tab").onclick = () => flip("back");
  [
    ["post-message", "message"],
    ["post-to", "recipient"],
    ["post-from", "from"],
    ["post-address", "address"],
  ].forEach(
    ([id, k]) =>
      ($(id).oninput = (e) => {
        draft[k] = e.target.value;
        saveDraft();
        renderCard();
      }),
  );
  function downloadCard(which) {
    if (!cardImage) return;
    const c = document.createElement("canvas");
    c.width = 2400;
    c.height = which === "both" ? 2928 : 1440;
    const x = c.getContext("2d");
    x.scale(2, 2);
    if (which === "both") {
      x.fillStyle = "#dededb";
      x.fillRect(0, 0, 1200, 1464);
      front(x);
      x.save();
      x.translate(0, 744);
      back(x);
      x.restore();
    } else (which === "front" ? front : back)(x);
    c.toBlob((b) => {
      if (!b) return;
      const name = "WINTER-" + P[index].id + "-" + which + ".png";
      exportFile = new File([b], name, { type: "image/png" });
      if (exportUrl) URL.revokeObjectURL(exportUrl);
      exportUrl = URL.createObjectURL(b);
      $("export-preview").src = exportUrl;
      $("export-download").href = exportUrl;
      $("export-download").download = name;
      let shareable = false;
      try {
        shareable = Boolean(navigator.canShare?.({ files: [exportFile] }));
      } catch {}
      $("export-share").hidden = !shareable;
      $("export-status").textContent =
        `已生成 ${c.width} × ${c.height} 像素 PNG。iPad 可点「分享 / 存入相册」，在系统菜单中选择存储图像；也可下载到文件。`;
      overlay("export-panel", true);
    }, "image/png");
  }
  $("export-close").onclick = () => overlay("export-panel", false);
  $("export-download").onclick = () => {
    $("export-status").textContent =
      "已请求下载。请到「文件」App 的下载项查看；网页不能确认系统是否已经保存。";
  };
  $("export-share").onclick = async () => {
    if (!exportFile) return;
    try {
      await navigator.share({
        files: [exportFile],
        title: "WINTER · " + P[index].name,
      });
    } catch (e) {
      if (e.name !== "AbortError")
        $("export-status").textContent =
          "系统分享未能打开。可以改用「下载 PNG」，或长按预览图存储。";
    }
  };
  $("export").onclick = () => downloadCard(side);
  $("export-both").onclick = () => downloadCard("both");
  function dismissTop() {
    if (!$("export-panel").hidden) {
      overlay("export-panel", false);
      return true;
    }
    if (!$("paint").hidden) {
      overlay("paint", false);
      return true;
    }
    if (!$("destination").hidden) {
      $("dest-close").click();
      return true;
    }
    if (!$("index").hidden) {
      overlay("index", false);
      return true;
    }
    return false;
  }
  root.addEventListener("keydown", (e) => {
    if (!isActive) return;
    e.stopPropagation();
    if (e.key === "Escape") {
      e.preventDefault();
      if (!dismissTop()) onExit();
    } else if (
      e.target === globe &&
      ["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"].includes(e.key)
    ) {
      e.preventDefault();
      targetLon +=
        e.key === "ArrowLeft" ? -0.12 : e.key === "ArrowRight" ? 0.12 : 0;
      targetLat = clamp(
        targetLat +
          (e.key === "ArrowUp" ? 0.1 : e.key === "ArrowDown" ? -0.1 : 0),
        -1.49,
        1.49,
      );
      lastInput = performance.now();
      dirty = true;
      wake();
    }
  });
  root
    .querySelectorAll("[data-exit-world]")
    .forEach((button) => button.addEventListener("click", onExit));
  $("world-mark").onclick = () => {
    for (const id of ["export-panel", "paint", "destination", "index"])
      $(id).hidden = true;
    onLocationChange(null);
    syncRunning();
  };
  const visibility = () => syncRunning();
  document.addEventListener("visibilitychange", visibility);
  motionQuery.addEventListener("change", () => {
    dirty = true;
    wake();
  });
  globe.addEventListener("atlas-render-ready", () => {
    dirty = true;
    wake();
  });
  resize();
  select(0, false);
  updateWish();
  return {
    setActive(value) {
      isActive = value;
      root.host.dataset.active = String(value);
      if (!value) {
        clearTimeout(printTimer);
        input.cancel();
        ++flightToken;
        flying = false;
        $("field").classList.remove("flying");
        $("flight").classList.remove("on", "exit");
        pointers.clear();
        drag = pinch = null;
        velocityLon = velocityLat = 0;
      } else {
        if (!sheetsOpen()) previewPrint(P[index]);
        resize();
        dirty = true;
      }
      syncRunning();
    },
    openPlace(id) {
      const i = P.findIndex((p) => p.id === id);
      if (i >= 0) {
        ++cardToken;
        for (const id of ["export-panel", "paint", "index"])
          $(id).hidden = true;
        select(i, false);
        openDest();
      }
    },
    getPlaces: () => P.slice(),
    dismissTop,
    diagnostics: () => ({
      ...renderer.diagnostics(),
      active: isActive,
      selected: P[index].id,
      lon: currentLon,
      lat: currentLat,
      targetLon,
      targetLat,
      velocity: [velocityLon, velocityLat],
      zoom,
      zoomTarget,
      fps: frameTimes.length,
      photos: P.reduce((n, p) => n + p.media.length, 0),
    }),
    dispose() {
      isActive = false;
      clearTimeout(printTimer);
      fieldPhoto.onload = fieldPhoto.onerror = null;
      input.dispose();
      cancelAnimationFrame(frameId);
      renderer.dispose();
      resizeObserver.disconnect();
      document.removeEventListener("visibilitychange", visibility);
      if (exportUrl) URL.revokeObjectURL(exportUrl);
      photoCache.clear();
    },
  };
}
