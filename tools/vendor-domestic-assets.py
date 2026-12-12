#!/usr/bin/env python3
"""Vendor existing browser dependencies without altering their content or quality.

Run explicitly when refreshing dependencies. Production builds use the committed
files and do not contact Google or jsDelivr. No private recording is downloaded.
"""
import concurrent.futures
import hashlib
import io
import json
from pathlib import Path
import re
import tarfile
import urllib.request

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / 'dist/assets/vendor'
VERSION = '1.2.3'
FONT_QUERY = ('family=Allura&family=Cormorant+Garamond:wght@400;500&'
              'family=DM+Sans:wght@400;500;600&family=Caveat:wght@400&'
              'family=Noto+Serif+SC:wght@400;500&display=swap')
UA = ('Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 '
      '(KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36')
records = []


def get(url):
    req = urllib.request.Request(url, headers={'User-Agent': UA})
    with urllib.request.urlopen(req, timeout=45) as response:
        return response.read()


def save(relative, data, source, license_name):
    dest = OUT / relative
    dest.parent.mkdir(parents=True, exist_ok=True)
    dest.write_bytes(data)
    return {'path': str(dest.relative_to(ROOT / 'dist')), 'bytes': len(data),
            'sha256': hashlib.sha256(data).hexdigest(), 'source': source,
            'license': license_name}


def fonts():
    source = 'https://fonts.googleapis.com/css2?' + FONT_QUERY
    css = get(source).decode()
    urls = sorted(set(re.findall(r'url\((https://fonts\.gstatic\.com/[^)]+)\)', css)))

    def font(url):
        data = get(url)
        if data[:4] != b'wOF2':
            raise ValueError('Expected the original WOFF2 font, not an HTML response')
        name = 'font-' + hashlib.sha256(data).hexdigest()[:20] + '.woff2'
        return url, name, save('fonts/' + name, data, url, 'SIL Open Font License 1.1')

    with concurrent.futures.ThreadPoolExecutor(max_workers=5) as pool:
        for url, name, record in pool.map(font, urls):
            css = css.replace(url, './' + name)
            records.append(record)
    records.append(save('fonts/winter-fonts.css', css.encode(), source,
                        'SIL Open Font License 1.1'))
    for family in ['allura', 'caveat', 'cormorantgaramond', 'dmsans', 'notoserifsc']:
        url = 'https://raw.githubusercontent.com/google/fonts/main/ofl/' + family + '/OFL.txt'
        records.append(save('fonts/licenses/' + family + '-OFL.txt', get(url), url,
                            'SIL Open Font License 1.1'))


def mediapipe():
    registry = 'https://registry.npmjs.org/@mediapipe/tasks-vision/' + VERSION
    meta = json.loads(get(registry))
    archive = get(meta['dist']['tarball'])
    expected = meta['dist'].get('shasum')
    if expected and hashlib.sha1(archive).hexdigest() != expected:
        raise ValueError('MediaPipe package integrity mismatch')
    wanted = {'vision_bundle.mjs', 'wasm/vision_wasm_internal.js',
              'wasm/vision_wasm_internal.wasm', 'wasm/vision_wasm_module_internal.js',
              'wasm/vision_wasm_module_internal.wasm'}
    with tarfile.open(fileobj=io.BytesIO(archive), mode='r:gz') as bundle:
        found = set()
        for member in bundle.getmembers():
            name = member.name.removeprefix('package/')
            if name in wanted:
                records.append(save('mediapipe/' + VERSION + '/' + name,
                                    bundle.extractfile(member).read(),
                                    meta['dist']['tarball'] + '#package/' + name,
                                    'Apache-2.0'))
                found.add(name)
        if found != wanted:
            raise ValueError('Missing MediaPipe assets: ' + str(wanted - found))
    license_url = 'https://raw.githubusercontent.com/google-ai-edge/mediapipe/master/LICENSE'
    records.append(save('mediapipe/LICENSE', get(license_url), license_url, 'Apache-2.0'))
    model = ('https://storage.googleapis.com/mediapipe-models/hand_landmarker/'
             'hand_landmarker/float16/1/hand_landmarker.task')
    records.append(save('mediapipe/models/hand_landmarker.float16-v1.task', get(model),
                        model, 'Apache-2.0; MediaPipe Hand Landmarker model'))


if __name__ == '__main__':
    fonts()
    mediapipe()
    manifest = {'version': 1, 'mediapipeVersion': VERSION,
                'note': 'Original dependency bytes. Private voice is not included.',
                'files': sorted(records, key=lambda record: record['path'])}
    (OUT / 'manifest.json').write_text(json.dumps(manifest, ensure_ascii=False, indent=2) + '\n')
    print(json.dumps({'files': len(records), 'bytes': sum(r['bytes'] for r in records)},
                     ensure_ascii=False))
