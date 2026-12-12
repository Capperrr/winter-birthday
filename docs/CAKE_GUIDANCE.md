# Candle instructions and phone camera controls

The birthday page now introduces the required physical gesture before the first
camera request. A small, dismissible guide demonstrates thumb/index pinching and
explains three actions: bring the whole hand into view, pinch to pick up the
lighter, then keep pinching while moving its flame to each wick. The help can be
reopened through the labelled **点火方法** button; camera settings have their own
label. Dismissing the first-visit lesson is remembered for the current session.

The on-scene cue reports the next action: show the hand, pinch thumb/index, or
keep holding and move the flame. It stays visible during dragging. The existing
counter remains clear of the camera preview and controls. Opening help releases
the virtual lighter and pauses inference/ignition; it retains already lit wicks
and the camera stream. Closing help resumes the same session. Camera permission
is still requested only from the user's explicit start tap.

The original detector, its thresholds and the five independent wick contacts
are preserved. The new lesson does not substitute taps for hand recognition.

## Phone capture

The full-motion browser sequence exposed an entry CTA becoming visible before
it accepted a tap. The handwriting reveal had clipped the entire action group,
and the automatic scroll could still move its targets. The reveal now applies
only to the real handwriting image. The phone entry reserves its row immediately
and becomes enabled after the entry scroll settles; pressing an action cancels
any remaining automatic scroll. On phones the camera entry has its own row,
above the replay/Home actions.

The white shutter is explicitly labelled **拍照**. **关闭相机** has moved to the
upper-right of the phone dialog, apart from the capture area. The image is decoded
and the phone entrance finishes before the shutter is enabled. Capture and close
have separate, scoped click handlers, and a failed composition remains retryable.
Wallpapers, handwriting, notification, reshoot and side-key behaviour are kept.
The baseline normal-size shutter did not itself reproduce a close action; this
change avoids ambiguous controls and the independently reproduced entry timing
problem without claiming an unobserved iPhone-specific hit-testing cause.

## Verification

- All 31 Node checks pass, including the new rule that reading the gesture guide
  cannot ignite a candle, all five separate wick contacts, route gates, saved
  notes, 300-photo archive integrity and the complete Letter manuscript.
- Chromium and WebKit native automated touch verify first-visit instructions,
  a help replay, no unsolicited camera request, no repeat lesson on re-entry,
  and layouts at 390×844, 320×568 and 1376×1032.
- Chromium's test camera plays a real photographic hand through the actual
  vendored MediaPipe detector: 21 processed frames detected one hand and the cue
  requested thumb/index pinching. A replayed pinch then verifies the holding
  cue and the safety of reopening help. These two inputs are distinguished in
  the browser test; no physical person or WeChat-app test is implied.
- The unchanged full five-wick browser suite starts the actual detector, replays
  measured wick contacts, preserves 2/5 through a camera restart, blows out the
  candles and continues to the two-country memories. Scene geometry is stable.
- Full-motion phone capture in Chromium and WebKit checks the enabled entry,
  five points across the shutter's touch target, two successive photographs,
  a real generated PNG wallpaper, reshoot and explicit close at 390×844,
  320×568 and 844×390. It is not just a reduced-motion click test.

The photographic input is the official MediaPipe test asset
<https://storage.googleapis.com/mediapipe-assets/pointing_up.jpg>, converted to a
two-frame Y4M file for Chromium's test camera. It is only a local verification
fixture, outside `dist/` and Git; no stock hand photo or camera footage ships in
the website. Run the browser suites against the Pages preview as well as locally:

```sh
WINTER_HAND_VIDEO=/tmp/winter-hand-input/pointing-up.y4m node tests/cake-guide.browser.cjs
node tests/phone-camera.browser.cjs
# Select an individual viewport with WINTER_CASES=phone, small, landscape or ipad.
# Use WINTER_ENGINE=webkit for WebKit, and WINTER_PREVIEW_URL for HTTPS.
```

Reports and captures are under `/workspace/artifacts/winter-cake-guide/` and
`/workspace/artifacts/winter-phone-fix/`. Physical iPhone/WeChat recognition and
permissions still need real-device feedback. The existing recording failure-path
limitation in `WECHAT_COMPATIBILITY.md` is unrelated and has not been reclassified.
