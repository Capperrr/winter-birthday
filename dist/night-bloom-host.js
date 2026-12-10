const shell = document.getElementById('main');
const frame = document.getElementById('night-bloom-frame');
const cosmos = document.getElementById('winter-cosmos-dialog');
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
  const covered = document.body.dataset.ourWorldOpen === 'true' || cosmos.open;
  // Do not create a new Home WebGL/iframe surface behind a closing atlas top layer.
  // The body observer starts it after the chapter transition actually releases it.
  if (isHome && !covered && !frame.getAttribute('src')) frame.src = frame.dataset.src;
  scene()?.setActive(isHome && !covered);

}
new MutationObserver(syncScene).observe(shell, { attributes: true, attributeFilter: ['data-page'] });
new MutationObserver(syncScene).observe(document.body, { attributes: true, attributeFilter: ['data-our-world-open'] });
new MutationObserver(syncScene).observe(cosmos, { attributes: true, attributeFilter: ['open'] });
frame.addEventListener('load', () => { syncScene(); syncVoice(); });

syncScene();
