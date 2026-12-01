# WINTER Living Scenes

The previous film stylesheet hid the original environment after every `data-film-ready` state, while the film script supplied replacement planes for only `unlock` and `universe`. Other rooms could lose their original backgrounds as soon as their route was marked ready.

The scene controller now publishes readiness after the environment has decoded. It holds the preceding scene during loading, dissolves the new and old rooms over 960 ms, and releases retired planes. A missing optional layer leaves the full-resolution background visible. A failed background loads the scene's registered still. When both fail, `data-film-ready` is removed, the original background stays available, and `data-film-error` identifies the failure.

| File | Responsibility |
| --- | --- |
| `app.js` | Route validation, birthday gates, navigation state and story progress |
| `winter-film.js` / `.css` | Environment assets, background overlap, local light, photographic depth and resource lifecycle |
| `scene-transitions.js` | The short outgoing beat, cancellable route commit and incoming cue |
| `ambient.js` / `.css` | Foreground entrances, reading reveals, pause state and warmth driven by the five actual flames |
| `motion.js` / `.css` | User motion preferences, reduced motion and existing paper/control feedback |
| `about-entry.js`, `journey-coverflow.js`, `cinematic-scenes.js` | The existing seven-photo gallery, five-stop photo rail and photo constellation gestures |

About Me uses the existing glasshouse artwork. The five travel environments use their corresponding real photographs and original credits. The envelope, lake, universe, childhood room, studio and closing use the previously supplied layered V2 artwork. Notes keep their original botanical paper. Afterword uses the original bay photograph beside a continuous reading surface. The V17 Home document and its WebGL source remain byte-identical to the source branch.

The Finale keeps the original transparent duo, purple outlines, torn halves, handwriting and phone flow. The newspaper headlines, decorative rules and nested mats are removed. The room warms after both halves join. The phone's saved composition follows the new room and preserves the complete duo.

A new navigation request cancels the old foreground transition and supersedes its pending commit. Controls remain available during the dissolve. Touch scrolling stays native outside the existing horizontal photo gestures. Invisible scenes and modal-covered foregrounds pause nonessential animation. Reduced motion keeps the registered full-resolution still and skips camera and entrance movement.

Serve `dist/` with a static server. `node --test tests/*.test.cjs` checks story routing, notes and candle logic. `tests/living-scenes.browser.cjs` records the main route and a 10-second idle interval for each scene. Set `WINTER_ENGINE=webkit`, `WINTER_SCENE_SIZE=landscape` or `portrait`, `WINTER_PREVIEW_URL`, and `WINTER_SCENE_RESULTS` for the corresponding device viewport and evidence directory. The browser suite restores completed birthday-session flags to visit gated rooms. Camera and wick collisions remain covered separately by `tests/cake-scene.browser.cjs`.
