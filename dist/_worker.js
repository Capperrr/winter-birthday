// Cloudflare Pages advanced mode. The private recording remains outside Git.
// Only explicit audio routes invoke this Worker. Static assets bypass it.
const sources = new Map([
  ['/api/gwen-voice', {
    url: 'https://winter-birthday-voice-gwen5007-7871.vercel.app/api/gwen-voice',
    private: true
  }],
  ['/api/pretty-preview', {
    url: 'https://audio-ssl.itunes.apple.com/itunes-assets/AudioPreview221/v4/82/2f/71/822f7108-b867-9ac7-ed6c-b376f692a3e8/mzaf_5371073073296748110.plus.aac.p.m4a',
    private: false
  }]
]);

// Resolve only the two public, free-to-play share pages. The audio streams
// directly from the provider. Don't persist expiring URLs or proxy audio files.
const songs = new Map([
  ['/api/letter-first', '7553552672251971585'],
  ['/api/letter-second', '7703813057077086260']
]);

async function songRedirect(id, request, fetcher) {
  const headers = new Headers({
    'Cache-Control': 'no-store',
    'Referrer-Policy': 'no-referrer',
    'X-Content-Type-Options': 'nosniff'
  });
  if (!['GET', 'HEAD'].includes(request.method)) {
    headers.set('Allow', 'GET, HEAD');
    return new Response(null, {status:405, headers});
  }
  try {
    const page = await fetcher('https://music.douyin.com/qishui/share/track?track_id=' + id, {
      method:'GET', redirect:'manual', headers:{Accept:'text/html'}, signal:AbortSignal.timeout(12000)
    });
    if (!page.ok || !/^text\/html/i.test(page.headers.get('content-type')||'')) throw Error('page');
    const html = await page.text();
    const match = /\b_ROUTER_DATA\s*=\s*(\{.+?\})\s*;\s*(?:function\s|<\/script>|$)/s.exec(html);
    if (!match) throw Error('data');
    const song = JSON.parse(match[1]).loaderData?.track_page?.audioWithLyricsOption;
    if (song?.track_id !== id || song.status_code !== 0 || !song.hasCopyright ||
        song.group_playable_level !== 'free' || song.encrypt !== false ||
        song.previewStart !== 0 || !song.duration || song.previewEnd !== song.duration) throw Error('playback');
    const media = new URL(song.url);
    if (media.protocol !== 'https:' || !media.hostname.endsWith('.douyinvod.com') ||
        media.username || media.password || media.port) throw Error('stream');
    headers.set('Location', media.href);
    return new Response(null,{status:302,headers});
  } catch {
    headers.set('Retry-After','10');
    return new Response(null,{status:503,headers});
  }
}

export function createMediaHandler(fetcher = globalThis.fetch.bind(globalThis)) {
  return async function handle(request, env) {
    const path = new URL(request.url).pathname;
    if (songs.has(path)) return songRedirect(songs.get(path),request,fetcher);
    const source = sources.get(path);
    if (!source) return env.ASSETS.fetch(request);
    const headers = new Headers({
      'Cache-Control': source.private ? 'private, no-store' : 'public, max-age=3600',
      'Cross-Origin-Resource-Policy': 'same-origin',
      'X-Content-Type-Options': 'nosniff'
    });
    if (!['GET', 'HEAD'].includes(request.method)) {
      headers.set('Allow', 'GET, HEAD');
      return new Response(null, {status: 405, headers});
    }
    const forwarded = new Headers();
    for (const name of ['Range', 'If-Range', 'If-None-Match']) {
      if (request.headers.has(name)) forwarded.set(name, request.headers.get(name));
    }
    let stage = 'timeout-setup';
    try {
      // A fixed upstream, never an arbitrary URL, cookie or client credential.
      const signal = AbortSignal.timeout(20000);
      stage = 'upstream-fetch';
      const upstream = await fetcher(source.url, {
        // Workers before 2026-12-22 need a flag for redirect:"error".
        // Manual mode works across runtimes; the allowlist below rejects 3xx.
        method: request.method, headers: forwarded, redirect: 'manual',
        signal
      });
      stage = 'upstream-status-' + upstream.status;
      if (![200, 206, 304, 416].includes(upstream.status)) throw new Error('Upstream unavailable');
      stage = 'upstream-content-type';
      if ([200, 206].includes(upstream.status) &&
          !/^(audio\/|application\/octet-stream)/i.test(upstream.headers.get('Content-Type') || '')) {
        throw new Error('Unexpected media response');
      }
      for (const name of ['Content-Type', 'Content-Length', 'Content-Range',
                           'Accept-Ranges', 'ETag', 'Last-Modified', 'Content-Disposition']) {
        if (upstream.headers.has(name)) headers.set(name, upstream.headers.get(name));
      }
      stage = 'response-stream';
      const body = request.method === 'HEAD' || upstream.status === 304 ? null : upstream.body;
      return new Response(body, {status: upstream.status, headers});
    } catch (error) {
      headers.set('Cache-Control', 'no-store');
      headers.set('Content-Type', 'application/json; charset=utf-8');
      headers.set('Retry-After', '30');
      // Safe operational diagnostics; never expose an upstream body, credential or stack.
      headers.set('X-Winter-Media-Stage', stage);
      headers.set('X-Winter-Media-Error',
        /illegal invocation/i.test(error?.message || '') ? 'receiver-binding' :
        error?.name === 'TimeoutError' ? 'timeout' : 'unavailable');
      return new Response(JSON.stringify({error: '音频暂时无法加载，请稍后重试。'}),
                          {status: 503, headers});
    }
  };
}

export default {fetch: createMediaHandler()};
