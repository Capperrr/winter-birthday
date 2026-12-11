// Cloudflare Pages advanced mode. The private recording remains outside Git.
// Only the two explicit audio routes invoke this Worker; static assets bypass it.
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

export function createMediaHandler(fetcher = globalThis.fetch.bind(globalThis)) {
  return async function handle(request, env) {
    const source = sources.get(new URL(request.url).pathname);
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
