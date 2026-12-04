const { createHash } = require('node:crypto');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');

// Deploy this function and the recording privately to Vercel, not to GitHub.
// Its public playback endpoint intentionally requires no listener token or cookie.
function byteRange(value, size) {
  const match = /^bytes=(\d*)-(\d*)$/.exec(value || '');
  if (!match || (!match[1] && !match[2])) return null;
  const first = match[1] ? Number(match[1]) : null;
  const last = match[2] ? Number(match[2]) : null;
  if ((first !== null && !Number.isSafeInteger(first)) ||
      (last !== null && !Number.isSafeInteger(last))) return null;
  const start = first === null ? Math.max(0, size - last) : first;
  const end = first !== null && last !== null ? Math.min(size - 1, last) : size - 1;
  return start >= 0 && start < size && end >= start ? { start, end } : null;
}

function createVoiceHandler({ readRecording = () => readFileSync(join(__dirname, '../private/gwen.m4a')) } = {}) {
  let cached;
  return function handler(req, res) {
    res.setHeader('Cache-Control', 'private, no-store');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Cross-Origin-Resource-Policy', 'same-origin');
    if (!['GET', 'HEAD'].includes(req.method)) return res.writeHead(405, { Allow: 'GET, HEAD' }).end();
    try {
      if (!cached) {
        const bytes = readRecording();
        if (!bytes.length) throw new Error('No recording');
        cached = { bytes, etag: '"' + createHash('sha256').update(bytes).digest('hex') + '"' };
      }
      const { bytes, etag } = cached;
      const headers = {
        'Content-Type': 'audio/mp4', 'Accept-Ranges': 'bytes', ETag: etag,
        'Content-Disposition': 'inline; filename="Gwen-for-Winter.m4a"'
      };
      const requested = req.headers.range && (!req.headers['if-range'] || req.headers['if-range'] === etag);
      if (!requested && req.headers['if-none-match'] === etag) return res.writeHead(304, headers).end();
      if (!requested) {
        return res.writeHead(200, { ...headers, 'Content-Length': bytes.length })
          .end(req.method === 'HEAD' ? undefined : bytes);
      }
      const range = byteRange(req.headers.range, bytes.length);
      if (!range) return res.writeHead(416, { 'Content-Range': `bytes */${bytes.length}` }).end();
      const { start, end } = range;
      return res.writeHead(206, {
        ...headers, 'Content-Length': end - start + 1,
        'Content-Range': `bytes ${start}-${end}/${bytes.length}`
      }).end(req.method === 'HEAD' ? undefined : bytes.subarray(start, end + 1));
    } catch {
      return res.writeHead(503, { 'Content-Type': 'application/json; charset=utf-8' })
        .end(JSON.stringify({ error: '录音暂时无法加载，请稍后重试。' }));
    }
  };
}

module.exports = createVoiceHandler();
module.exports.createVoiceHandler = createVoiceHandler;
