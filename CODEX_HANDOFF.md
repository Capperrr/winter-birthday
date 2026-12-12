# WINTER / Codex handoff — use the current production code

## Free hosting preparation — 2026-12-11

The current hosting work is **`feature/cloudflare-pages` / PR #15**, stacked on
`feature/our-world-integration` / PR #14 at `81585d4c3c7e568d70361e3125e9b563d60e0454`.
The user prioritises mainland friends opening the complete site for free and
does not own a domain. Keep Our World and the existing Vercel/Tencent deployments.
Do not merge main, remove photos/modules, or lower image/renderer quality.

The branch localises the exact existing fonts and MediaPipe 1.2.3 dependencies,
and adds Cloudflare Pages audio proxy/configuration with Vercel compatibility.
See `docs/CLOUDFLARE_DEPLOYMENT.md` for verified checks and deployment settings.
The user has now connected the GitHub repository to the Cloudflare Pages
project **winter-birthday**, using this feature branch. The first successful
deployment is `b0a94596-13f1-4697-89f9-aabe210f8504` at `905be1a`; the public
address is **https://winter-birthday.pages.dev/**. Pushes to this branch deploy
automatically. Check the Cloudflare Pages GitHub check run for the deployed SHA
and immutable URL. Direct Cloudflare API credentials remain unavailable, so use
the GitHub build record and real HTTPS checks. Commit `be32014` fixed the first
audio-proxy 503s with compatible redirect handling. Its deployment
`9c73fae1-5a23-4bf3-a081-8e3aee09c930` passed live HEAD/range and Chromium/WebKit
recording, music duck/recovery and cross-chapter playback checks.
Mainland-network verification is still pending. Do not present Cloud browser
tests as tests on a physical iPad or a mainland cellular network.

The friend's reported client is **iPhone inside WeChat**. Current fixes on this
branch keep the V17 Home art byte-identical, use a parent-document native voice
tap target, handle failed-player retries, and accept atlas gestures on both the
sphere and its overlaid markers. Cake instructions now appear before permission
and stay readable beside the camera button on small phones. Five separate
camera/hand wick contacts remain mandatory. See `docs/WECHAT_COMPATIBILITY.md`:
normal browser playback and native touch pass; forced 503 recovery still fails
in the Linux WebKit test, and physical iPhone/WeChat verification is pending.

## Clear birthday instructions and phone capture — 2026-12-12

The user clarified that visitors did not know to pinch thumb/index in front of
the camera, and reported photography returning instead. The current follow-up
adds the first-visit lesson and persistent, live next-action cue in `cake-guide.*`
and `cake-five-candles.*`. Keep the five real hand/wick contacts mandatory.
The phone entry's controls are no longer clipped by the handwriting reveal or
activated during the automatic scroll. Its shutter is labelled 拍照 and the
separate 关闭相机 control sits above the phone. See `docs/CAKE_GUIDANCE.md` for
the actual photographic-hand test, full-motion capture checks and device limits.
Keep this work on the same Cloudflare feature branch / PR #15; no main merge.

## Current preview work — 2026-12-07

The active user request continues `feature/our-world-integration` / PR #14. **Do not merge main or change production without the user's confirmation.** This current instruction overrides the historical production/merge workflow below. Keep the V17 Home flower engine, direct voice service, birthday interactions and Our World photo archive intact.

Home's separate four-photo exhibition has been removed at the user's request. The original image files remain because other scenes use them; its three private captions are preserved in `dist/assets/star-library.json`. Do not restore the Home photo button or its obsolete dialog/controller.

The former four-wish Cosmos stage is now the independent literary sky “未寄出的星光”. Its data, renderer and reading UI live in `star-library.json`, `star-library.js` and `star-library.css`. The original four wishes are preserved verbatim. Book attributions supplied by the user are recorded under `source.supplied` until independently verified; do not present those as verified citations. See `docs/STAR_LIBRARY.md` for the schema, lifecycle, checks and device limitations.

Letter is now a fifth independent primary chapter after Our World, at **`#private-letter`**. Do not replace the birthday-gated **`#letter`** two-country memories route. The “love u” wax seal and measured paper-unfold interaction live in `private-letter.*`; the entire supplied 173-paragraph manuscript is in `assets/letters/finite-time.json`. Preserve it verbatim. See `docs/PRIVATE_LETTER.md` for lifecycle, source checksum and checks.

**Canonical repository:** https://github.com/Capperrr/winter-birthday  
**Production branch:** `main`  
**Static website directory:** `dist/`  
**Website entry:** `dist/index.html`

## Critical: do not edit a stale workspace

Before working, fetch the remote `main` branch and inspect its HEAD commit:

```bash
git fetch origin
git switch main
git pull --ff-only origin main
git rev-parse HEAD
```

If Codex works in a feature branch, **create it from the current `origin/main`**. If an old branch/PR already exists, rebase or integrate changes against the current main and resolve conflicts carefully before merging. In particular, old draft PR #5 and #6 are *not* production and are behind main. Never merge or overwrite `dist/index.html` or the birthday scripts from an old branch without checking the diff.

After changes, run the relevant validation, push the work, and **merge the PR into `main`**. A branch-only commit is not visible on the live birthday webpage.

## Five-candle birthday interaction (the current requirement)

- `dist/cake-five-candles.js` — tracks hand pinch + lighter movement, detects five separate candle wicks, and sends `winter:air-five-complete` **only after 5/5**.
- `dist/cake-five-candles.css` — candle flame state, progress and subtle sparks.
- `dist/cake-scene.js` — birthday chapter, fireworks, blowing out; intentionally reacts only to `winter:air-five-complete`.
- `dist/creator-studio.js` — camera connection and creator page; **must never auto-light all candles on a pinch**.
- `dist/gesture-controls.js` — webcam / MediaPipe hand detector, `winter:hand-frame` events.
- `#cake-art-slot` in `dist/index.html` — the slab, cake, wax, wick and lighter share one SVG viewBox. `cake-scene.js` decodes the scene before enabling camera access.
- `dist/index.html` — actual shipped HTML and JS/CSS asset links.

Required order: enable camera -> detect hand -> pinch to grab lighter -> move flame into each wick -> each candle individually lights and stays lit -> 5/5 -> original blow/firework flow. Before 5/5, touch cannot shortcut ignition. On camera or recognition failure, show retry; do not silently mark candles as lit.

## Diagnosing “Codex updated it but the website is old”

1. In GitHub, confirm the new commit is at **`Capperrr/winter-birthday` → `main`**, not just a feature branch or unmerged draft PR.
2. Check the `main` commit SHA. Compare it with the Vercel production deployment's **Git commit SHA**. If they differ, the deployed site is stale.
3. The web deployment uses the built/static `dist/` directory. Edit the actual deployed files, and update cache-busting `?v=...` in `dist/index.html` when scripts/styles change.
4. Vercel and Tencent CloudBase are **independent deployments**. Publishing to Vercel does not automatically update the Tencent `tcloudbase.com` link, or vice versa. The China-facing Tencent site must be redeployed from the same `main` snapshot.
5. If the website still seems stale on an iPad, open a freshly versioned URL or use a private tab after verifying the deployed SHA.

When handing work between Codex and ChatGPT, always share **repository + branch + the exact commit SHA**, not only a public website URL.
