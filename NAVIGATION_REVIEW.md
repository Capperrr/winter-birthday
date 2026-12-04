# WINTER — chapter navigation and reading clarity

Base: `6f22c211ab821c13cdc1532b48e60d5185a26f94`, on
`feature/our-world-integration`. No change to `main`.

## What changed

- **Four primary chapters.** Home, About me, Destination, and Our World share
  the same navigation, with short Chinese descriptions. Our World no longer
  sits among utility icons. The atlas has the same navigation inside its
  independent, locally mounted chapter; its return control restores the
  previous chapter, station, focus, and scroll position.
- **Readable tools.** Home's photography and music controls have visible text.
  Interactive areas remain at least 44 CSS pixels high. Small screens use two
  header rows so labels stay readable.
- **An explicit About reading path.** Seven moments, the 22 editable notes, and
  the five-stop journey can be reached directly. A restrained down-arrow cue
  explains that more of the story follows the notes. It lives below Dear me in
  normal document flow and leaves the screen with that heading; it never floats
  over photographs, handwriting, or private text.
- **Fewer competing controls.** The new reading path replaces the duplicate
  photo-return link. Photo gestures and journey reading have short, local
  hints. Note captions have clearer type and contrast. The sticky photograph
  clears the chapter path instead of passing underneath it.
- **Continuous navigation.** Only the atlas content moves toward the viewer;
  the shared header stays aligned. Explicit chapter changes use the existing
  story transition controller. Native smooth scrolling is stopped when entering
  the atlas and restored instantly on return, preventing a pending station
  scroll from moving the page behind it.
- **Safe native scene handover.** Explicit navigation releases Our World's
  native dialog before committing a birthday modal or initializing the Home
  iframe. The background can prepare early while the new foreground enters
  after that release. The flower renderer's host also observes atlas coverage;
  its artwork, shader quality, and recording player are unchanged.

## Preservation

The flower WebGL engine, recording player and delivery endpoint, music engine,
photograph originals, 22 notes, five journey stories, 300 atlas photographs,
camera recognition, five candle collisions, envelope, Cosmos, photo assembly,
and postcard renderer are retained. Only necessary routing and UI code changes.

Navigation styles are maintained in `gallery.css`, `night-bloom.css`, and
`our-world-integration.css`; About's reading UI lives in `about-entry.*`.
The change does not add another global style override file.

## Repeatable checks

```sh
node --test tests/*.test.cjs
WINTER_PREVIEW_URL=http://127.0.0.1:4305/ node tests/navigation-clarity.browser.cjs
WINTER_ENGINE=webkit node tests/navigation-clarity.browser.cjs
WINTER_PREVIEW_URL=http://127.0.0.1:4305/ node tests/our-world.browser.cjs
WINTER_PREVIEW_URL=http://127.0.0.1:4305/ node tests/our-world-lifecycle.browser.cjs
WINTER_PREVIEW_URL=http://127.0.0.1:4305/ node tests/direct-voice.browser.cjs
```

Browser scripts also accept a deployed HTTPS URL. WebKit checks use a native
touch protocol at iPad landscape, portrait, split-screen, and phone dimensions.
These are browser emulations, not measurements from physical iPads or iPhones.
Software-GPU frame rates are not presented as hardware performance results.
