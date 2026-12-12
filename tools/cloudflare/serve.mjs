// Development adapter for the actual Pages Worker. No audio is saved to disk.
// Use Node 24+ with --use-env-proxy --use-system-ca in a proxied environment.
import {createServer} from 'node:http';
import {createReadStream} from 'node:fs';
import {stat} from 'node:fs/promises';
import {Readable} from 'node:stream';
import {resolve, extname, sep} from 'node:path';
import {fileURLToPath} from 'node:url';
import worker from '../../dist/_worker.js';

const root = resolve(fileURLToPath(new URL('../../dist/', import.meta.url)));
const port = Number(process.env.PORT || 4310);
let failVoiceOnce = process.env.WINTER_VOICE_FAIL_ONCE === '1';
const types = {'.html':'text/html; charset=utf-8', '.css':'text/css; charset=utf-8',
  '.js':'text/javascript; charset=utf-8', '.mjs':'text/javascript; charset=utf-8',
  '.json':'application/json', '.svg':'image/svg+xml', '.webp':'image/webp',
  '.png':'image/png', '.jpg':'image/jpeg', '.jpeg':'image/jpeg',
  '.wasm':'application/wasm', '.woff2':'font/woff2', '.mp4':'video/mp4'};

const env = {ASSETS: {async fetch(request) {
  try {
    let path = decodeURIComponent(new URL(request.url).pathname);
    if (path.endsWith('/')) path += 'index.html';
    const target = resolve(root, '.' + path);
    if (!target.startsWith(root + sep) || /\/(?:_worker\.js|_routes\.json|_headers)$/.test(path)) {
      return new Response('Not found', {status:404});
    }
    const info = await stat(target);
    if (!info.isFile()) return new Response('Not found', {status:404});
    const body = request.method === 'HEAD' ? null : Readable.toWeb(createReadStream(target));
    return new Response(body, {headers: {
      'Content-Type': types[extname(target)] || 'application/octet-stream',
      'Content-Length': String(info.size), 'Cache-Control':'no-cache'
    }});
  } catch {return new Response('Not found', {status:404});}
}}};
createServer(async (req, res) => {
  try {
    // Opt-in local regression fixture. It is never included in the Pages Worker.
    if (failVoiceOnce && req.url.startsWith('/api/gwen-voice')) {
      failVoiceOnce = false;
      res.writeHead(503, {'Content-Type':'application/json','Cache-Control':'no-store'});
      res.end('{"error":"temporary local test failure"}');
      return;
    }
    const request = new Request(new URL(req.url, 'http://127.0.0.1:' + port),
                                {method:req.method, headers:req.headers});
    const response = await worker.fetch(request, env);
    res.writeHead(response.status, Object.fromEntries(response.headers));
    if (response.body) Readable.fromWeb(response.body).on('error', () => res.destroy()).pipe(res);
    else res.end();
  } catch {res.writeHead(500).end('Local adapter error');}
}).listen(port, '127.0.0.1', () => console.log('Local Pages adapter: http://127.0.0.1:' + port));
