import { setupHomePrints } from './home-prints.js';

const shell = document.getElementById('main');
const frame = document.getElementById('night-bloom-frame');
const album = document.getElementById('home-photographs');
const viewer = document.getElementById('home-photo-viewer');
const openPhotos = document.getElementById('home-photos-toggle');
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
const motionOff = () => reducedMotion.matches || shell.dataset.motion === 'off';
const printedPhotos = setupHomePrints(album, motionOff);
const voice = new Audio();
voice.preload = 'metadata';
voice.setAttribute('playsinline', '');
// Range-aware audio delivery lets Safari seek the original M4A metadata directly.
// play() runs in the tap itself, without waiting for an authentication fetch.
voice.src = './api/gwen-voice';
function discardLegacyVoiceLink() {
  if (!location.hash.startsWith('#home?')) return;
  if (new URLSearchParams(location.hash.slice(6)).has('voice'))
    history.replaceState(history.state, '', '#home');
}
discardLegacyVoiceLink();
window.addEventListener('hashchange', discardLegacyVoiceLink);

const scene = () => frame.contentWindow?.winterBloom;
function syncVoice() {
  const playing = !voice.paused && !voice.ended;
  scene()?.setVoicePlaying(playing);
  document.dispatchEvent(new CustomEvent('winter:voice-playing', { detail: playing }));
}
for (const event of ['play', 'pause', 'ended']) {
  voice.addEventListener(event, syncVoice);
}
voice.addEventListener('error', () => {
  voice.pause();
  syncVoice();
  scene()?.voiceNotice('录音暂时无法加载，请再点一次重试。');
});
let startingVoice = false;
document.addEventListener('winter:voice-toggle', async () => {
  if (!voice.paused && !voice.ended) { voice.pause(); return; }
  if (startingVoice) return;
  startingVoice = true;
  try {
    if (voice.error) voice.load();
    if (voice.ended) voice.currentTime = 0;
    await voice.play();
  } catch (error) {
    if (error.name === 'NotAllowedError') scene()?.voiceNotice('再轻点一次声波，就可以播放录音。');
    else scene()?.voiceNotice('这台设备暂时无法播放录音，请刷新后再试。');
  } finally {
    startingVoice = false;
    syncVoice();
  }
});
window.addEventListener('pagehide', event => {
  if (event.persisted) return;
  voice.pause();
});

function syncScene() {
  const isHome = shell.dataset.page === 'home';
  const covered = document.body.dataset.ourWorldOpen === 'true';
  // Do not create a new Home WebGL/iframe surface behind a closing atlas top layer.
  // The body observer starts it after the chapter transition actually releases it.
  if (isHome && !covered && !frame.getAttribute('src')) frame.src = frame.dataset.src;
  scene()?.setActive(isHome && !album.open && !covered);
  if (!isHome) {
    if (viewer.open) viewer.close();
    if (album.open) album.close();
  }

}
new MutationObserver(syncScene).observe(shell, { attributes: true, attributeFilter: ['data-page'] });
new MutationObserver(syncScene).observe(document.body, { attributes: true, attributeFilter: ['data-our-world-open'] });
frame.addEventListener('load', () => { syncScene(); syncVoice(); });

let printLayout = 0;
function layoutPrints() {
  if (!album.open || printLayout) return;
  printLayout = requestAnimationFrame(() => {
    printLayout = 0;
    if (album.open) printedPhotos.projectFlow(innerHeight);
  });
}
openPhotos.addEventListener('click', () => {
  album.showModal();
  album.scrollTop = 0;
  syncScene();
  layoutPrints();
});
album.addEventListener('close', () => {
  cancelAnimationFrame(printLayout);
  printLayout = 0;
  printedPhotos.reset();
  syncScene();
});
album.addEventListener('scroll', layoutPrints, { passive: true });
window.addEventListener('resize', layoutPrints);
album.querySelector('.home-photographs-close').addEventListener('click', () => album.close());
viewer.querySelector('button').addEventListener('click', () => viewer.close());
viewer.addEventListener('click', event => { if (event.target === viewer) viewer.close(); });
viewer.addEventListener('close', () => viewer.querySelector('img').removeAttribute('src'));
document.getElementById('home-photo-enter').addEventListener('click', () => {
  album.close();
  document.getElementById('tab-destination').click();
});

for (const print of album.querySelectorAll('.home-photo-print')) {
  const image = print.querySelector('img');
  const error = print.querySelector('.home-photo-error');
  function updateImage() {
    const failed = !image.naturalWidth;
    print.disabled = failed;
    error.hidden = !failed;
    if (failed) print.dataset.photoState = 'error';
  }
  image.addEventListener('load', updateImage);
  image.addEventListener('error', updateImage);
  if (image.complete) updateImage();
  print.addEventListener('click', event => {
    if (!printedPhotos.permitsClick(event, print) || print.disabled) return;
    const preview = viewer.querySelector('img');
    preview.src = image.currentSrc;
    preview.alt = image.alt;
    viewer.showModal();
  });
}
syncScene();
