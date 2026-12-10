# 未寄出的星光 / THINGS I KEEP FOR YOU

Current preview branch: `feature/our-world-integration`, PR #14. No production merge is authorized.

## Scope

- Replace the former four-star wish component inside Cosmos, preserving its four original texts.
- Remove the separate Home photo exhibition and its controller; keep the V17 flower renderer byte-for-byte unchanged, including voice and music.
- Make four primary navigation labels respond immediately on press, with a small spring return. `navigator.vibrate(8)` is a progressive enhancement on supported touch devices. iOS Safari has no general-purpose vibration API; visual feedback is available there.
- Correct “UnitedKindom” to “United Kingdom”. Remove the two-country lake figure and its water instruction. Reflow the existing China / UK papers and preserve their three pages of original writing each.
- Preserve the 7 About portraits, 22 notes, 5 Journey stops, 19 Cosmos photographs, drawing studio, birthday camera interaction and the Our World archive.

## Data and provenance

`dist/assets/star-library.json` contains 30 complete texts and 3 intentionally silent stars. That is the original 4, the user's 23 new contributions, and 3 retained Home captions. Silent entries are atmosphere, never clickable empty dialogs.

Each entry has an immutable `id`, `body`, `category`, `origin`, `color`, world `position` (`x`, `y`, `depth`), `hidden`, and `kind`. Positions are independent of array indices. New entries can extend the panorama beyond 100 records without a new renderer or migration. Do not change an existing ID when editing or adding text.

`author`, `source.title`, `translator`, `page`, and `url` accept verified bibliographic information. The five user-supplied book attributions remain in `source.supplied`; their verified fields are deliberately empty. The reading UI leaves unverified source fields empty, without a status warning. No author, edition, translator, page or URL has been invented. The original wording, including uncertain dictated phrasing, remains unaltered pending correction by the user.

Reading persists as a set of stable IDs in `winter-star-library-read-v1`. Unknown IDs are retained so removing and later restoring an entry does not erase its reading history. Unavailable storage does not prevent reading.

## Rendering and input

- Existing local Cosmos imagery supplies separate distant sky, transparent nebula, and mountain foreground planes. The original general film controller delegates this chapter to the library instead of painting a duplicate universe behind it.
- Canvas 2D draws sharp stars, sparse dust and local touch disturbances at up to DPR 2. Image-plane movement is bounded by their overscan, even after indefinite panorama exploration.
- Native 48px invisible targets follow the Canvas coordinates. A runtime spacing check removes overlapping targets in small viewports. Readable stars remain in the sky above the mountain horizon. There are no circular disks, orbit, task markers or progress counters.
- Horizontal Pointer Events explore the panorama with inertia. `touch-action: pan-y pinch-zoom` and passive native touch tracking preserve vertical scrolling and browser gestures. A real drag suppresses the subsequent click.
- A transparent, scrollable article owns text reading. It is not another dialog or card. Blank sky, its close control, and Escape return to exploration. On closing, particles start from the displayed glyph positions and return to the selected star.
- Read neighbours can form short, sparse constellation segments. Meteors are ambient and never require fast clicks. Hidden text is discovered by proximity or unhurried exploration, with no task completion state.
- Rendering stops when the chapter is hidden, Cosmos closes, the document is hidden, or Our World covers it. Reduced motion / manually paused motion remove the continuous loop while preserving exploration and reading. If Canvas is unavailable, native DOM stars and the same text targets remain usable.
- Idle readable stars now use independently phased native compositing. The full Retina Canvas sleeps once input, inertia, focus and returning dust settle; native twinkling and atmospheric light continue. Rare meteors wake a short drawing burst. This avoids repainting the entire display just to change a few pinpoints.
- Slow image compositors can cache the existing photographic planes and exposure into one lossless PNG at the current DPR. This retains background detail and full-resolution text/stars; it reduces background parallax only on that performance tier. Rotation rebuilds the cache. An image failure retains the previous background and does not enter an endless retry loop.
- Cosmos is portaled outside the hidden Destination panel. Native `dialog.open` does not make a `display:none` ancestor visible; that old structure otherwise produced a zero-size “open” universe.

## Running and verification

This is a static `dist/` project, with the existing Vercel rewrite for the voice service. Serve `dist/` with any local static server, for example `python3 -m http.server 4305 --directory dist`. The recording endpoint needs the existing backend/rewrite; a plain static server cannot implement it.

The rewrite uses the independent voice project's stable production alias. Never replace it with a disposable preview hostname. Anonymous online Range checks must pass in addition to local playback tests; raw recording paths must remain 404.

The review URL `/?preview=starlight#about` opens the real Cosmos component directly without altering birthday unlock storage. It is a review convenience, not a second implementation.

Checks:

```sh
node --test tests/*.test.cjs
WINTER_PREVIEW_URL=http://127.0.0.1:4305/ node tests/star-library.browser.cjs
WINTER_PREVIEW_URL=http://127.0.0.1:4305/ node tests/star-library-recovery.browser.cjs
WINTER_ENGINE=webkit WINTER_CASES=landscape,portrait,phone,split node tests/star-library.browser.cjs
```

WebKit requires its Playwright browser and system libraries. `WINTER_RECORD_VIDEO=1` records real browser output; it does not synthesize an animation. Engine automation at iPad/iPhone dimensions is not testing on physical Apple hardware. Physical haptics, actual device frame rate, Chrome on a physical iPad, and saving to the native Photos app are not implied by those tests. Published review evidence identifies the engine and viewport honestly.

## Exploration and return controls

The visible hint explains tap-to-read/collect and rightward exploration. Reading keeps the same stable-ID collection; there is no task counter. The top control returns one level: photo enlargement → album → literary sky; astronomy image → literary sky; writing studio → album; closing → studio. It exits the universe only from its root views, where it explicitly says “退出宇宙”. Escape follows the same hierarchy. Returning to the sky preserves panorama position and collected stars.

`node tests/cosmos-return.browser.cjs` checks this path in a real browser. Set `WINTER_ENGINE=webkit` for native automated touch at iPad/phone dimensions and `WINTER_REDUCED=1` to check reduced motion. Nested Escape is handled locally at keydown, before CloseWatcher can issue a non-cancelable repeated close request. Review screenshots and the original-speed browser recording are published at `/review/cosmos-return/`.

The panorama loop is bounded by readable entries; decorative silent entries remain, but no longer extend the seam into a phone-width region without a readable star. The browser check follows the right-swipe hint and verifies a readable target remains reachable after inertia settles.
