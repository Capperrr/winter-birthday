# Night Bloom preview

`dist/night-bloom.html` reuses the V17 scene from the supplied HTML. Its procedural textures, density, shaders, camera, butterfly and bubble code are kept together in a same-origin frame. `night-bloom-host.js` starts the frame on the Home route and pauses its drawing loop when the route is left or the print album is open. The existing navigation stays in `index.html` and `app.js`. The photographs in `assets/home/` and their gestures are available from the photograph icon in the Home header.

The direct Apple Music preview and on-device music use the same mixer. Gwen's voice stays in the parent document with a separate audio element. The Apple Music iframe remains an independent player, so its playback needs to be restarted manually after voice playback pauses it.

## Preview and verification

- Run `python -m http.server 4286 --directory dist` for a local static preview.
- Run `node --test tests/*.test.cjs` for the story, notes and candle regression tests.
- Run `node tests/night-bloom.browser.cjs` with Playwright and Chromium. Use `WINTER_ENGINE=webkit` for the iPad landscape, portrait and iPhone touch checks. Set `WINTER_PREVIEW_URL` to check a deployed preview.

## Private voice media

The attachment and its AAC recording live outside Git. The Vercel media deployment includes an AES-GCM encrypted file and the hash of its randomly generated key in its server function bundle. These files are outside the static output. `dist/vercel.json` routes `/api/gwen-voice` through the same site origin. The gateway responds with 403 to missing and invalid credentials. The authorized page buffers the complete original file before playback so WebKit can read the metadata at the end of the M4A.

Keep the share key and inputs outside the checkout when rotating the voice recording. Use `node tools/winter-voice/seal-recording.cjs /path/to/voice.m4a /path/to/private-output`. Deploy `gwen-voice.cjs` as `api/gwen-voice.js`, and bundle `private/digest.bin` and `private/gwen-voice.enc` with the function through `includeFiles`. Update the preview rewrite to that deployment. The `#home?voice=<share-key>` fragment is consumed on arrival to set a 24-hour Secure HttpOnly cookie. Share that link privately. The normal site URL opens the entire site with the recording locked.
