const test = require('node:test');
const assert = require('node:assert/strict');
const {readFileSync, existsSync} = require('node:fs');
const {join} = require('node:path');
const modulePromise = import('../dist/_worker.js');
const request = (name, options) => new Request('https://winter.example/api/' + name, options);

test('the default fetch retains its native global receiver in the edge runtime', async () => {
  const {createMediaHandler} = await modulePromise;
  const original = globalThis.fetch;
  let handler;
  try {
    globalThis.fetch = function () {
      'use strict';
      assert.equal(this, globalThis, 'Native edge fetch requires its global receiver');
      return Promise.resolve(new Response('audio', {headers:{'Content-Type':'audio/mp4'}}));
    };
    handler = createMediaHandler();
  } finally { globalThis.fetch = original; }
  const response = await handler(request('gwen-voice'), {});
  assert.equal(response.status, 200);
  assert.equal(await response.text(), 'audio');
});

test('compatible redirect handling rejects a redirect without requesting its destination', async () => {
  const {createMediaHandler} = await modulePromise;
  let calls = 0;
  const handler = createMediaHandler(async (_url, options) => {
    calls++;
    assert.equal(options.redirect, 'manual');
    return new Response(null, {status:302, headers:{Location:'https://other.example/private'}});
  });
  const response = await handler(request('gwen-voice'), {});
  assert.equal(response.status, 503);
  assert.equal(response.headers.get('X-Winter-Media-Stage'), 'upstream-status-302');
  assert.equal(response.headers.get('Location'), null);
  assert.equal(calls, 1);
});

test('Pages media proxy preserves native seeking and never forwards credentials', async () => {
  const {createMediaHandler} = await modulePromise;
  let seen;
  const handler = createMediaHandler(async (url, options) => {
    seen = {url, options};
    return new Response(new Uint8Array([1,2,3,4]), {status:206, headers:{
      'Content-Type':'audio/mp4', 'Content-Length':'4', 'Content-Range':'bytes 10-13/100',
      'Accept-Ranges':'bytes', ETag:'"recording"', 'Set-Cookie':'must-not-pass=1'}});
  });
  const result = await handler(request('gwen-voice', {headers:{Range:'bytes=10-13',
    'If-Range':'"recording"', Cookie:'private=value', Authorization:'Bearer never-forward'}}), {});
  assert.equal(result.status,206);
  assert.equal(result.headers.get('Content-Range'),'bytes 10-13/100');
  assert.equal(result.headers.get('Cache-Control'),'private, no-store');
  assert.equal(result.headers.get('Cross-Origin-Resource-Policy'),'same-origin');
  assert.equal(result.headers.get('Set-Cookie'),null);
  assert.equal(seen.options.headers.get('Range'),'bytes=10-13');
  assert.equal(seen.options.headers.get('Cookie'),null);
  assert.equal(seen.options.headers.get('Authorization'),null);
  assert.deepEqual([...new Uint8Array(await result.arrayBuffer())],[1,2,3,4]);
});

test('HEAD, conditional and invalid-range responses remain browser-compatible', async () => {
  const {createMediaHandler} = await modulePromise;
  for (const [status,method] of [[200,'HEAD'],[304,'GET'],[416,'GET']]) {
    const result = await createMediaHandler(async (_url, init) => {
      assert.equal(init.method,method);
      return new Response(status === 200 ? null : status === 416 ? 'bad range' : null,
        {status,headers:{'Content-Type':'audio/mp4','Content-Range':'bytes */100',ETag:'"a"'}});
    })(request('gwen-voice',{method}),{});
    assert.equal(result.status,status);
    if (method === 'HEAD' || status === 304) assert.equal(await result.text(),'');
  }
});

