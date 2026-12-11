# iPhone / WeChat feedback fixes

The reported device is an iPhone opening the site inside WeChat. The friend
reported an unresponsive map, an unplayable recording and unclear camera/candle
instructions. Work remains on `feature/cloudflare-pages` / PR #15; no main merge
or Vercel/Tencent production replacement is involved.

## Changes

- The atlas previously registered drag events only on the canvas. Its visible
  location buttons covered that canvas: a real native touch starting on the
  active marker produced zero rotation in the deployed version. A shared gesture
  surface now accepts pointer and native touch streams on both the globe and
  markers, without double-processing them. It keeps touched marker nodes alive,
  supports pinch zoom and inertia, and suppresses clicks after a drag. One tap on
  a location opens its photography. Touch listeners stay local to the instrument.
- The recording's visible V17 footer is unchanged. A transparent, minimum-44px
  parent-document button receives the native click in the document containing
  the persistent player. It calls `play()` synchronously; it does not await an
  authentication request or depend only on a synthetic cross-frame event.
  Failed/pending playback can be retried with a fresh URL; a failed decoder is
  released. WeChat's existing bridge is consulted only following a requested
  play blocked by its media policy. Errors offer a clear system-browser route.
  The original 2:43 recording stays outside Git and continues across chapters;
  the existing background-music duck and recovery are preserved.
- A CSS rule previously hid candle instructions until recognition was ready.
  It is removed. One cue now explains camera permission, preparing recognition,
  thumb/index pinching and moving the flame to each wick. Pending/error messages
  no longer overlap that cue. On narrow phones the cue occupies the right-hand
  space between the camera control and wicks. Full error text remains available
  to assistive technology and in the existing gesture panel. Blow-out confirms
  the existing timed action explicitly; it does not claim microphone detection.

Home's V17 source SHA-256 remains
`93e3b3118a1de60b350c0962662a47b19660b2f6cd728728b560d515fb814372`.
Photos, manuscripts, stored notes, original scene rendering and the five-candle
hand-recognition requirement are preserved.

## Verification

`npm test` passes all 30 checks, including the original photo hashes, Letter,
routes and five separate candle collisions. `npm run build` verifies Pages
limits, all vendored dependency hashes and exclusion of private static audio.

Native automated Chromium and WebKit touches at 390×844 / DPR 2 passed normal
recording playback, globe dragging from a marker, pinch zoom, prevention of
accidental destination opening, and one-tap access to loaded photography.
The tests use a WeChat user-agent and a strict same-document media-activation
fixture; neither is a claim of running the proprietary WeChat app.
The separate recording suite also verifies seeking, music recovery and continued
playback across About Me, Letter and Our World. Its only renderer intervention
pauses Home's unchanged software-GPU render loop during audio assertions.

Chromium also passed a deliberately failed first media request followed by native
tap retry. **That forced-503 recovery case still fails in Linux WebKit with
media error 4**, even though ordinary playback succeeds. Do not report that
failure path as verified on iPhone or claim all WeChat media restrictions are
resolved. Physical iPhone/WeChat playback and permission behaviour need a fresh
link retest on the actual phone. No recording codec has been changed on a guess.

The real local MediaPipe/WASM pipeline starts on Chromium's test camera. Replayed
measured hand coordinates then light five wicks individually, preserve 2/5 on
camera restart, blow them out and continue to two-country memories. This is not
a physical hand test. Camera-on/off geometry remains identical. At 390×844,
375×667 and 320×568, browser permission-denial simulation verifies the visible
WeChat fallback cue without overlapping the camera button or wick region.

```sh
# Start the real Worker source through the local development adapter.
node --use-env-proxy --use-system-ca tools/cloudflare/serve.mjs
WINTER_PREVIEW_URL=http://127.0.0.1:4310/ node tests/wechat-compat.browser.cjs
WINTER_ENGINE=webkit WINTER_SKIP_MEDIA_FAULT=1 WINTER_PREVIEW_URL=http://127.0.0.1:4310/ node tests/wechat-compat.browser.cjs
WINTER_PREVIEW_URL=http://127.0.0.1:4310/ node tests/direct-voice.browser.cjs
WINTER_PREVIEW_URL=http://127.0.0.1:4310/ node tests/cake-scene.browser.cjs
```

For a server-side media-failure reproduction (without Playwright media routing),
start the adapter on a fresh port with `WINTER_VOICE_FAIL_ONCE=1`, then run the
compatibility test with `WINTER_NATIVE_MEDIA_FAULT=1` against that port. This
fixture is local only and is never included in the deployed Pages Worker.
`WINTER_RECORD_VIDEO=1` captures an automated-browser touch demonstration.

Screenshots, reports and deployment checks are saved to the task's
`/workspace/artifacts/winter-wechat-compat/` directory, outside the published site.
Cloud browser tests do not establish mainland carrier reachability.
