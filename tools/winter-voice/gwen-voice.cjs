const { createDecipheriv, createHash, timingSafeEqual } = require('node:crypto');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');

const cookieName = '__Secure-winter-voice';
const endpoint = '/api/gwen-voice';
const privateFiles = join(__dirname, '../private');
const contentType = 'audio/mp4';

function keyFrom(value, digest) {
  if (!/^[A-Za-z0-9_-]{43}$/.test(value || '')) return null;
  const key = Buffer.from(value, 'base64url');
  const hashed = createHash('sha256').update(key).digest();
  return timingSafeEqual(hashed, digest) ? key : null;
}

function byteRange(value, size) {
  const match = /^bytes=(\d*)-(\d*)$/.exec(value);
  if (!match || !match[1] && !match[2]) return null;
  const start = match[1] ? Number(match[1]) : Math.max(0, size - Number(match[2]));
  const end = match[1] && match[2] ? Math.min(size - 1, Number(match[2])) : size - 1;
  return Number.isSafeInteger(start) && start < size && end >= start ? { start, end } : null;
}

function handler(req, res) {
  res.setHeader('Cache-Control', 'private, no-store');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Cross-Origin-Resource-Policy', 'same-origin');
  try {
    const digest = readFileSync(join(privateFiles, 'digest.bin'));
    if (req.method === 'POST') {
      const token = /^Bearer ([A-Za-z0-9_-]{43})$/.exec(req.headers.authorization || '')?.[1];
      if (!keyFrom(token, digest)) return res.writeHead(403).end();
      res.setHeader('Set-Cookie', `${cookieName}=${token}; Path=${endpoint}; Max-Age=86400; HttpOnly; Secure; SameSite=Strict`);
      return res.writeHead(204).end();
    }
    if (req.method !== 'GET' && req.method !== 'HEAD') {
      return res.writeHead(405, { Allow: 'GET, HEAD, POST' }).end();
    }
    const token = req.headers.cookie?.split(/;\s*/).find(value => value.startsWith(`${cookieName}=`))?.slice(cookieName.length + 1);
    const key = keyFrom(token, digest);
    if (!key) return res.writeHead(403).end();

    const sealed = readFileSync(join(privateFiles, 'gwen-voice.enc'));
    const decipher = createDecipheriv('aes-256-gcm', key, sealed.subarray(0,12));
    decipher.setAuthTag(sealed.subarray(12,28));
    const playable = Buffer.concat([decipher.update(sealed.subarray(28)), decipher.final()]);
    const headers = { 'Content-Type': contentType, 'Accept-Ranges': 'bytes' };
    if (!req.headers.range) {
      return res.writeHead(200, { ...headers, 'Content-Length': playable.length })
        .end(req.method === 'HEAD' ? undefined : playable);
    }
    const range = byteRange(req.headers.range, playable.length);
    if (!range) return res.writeHead(416, { 'Content-Range': `bytes */${playable.length}` }).end();
    const { start, end } = range;
    return res.writeHead(206, {
      ...headers, 'Content-Length': end - start + 1, 'Content-Range': `bytes ${start}-${end}/${playable.length}`
    }).end(req.method === 'HEAD' ? undefined : playable.subarray(start, end + 1));
  } catch (_) {
    return res.writeHead(503).end();
  }
}

module.exports = handler;
