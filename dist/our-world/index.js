import { createOurWorld } from "./world.js";

const base = new URL("./", import.meta.url);
export async function mountOurWorld(host, options = {}) {
  const root = host.shadowRoot || host.attachShadow({ mode: "open" });
  const asset = (path) => new URL(path, base).href;
  const requests = await Promise.all(
    ["view.html", "world.css", "places.json"].map(async (path) => {
      const response = await fetch(asset(path) + (path === "places.json" ? "" : "?v=meadow-1"));
      if (!response.ok)
        throw new Error(`Atlas ${path}: HTTP ${response.status}`);
      return response.text();
    }),
  );
  root.replaceChildren();
  const style = document.createElement("style");
  style.textContent = requests[1];
  const template = document.createElement("template");
  template.innerHTML = requests[0];
  root.append(style, template.content.cloneNode(true));
  const places = JSON.parse(requests[2]).map((place) => ({
    ...place,
    media: place.media.map((m) => ({
      ...m,
      image: asset(m.image),
      preview: asset(m.preview || m.image),
      thumbnail: asset(m.thumbnail || m.image),
      print: asset(m.print || m.preview || m.image),
    })),
  }));
  return createOurWorld(root, { ...options, places, asset });
}
