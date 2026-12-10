# Letter — an independent private letter

`#private-letter` is the fifth primary chapter, immediately after Our World.
It is independent of birthday unlocking. The existing Destination route `#letter`
still owns the two-country memories and retains its original birthday gate.

The new manuscript is `dist/assets/letters/finite-time.json`: the supplied English
title, `见字如面。`, 173 original paragraphs, the final two lines, and `Gwen`.
Wording and punctuation have not been corrected or shortened. Reassembling the
title, salutation and paragraphs with double newlines, then a newline and the
signature, produces 7,711 Unicode characters and SHA-256:

`3fc5e31e1508870209386df236813626cf10d9356d2e5891eaae4334f09e0039`

## Interaction and rendering

- Every fresh entry starts with a sealed paper envelope. The manuscript is
  loaded locally on first entry; its body stays hidden and inert until opened.
- The custom SVG wax impression reads “love u”, in lowercase italic lettering. It is the only
  opening control. The new component has no ribbon or bow interaction.
- The seal lifts; the triangular flap rotates around its fold; the folded sheet
  rises from the envelope. The same article element then moves to its actual
  reading slot using measured geometry before the full text is revealed.
- Front and reverse flap faces share the same silhouette. Explicit face exposure
  handles WebKit's nested SVG backface difference without replacing the animation.
- The full 173-paragraph body is laid out at its final width only after the paper
  settles, avoiding continuous reflow of a long document during the transition.
- Text uses the existing Cormorant Garamond / Noto Serif SC fonts. There is no
  claim that the typeface is a scan of Gwen's handwriting.
- Reduced motion opens the complete document immediately after the user's seal
  activation. It never opens without that activation.
- Route departure cancels all pending animations and reseals the letter.
  Rotation during opening resolves to a complete responsive reading layout;
  Escape cancels an unfinished opening. Failed data loads allow a new seal tap.
- Our World temporarily covers the reader and restores its existing reading
  phase and scroll position. The normal audio host continues independently.

The letter owns `private-letter.js`, `private-letter.css`, and `assets/letters/`.
The routing/navigation changes in `app.js`, `index.html`, `gallery.css`,
`our-world-integration.css`, `winter-film.js` and `scene-transitions.js` only add
the new chapter, its local paper environment and the fifth navigation entry.
The V17 flower engine, original birthday envelope, cake, photographs and star
library data are unchanged.

Audio regression exposed an existing fallback fade where a RAF timestamp could
precede the fade's start time in the same frame. `music.js` now bounds both fade
progress and media volume to their valid range; the music selection, recording
delivery and original audio files are unchanged. Real playback was checked across
About Me, Letter and Our World, including restoration when the recording ends.

## Checks

```sh
node --test tests/*.test.cjs
node tests/private-letter.browser.cjs
WINTER_ENGINE=webkit node tests/private-letter.browser.cjs
node tests/private-letter-recovery.browser.cjs
node tests/navigation-clarity.browser.cjs
node tests/direct-voice.browser.cjs
```

Browser scripts accept `WINTER_PREVIEW_URL=https://.../`, `WINTER_CASES`, and
`WINTER_REVIEW_DIR`. The letter suite can record real browser output using
`WINTER_RECORD_VIDEO=1`. Native Chromium touch verifies vertical scrolling;
mobile WebKit's automation uses PageDown for scrolling, because the WPE test
port does not expose the UIKit gesture recognizer. Seal activation uses native
automated touch in both engines. This is not testing on physical Apple devices.

Published screenshots, original-speed recording and reports: `/review/letter/`.
Do not merge main without the user's confirmation.
