# Gwen's recording delivery

The Home player uses `/api/gwen-voice` directly. Listeners need no share key,
authentication cookie, or login. The recording is intentionally available through
that endpoint; its original file and the old authorization keys stay out of Git.

`direct-voice.cjs` is the deployed Node handler. To rebuild its separate Vercel
service, copy it to `api/gwen-voice.js` in a temporary deployment directory and
put the original M4A at `private/gwen.m4a`, outside this repository. Use a
functions-only build so the source recording has no static public route:

```json
{
  "version": 2,
  "builds": [{
    "src": "api/gwen-voice.js",
    "use": "@vercel/node",
    "config": { "includeFiles": ["private/gwen.m4a"] }
  }],
  "routes": [{ "src": "/api/gwen-voice", "dest": "/api/gwen-voice.js" }]
}
```

Update only the destination in `dist/vercel.json` after checking anonymous
GET/HEAD, byte-range seeking, and 404 responses for the raw file paths. No old
access key or environment secret is needed. The existing encrypted service and
`seal-recording.cjs` belong to the retired private-link player.

Use the dedicated `winter-birthday-voice` project's **production alias**:
`https://winter-birthday-voice-gwen5007-7871.vercel.app/api/gwen-voice`.
Do not point the rewrite at an immutable preview deployment. Preview retention
removed the earlier deployment and produced HTTP 410 even though the frontend
and local audio tests still passed. The voice service has no public source or
static-file build and requires no listener login. Its separate production target
does not deploy or change the birthday website's `main` branch.

Checks:

```sh
node --test tests/direct-voice.test.cjs
WINTER_PREVIEW_URL=https://your-preview.vercel.app/ node tests/direct-voice.browser.cjs
```

The browser check plays the real 2:43 recording, starts the existing pretty
preview, checks music ducking/restoration, and navigates to About Me and Our
World while the recording continues. WebKit mode uses `WINTER_ENGINE=webkit`.
It pauses only the flower renderer during software-GPU automation, leaving the
actual Home audio button and native audio playback active.
