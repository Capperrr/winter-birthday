# Our World — local photographic atlas

Native module integrated into the birthday document through `mountOurWorld()` and an isolated ShadowRoot. No remote iframe. Open the birthday navigation's **Our World** at any time, or use `/#our-world` / `/#our-world/lofoten`. `our-world/index.html` remains an independent local entry.

## Photographs and attribution

The original deployed archive was downloaded from `https://winter-earth-atlas-photos.vercel.app/`. All **269 original files** retain their exact SHA-256, byte count, original pixels and original photographer/license/source metadata. The immutable input manifests are in `archive/`.

**31 additional real photographs**, selected against their geographic metadata and actual composition, complete the archive to **300 photographs for 100 destinations**. `photo-supplements.json` records each Wikimedia Commons source, author and license. No generated scenery is used. The older archive includes historical photographs: these are deliberately preserved rather than silently replaced.

Every original is stored under `photos/`, with its original JPEG data intact. URL-escaped paths are decoded on disk. `photo-credits.json` contains full per-file provenance and SHA-256 values. Licenses vary by photograph; see the individual `license`, `licenseUrl` and `source` fields. Public-domain files retain their source page where the older manifest supplies no license URL. No blanket license is asserted over the photography.

`*-display.webp` (normally 2400 pixels on the long edge; wide panoramas up to 3840 pixels so the postcard photo aperture retains at least 1080 pixels of actual image height) and `*-thumb.webp` (420 pixels) are color-managed derivatives; they inherit the original file's license. No derivative is upscaled. The original remains accessible from **查看原始照片**. Photographer credit and source/license links appear in the destination, postcard controls and generated print.

`assets/earth-map.webp` is the identical 2048 × 1024 globe texture extracted from the existing owner-provided atlas; it is not a newly generated map or a third-party model.

## Runtime

Only the geographic manifest and globe texture load on entry. A destination loads its selected display photograph. The postcard loads that photograph and three small local thumbnails. Originals are never prefetched en masse. One decoded postcard image is retained; replaced images can be collected.

The GPU renderer uses the existing atlas's orthographic spherical projection and lighting. A CPU renderer retains the previous projection when WebGL is unavailable. The globe supports pointer capture, one-finger rotation, time-based inertia, two-finger pinch/centroid movement and keyboard controls. Touches outside the globe retain normal scrolling. The loop pauses while another atlas sheet covers it, while the document is hidden and while the atlas is closed.

The host stores the previous URL, focus and scroll positions. The birthday document remains mounted; its state and unlock gates are not reconstructed. Background flower rendering and camera inference pause while Our World covers the page. Audio continues through the existing music system.

## Postcards

Single-side PNG: **2400 × 1440**. Combined print: **2400 × 2928**, including a 48-pixel gutter. The stamp uses the selected real photograph. Draft fields and favorite destinations persist locally under the original atlas storage namespace.

PNG generation precedes a separate explicit share tap so Safari receives a fresh user activation. The browser may offer “Save Image” through its system share sheet; web code cannot guarantee or verify placement in the user's Photos library. Download and long-press preview are available when file sharing is unavailable. This distinction is reflected in the interface.

## Checks and maintenance

From the repository root:

```sh
python -m http.server 4304 --directory dist
node --test tests/*.test.cjs
node tools/collect-atlas-photos.mjs --verify
python tools/optimize-atlas-photos.py
WINTER_PREVIEW_URL=http://127.0.0.1:4304/ node tests/our-world.browser.cjs
```

The collector now reads `places.json`, verifies retained originals before doing anything, and only searches for missing files. Do not treat automated search rankings as visual approval. Any new result still requires checking the landmark, composition and license. The optimizer requires Pillow and leaves originals untouched.

The integration does not modify the Home engine, birthday content or chapter order. Changes to `gesture-controls.js` only suspend inference while the atlas dialog is open.