test('only explicit audio routes use the fixed upstreams; static assets use ASSETS', async () => {
  const {createMediaHandler} = await modulePromise;
  let upstreamCalls=0, staticCalls=0;
  const handler=createMediaHandler(async url=>{
    upstreamCalls++;assert.ok(url.startsWith('https://audio-ssl.itunes.apple.com/'));
    return new Response('audio',{headers:{'Content-Type':'audio/mp4'}});
  });
  const env={ASSETS:{fetch:async()=>{staticCalls++;return new Response('static');}}};
  assert.equal(await (await handler(request('pretty-preview'),env)).text(),'audio');
  assert.equal((await handler(request('gwen-voice',{method:'POST'}),env)).status,405);
  assert.equal(await (await handler(request('unknown?url=https://other.example'),env)).text(),'static');
  assert.equal(upstreamCalls,1);assert.equal(staticCalls,1);
});

test('media failures and HTML login responses produce retryable errors, not fake audio', async () => {
  const {createMediaHandler} = await modulePromise;
  for (const fetcher of [async()=>{throw new Error('offline');},
    async()=>new Response('<html>login</html>',{headers:{'Content-Type':'text/html'}}),
    async()=>new Response('forbidden',{status:403})]) {
    const result=await createMediaHandler(fetcher)(request('gwen-voice'),{});
    assert.equal(result.status,503);assert.equal(result.headers.get('Cache-Control'),'no-store');
    assert.equal(result.headers.get('Retry-After'),'30');assert.ok((await result.json()).error);
  }
});

test('existing fonts and exact MediaPipe version are local, with original licence files', () => {
  const root=join(__dirname,'../dist');
  const html=readFileSync(join(root,'index.html'),'utf8');
  const gesture=readFileSync(join(root,'gesture-controls.js'),'utf8');
  assert.ok(!/fonts\.(?:googleapis|gstatic)\.com/.test(html));
  assert.ok(!/cdn\.jsdelivr|storage\.googleapis/.test(gesture));
  assert.ok(gesture.includes('assets/vendor/mediapipe/1.2.3'));
  const css=readFileSync(join(root,'assets/vendor/fonts/winter-fonts.css'),'utf8');
  assert.ok(!/https?:\/\//.test(css));
  for (const family of ['Allura','Cormorant Garamond','DM Sans','Caveat','Noto Serif SC']) {
    assert.ok(css.includes("font-family: '"+family+"'"));
  }
  for (const path of ['mediapipe/1.2.3/vision_bundle.mjs',
    'mediapipe/1.2.3/wasm/vision_wasm_internal.wasm',
    'mediapipe/models/hand_landmarker.float16-v1.task',
    'mediapipe/LICENSE','fonts/licenses/notoserifsc-OFL.txt']) {
    assert.ok(existsSync(join(root,'assets/vendor',path)),path);
  }
});

test('Letter redirects only to the two chosen free, full-length streams',async()=>{
  const {createMediaHandler}=await modulePromise;
  for(const [path,id] of [['letter-first','7553552672251971585'],['letter-second','7703813057077086260']]){
    const song={track_id:id, status_code:0, hasCopyright:true, group_playable_level:'free', encrypt:false, duration:250, previewStart:0, previewEnd:250, url:'https://v5-luna.douyinvod.com/test'};
    let changes={},count=0;
    const handle=createMediaHandler(async(url,options)=>{
      ++count;
      assert.equal(url,'https://music.douyin.com/qishui/share/track?track_id='+id);
      assert.equal(new Headers(options.headers).get('Cookie'),null);
      const data={loaderData:{track_page:{audioWithLyricsOption:{...song,...changes}}}};
      return new Response('<script>_ROUTER_DATA = '+JSON.stringify(data)+';</script>',{headers:{'content-type':'text/html'}});
    });
    const ok=await handle(request(path+'?url=ignored',{headers:{Cookie:'test'}}),{});
    assert.equal(ok.status,302);
    assert.equal(ok.headers.get('location'),song.url);
    assert.equal(ok.headers.get('cache-control'),'no-store');
    assert.equal((await handle(request(path,{method:'POST'}),{})).status,405);
    assert.equal(count,1);
    for(changes of [{track_id:'other'},{encrypt:true},{group_playable_level:'paid'},{previewEnd:30},{hasCopyright:false},{url:'https://douyinvod.com.example.org/test'}]){
      const failed=await handle(request(path),{});
      assert.equal(failed.status,503);assert.equal(failed.headers.get('location'),null);
    }
  }
});
