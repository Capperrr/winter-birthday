# Free Cloudflare Pages deployment

This branch extends `feature/our-world-integration` at
`81585d4c3c7e568d70361e3125e9b563d60e0454`. It does not deploy or merge `main`,
and does not replace the existing Vercel or Tencent site.

## What is prepared

- Keep the complete Our World archive, original photographs, birthday sequence,
  Letter manuscript, navigation, storage and V17 Home renderer.
- Serve the existing five font families as original WOFF2 files from this site.
  Preserve their original weights, Unicode coverage and OFL licences.
- Serve the exact existing MediaPipe Tasks Vision **1.2.3**, its two WASM loader
  variants and the original Hand Landmarker float16/v1 model locally. Do not
  contact Google Storage or jsDelivr to start hand tracking.
- Use the Pages advanced-mode `dist/_worker.js` for the two audio URLs only.
  `/api/gwen-voice` streams the original 163.136-second recording from the
  existing stable recording service. `/api/pretty-preview` streams the same
  authorised Apple preview. Neither audio file is committed to GitHub.
- Preserve HEAD, byte ranges, seeking and conditional requests. Do not forward
  client cookies or credentials, cache the private recording publicly, or
  accept arbitrary upstream URLs. Failed upstreams return a retryable 503.
- `dist/_routes.json` keeps normal page/image/font requests outside the
  Pages Functions request quota. Audio requests use the Workers Free quota.
- Keep compatible Vercel audio rewrites so the branch also works on Vercel.

The existing official Apple Music player/links and NASA APOD are still external
optional content. The old APOD image currently redirects to an HTML landing
page; it was not silently replaced by a different image. This is separate from
the local Home, photo archive, private recording and hand model.

## Deploy using your own free Cloudflare account

1. Sign in at <https://dash.cloudflare.com/>. Under **Workers & Pages**, create
   a **Pages** project and connect the GitHub repository
   `Capperrr/winter-birthday`.
2. Deploy **`feature/cloudflare-pages`**, not `main`. For this separate Pages
   project it can be selected as the deployment branch without changing the
   GitHub default branch or merging anything.
3. Framework: **None**. Repository root: leave blank. Build command:
   **`npm run build`**. Output directory: **`dist`**. No environment secrets
   or billing upgrade are required for the prepared audio proxy.
4. Wait for the deployment to succeed, then use the actual generated HTTPS
   `pages.dev` address. A Cloudflare login is not required for friends opening
   a public deployed site. No custom domain is required.

For an authenticated CLI instead:

```sh
npm run build
npx wrangler login
npx wrangler pages project create winter-birthday --production-branch feature/cloudflare-pages
npx wrangler pages deploy dist --project-name winter-birthday --branch feature/cloudflare-pages
```

Choose another project name if that name is already in use. Do not create a
paid R2 bucket or publish the recording as a repository/static asset.

## Verification

```sh
npm run build
npm test
node --use-env-proxy --use-system-ca tools/cloudflare/serve.mjs
# In another terminal, with the existing Playwright installation:
WINTER_PREVIEW_URL=http://127.0.0.1:4310/ node tests/cloudflare.browser.cjs
WINTER_PREVIEW_URL=http://127.0.0.1:4310/ node tests/direct-voice.browser.cjs
WINTER_PREVIEW_URL=http://127.0.0.1:4310/ node tests/cake-scene.browser.cjs
```

The local server is a Node adapter for the real Worker source, not a Cloudflare
deployment or an emulation of mainland networking. It streams real upstream
audio without saving it. The `--use-env-proxy` / `--use-system-ca` options are
for Node 24+ where an inherited environment proxy is present.

Verified in this task: all 28 Node checks; real Chromium and WebKit recording
playback, seeking, music ducking/recovery and uninterrupted playback across
chapters; WebKit layouts at 1376×1032, 1032×1376 and 390×844 at DPR 2; Home,
About and the 100-place atlas with all third-party browser requests blocked;
and the real local MediaPipe/WASM pipeline using Chromium's test camera.
Five wick contacts are replayed landmark inputs after the real detector starts,
not a claim of testing a physical person's hand. Camera on/off/restart geometry
remains identical. WebKit keyboard scrolling is awaited by actual scroll
progress, replacing a timing-sensitive 850-ms assertion. These are browser
engine tests, not physical iPad/iPhone or mainland cellular-network tests.

The build verifies every newly vendored dependency hash and checks the current
20,000-file / 25-MiB-per-file Pages Free limits. Original Our World photo hashes,
manuscript and five-candle rules are covered by `npm test`. Browser reports go
under `/workspace/artifacts/winter-cloudflare/` in the task environment; they
are not added to the website.

## Online verification and remaining access checks

The user connected the GitHub repository to the **winter-birthday** Pages
project. The first deployment of `905be1a` succeeded as
`b0a94596-13f1-4697-89f9-aabe210f8504`; its stable public address is
<https://winter-birthday.pages.dev/>. Pushes to `feature/cloudflare-pages` now
deploy automatically. Read the GitHub **Cloudflare Pages check run** for the
current deployment SHA and immutable URL.

Direct Cloudflare API credentials are still unavailable. Live checks are
therefore essential: the first published build served the static site but
returned 503 for audio despite passing Node adapter checks. The actual cause is
the `redirect: "error"` fetch option: Workers only enables it by default for
compatibility dates on/after **2026-12-22**, or with `fetch_redirect_error`.
This project uses 2026-12-01. Use the supported `manual` mode and explicitly
reject all 3xx responses so no redirect destination is requested. Native fetch
also retains its global receiver. Sanitised error-stage headers diagnose
remaining failures without exposing private upstream data.
See <https://developers.cloudflare.com/workers/runtime-apis/request/#redirect-handling>.
The fix at `be32014` was verified on deployment
`9c73fae1-5a23-4bf3-a081-8e3aee09c930`: real HEAD 200, byte-range 206, and
Chromium/WebKit playback, seeking, music ducking/recovery and uninterrupted
recording across chapters. The recording remains outside the public repository.
See `WECHAT_COMPATIBILITY.md` for subsequent iPhone touch-target fixes and the
remaining in-app-browser and forced-failure verification limits.

Cloudflare Free capacity is sufficient for the complete archive, but capacity
does not guarantee mainland reachability. After deployment, test the actual
address on mainland China Mobile, China Unicom or China Telecom, including
iPad/iPhone Safari, voice playback, camera-model startup and photo loading.
Do not claim those network tests passed based on a foreign Cloud browser.

Official limits: <https://developers.cloudflare.com/pages/platform/limits/>.
Vendored dependency provenance: `dist/assets/vendor/manifest.json`.
