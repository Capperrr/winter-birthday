import { setupHomePrints } from './home-prints.js';

const shell = document.getElementById('main');
const frame = document.getElementById('night-bloom-frame');
const curtain = document.getElementById('home-chapter-transition');
const album = document.getElementById('home-photographs');
const viewer = document.getElementById('home-photo-viewer');
const openPhotos = document.getElementById('home-photos-toggle');
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
const motionOff = () => reducedMotion.matches || shell.dataset.motion === 'off';
const printedPhotos = setupHomePrints(album, motionOff);
const voice = new Audio();
voice.preload = 'none';
voice.setAttribute('playsinline', '');
const endpoint = './api/gwen-voice';
const lockedMessage = '这段录音需要 Gwen 分享的私人预览链接。';
let voiceFailure = '';
let unlockVoice;
let loadingVoice;
let voiceURL;

function prepareVoice() {
  if (voiceURL) return Promise.resolve(true);
  if (!loadingVoice) {
    loadingVoice = fetch(endpoint, { cache: 'no-store' }).then(async response => {
      if (response.status === 403) { voiceFailure = lockedMessage; return false; }
      if (!response.ok) throw new Error(`Voice HTTP ${response.status}`);
      const recording = await response.blob();
      if (!recording.size || recording.type !== 'audio/mp4') throw new Error('Unexpected voice format');
      // The original M4A keeps its movie metadata at the end. Give WebKit the
      // complete file so it can seek to that metadata before it starts playing.
      voiceURL = URL.createObjectURL(recording);
      voice.src = voiceURL;
      return true;
    }).catch(() => {
      voiceFailure = '录音暂时无法加载，请再试一次。';
      return false;
    }).finally(() => { loadingVoice = null; });
  }
  return loadingVoice;
}

// The share capability stays out of HTTP URLs and browser referrers.
function authorizeSharedVoice() {
  if (!location.hash.startsWith('#home?')) return;
  const capability = new URLSearchParams(location.hash.slice(6)).get('voice');
  if (!capability) return;
  history.replaceState(history.state, '', '#home');
  if (!/^[A-Za-z0-9_-]{43}$/.test(capability)) {
    voiceFailure = lockedMessage;
    return;
  }
  voiceFailure = '';
  unlockVoice = fetch(endpoint, {
    method: 'POST', headers: { Authorization: `Bearer ${capability}` }, cache: 'no-store'
  }).then(response => {
    if (response.status === 204) return prepareVoice();
    voiceFailure = lockedMessage;
    return false;
  }).catch(() => {
    voiceFailure = '暂时连不上录音，请重新打开私人链接。';
    return false;
  }).finally(() => { unlockVoice = null; });
}
authorizeSharedVoice();
window.addEventListener('hashchange', authorizeSharedVoice);

const scene = () => frame.contentWindow?.winterBloom;
function syncVoice() {
  const playing = !voice.paused && !voice.ended;
  scene()?.setVoicePlaying(playing);
  document.dispatchEvent(new CustomEvent('winter:voice-playing', { detail: playing }));
}
for (const event of ['play', 'pause', 'ended', 'error']) {
  voice.addEventListener(event, syncVoice);
}
let startingVoice = false;
document.addEventListener('winter:voice-toggle', async () => {
  if (!voice.paused && !voice.ended) { voice.pause(); return; }
  if (startingVoice) return;
  startingVoice = true;
  try {
    // With a share link the file is usually ready before the first tap, so
    // play() can run directly in the browser's user activation.
    if (!voiceURL && !await (unlockVoice || prepareVoice())) {
      scene()?.voiceNotice(voiceFailure);
      return;
    }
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
  if (event.persisted || !voiceURL) return;
  voice.pause();
  URL.revokeObjectURL(voiceURL);
});

let wasHome = shell.dataset.page === 'home';
let fade;
function syncScene() {
  const isHome = shell.dataset.page === 'home';
  if (isHome && !frame.getAttribute('src')) frame.src = frame.dataset.src;
  scene()?.setActive(isHome && !album.open);
  if (!isHome) {
    if (viewer.open) viewer.close();
    if (album.open) album.close();
  }
  if (isHome !== wasHome) {
    fade?.cancel();
    if (!isHome && !motionOff()) {
      fade = curtain.animate([{ opacity: 1 }, { opacity: 0 }], {
        duration: 480, easing: 'cubic-bezier(.25,.65,.32,1)'
      });
    }
    wasHome = isHome;
  }
}
new MutationObserver(syncScene).observe(shell, { attributes: true, attributeFilter: ['data-page'] });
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
