import {createHash} from 'node:crypto';
import {readFile, readdir, stat} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {resolve, join, relative} from 'node:path';

const root = fileURLToPath(new URL('../../dist/', import.meta.url));
const files = [];
async function visit(directory) {
  for (const entry of await readdir(directory, {withFileTypes: true})) {
    const path = join(directory, entry.name);
    if (entry.isDirectory()) await visit(path);
    else if (entry.isFile()) files.push({path: relative(root, path), bytes: (await stat(path)).size});
    else throw new Error('Unsupported deployment entry: ' + path);
  }
}
await visit(root);
if (files.length > 20000) throw new Error('Cloudflare Free limit: 20,000 files');
for (const file of files) {
  if (file.bytes > 25 * 1024 * 1024) throw new Error('Asset exceeds 25 MiB: ' + file.path);
  // Permit just the reviewed public instrumental. The private recording stays off Git.
  if (file.path === 'assets/for-winter.mp3') {
    const digest = createHash('sha256').update(await readFile(resolve(root,file.path))).digest('hex');
    if (digest !== '2970a89065886f4e33a0df8eaaa9fbbfe770997a41faeb32bb47bf0dff0eede7') throw new Error('Unexpected replacement of the public score');
    continue;
  }
  if (/\.(m4a|aac|mp3|wav)$/i.test(file.path)) throw new Error('Do not publish private audio in static assets: ' + file.path);
}
const manifest = JSON.parse(await readFile(resolve(root, 'assets/vendor/manifest.json')));
for (const file of manifest.files) {
  const data = await readFile(resolve(root, file.path));
  if (data.length !== file.bytes || createHash('sha256').update(data).digest('hex') !== file.sha256) {
    throw new Error('Dependency integrity mismatch: ' + file.path);
  }
}
const html = await readFile(resolve(root, 'index.html'), 'utf8');
if (/https:\/\/fonts\.(googleapis|gstatic)\.com/.test(html)) throw new Error('Remote Google font dependency remains');
for (const name of ['index.html', 'night-bloom.html', '_worker.js', '_routes.json', '_headers',
                    'our-world/index.html', 'assets/letters/finite-time.json']) {
  await stat(resolve(root, name));
}
const routes = JSON.parse(await readFile(resolve(root, '_routes.json')));
if (JSON.stringify(routes.include) !== JSON.stringify(['/api/gwen-voice', '/api/pretty-preview', '/api/letter-first', '/api/letter-second'])) {
  throw new Error('Keep static page requests outside the Functions quota');
}
console.log(JSON.stringify({passed: true, files: files.length,
  bytes: files.reduce((sum, file) => sum + file.bytes, 0),
  largest: files.reduce((a, b) => a.bytes > b.bytes ? a : b),
  verifiedDependencies: manifest.files.length, ourWorldRetained: true,
  privateAudioInStaticAssets: false}, null, 2));
