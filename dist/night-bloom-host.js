const shell = document.getElementById('main');
const frame = document.getElementById('night-bloom-frame');
const cosmos = document.getElementById('winter-cosmos-dialog');
function createVoice() {
  const player = new Audio();
  player.id = 'winter-voice-player';
  player.preload = 'metadata';
  player.setAttribute('playsinline', '');
  player.setAttribute('webkit-playsinline', '');
  player.setAttribute('aria-hidden', 'true');
  player.className = 'winter-voice-player';
  document.body.appendChild(player);
  return player;
}
let voice = createVoice();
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

const scene = () => {
  try { return frame.contentWindow?.winterBloom; } catch { return null; }
};
const wechat = /MicroMessenger/i.test(navigator.userAgent);
const voiceTap = document.createElement('button');
voiceTap.id = 'winter-voice-tap';
voiceTap.type = 'button';
voiceTap.className = 'winter-voice-tap';
voiceTap.hidden = true;
voiceTap.setAttribute('aria-label', '播放 Gwen 的录音，2分43秒');
voiceTap.setAttribute('aria-pressed', 'false');
document.body.appendChild(voiceTap);
let childObserver, retry = 0, attempt = 0, startingVoice = false;
let lastError = '', lastTrustedTap = false, bridgeTried = false;
function placeVoiceTap() {
  const covered = document.body.dataset.ourWorldOpen === 'true' || cosmos.open;
  if (shell.dataset.page !== 'home' || covered) { voiceTap.hidden = true; return; }
  try {
    const child = frame.contentDocument;
    const sound = child?.getElementById('sound');
    if (!sound || !child.getElementById('ui')?.classList.contains('on')) {
      voiceTap.hidden = true; return;
    }
    // The visible V17 footer stays unchanged. Its actual touch target belongs to
    // this document, where the long-lived player receives a trusted native tap.
    const r = sound.getBoundingClientRect(), f = frame.getBoundingClientRect();
    const sx = f.width / frame.contentWindow.innerWidth;
    const sy = f.height / frame.contentWindow.innerHeight;
    const height = Math.max(44, r.height * sy);
    Object.assign(voiceTap.style, {
      left: (f.left + r.left * sx) + 'px',
      top: Math.max(0, Math.min(innerHeight - height, f.top + (r.top + r.height / 2) * sy - height / 2)) + 'px',
      width: r.width * sx + 'px', height: height + 'px'
    });
    voiceTap.hidden = r.width === 0 || f.height === 0;
    sound.tabIndex = -1;
    sound.setAttribute('aria-hidden', 'true');
  } catch { voiceTap.hidden = true; }
}
function syncVoice() {
  const playing = !voice.paused && !voice.ended;
  scene()?.setVoicePlaying(playing);
  voiceTap.setAttribute('aria-pressed', String(playing));
  voiceTap.setAttribute('aria-label', playing ? '暂停 Gwen 的录音' : '播放 Gwen 的录音，2分43秒');
  document.dispatchEvent(new CustomEvent('winter:voice-playing', { detail: playing }));
}
function listenVoice(player) {
 for (const event of ['play', 'pause', 'ended']) {
  player.addEventListener(event, () => { if (player === voice) syncVoice(); });
 }
 player.addEventListener('error', () => {
  if (player !== voice) return;
  lastError = 'media-' + (voice.error?.code || 'unknown');
  startingVoice = false;
  voice.pause();
  voiceTap.removeAttribute('aria-busy');
  syncVoice();
  scene()?.voiceNotice(wechat
    ? '录音暂未加载成功，再点声波重试。微信仍无法播放时，点右上角「…」在浏览器打开。'
    : '录音暂未加载成功。再点声波，会重新载入后播放。');
 });
 player.addEventListener('playing', () => {
  if (player !== voice) return;
  lastError = '';
  startingVoice = false;
  voiceTap.removeAttribute('aria-busy');
 });
 player.addEventListener('ended', () => {
  if (player !== voice) return;
  ++attempt;
  startingVoice = false;
  voiceTap.removeAttribute('aria-busy');
 });
}
listenVoice(voice);
function toggleVoice(event) {
  lastTrustedTap = Boolean(event?.isTrusted);
  if (!voice.paused && !voice.ended && !voice.error && !lastError && !startingVoice) { ++attempt; startingVoice = false; voice.pause(); return; }
  const ticket = ++attempt;
  const reload = Boolean(voice.error || startingVoice || lastError);
  if (reload) {
    voice.pause();
    if (voice.error) {
      // Release a failed decoder and attach a fresh player inside the next real tap.
      const old = voice, resume = old.currentTime;
      old.removeAttribute('src');
      old.load();
      old.remove();
      voice = createVoice();
      listenVoice(voice);
      const replacement = voice;
      if (resume > 0) replacement.addEventListener('loadedmetadata', () => {
        if (replacement === voice && Number.isFinite(replacement.duration))
          replacement.currentTime = Math.min(resume, replacement.duration - .1);
      }, {once:true});
    }
    // A fresh media URL also clears a webview's cached failed/partial response.
    voice.src = './api/gwen-voice?retry=' + (++retry);
    voice.load();
  }
  startingVoice = true;
  bridgeTried = false;
  voiceTap.setAttribute('aria-busy', 'true');
  if (voice.ended) voice.currentTime = 0;
  let playback;
  // Do not await a fetch or cross-frame message before this call.
  try { playback = voice.play(); } catch (error) { playback = Promise.reject(error); }
  Promise.resolve(playback).then(() => { if (ticket === attempt) lastError = ''; })
    .catch(error => {
      if (ticket !== attempt) return;
      lastError = error.name || 'playback';
      if (wechat && error.name === 'NotAllowedError' && !bridgeTried && window.WeixinJSBridge?.invoke) {
        bridgeTried = true;
        window.WeixinJSBridge.invoke('getNetworkType', {}, () => {
          if (ticket !== attempt) return;
          Promise.resolve(voice.play()).catch(() => scene()?.voiceNotice(
            '请点微信右上角「…」，选择在浏览器打开，再点声波播放。'));
        });
      } else scene()?.voiceNotice(wechat
        ? '再点声波重试。微信仍无法播放时，点右上角「…」在浏览器打开。'
        : '录音尚未开始播放，请再点一次声波重试。');
    }).finally(() => {
      if (ticket !== attempt) return;
      startingVoice = false;
      voiceTap.removeAttribute('aria-busy');
      syncVoice();
    });
  setTimeout(() => {
    if (ticket === attempt && startingVoice) scene()?.voiceNotice('正在载入录音；网络较慢时，再点声波可重新尝试。');
  }, 6500);
}
voiceTap.addEventListener('click', toggleVoice);
document.addEventListener('winter:voice-toggle', toggleVoice);
window.WINTER_VOICE = {
  diagnostics: () => ({playing: !voice.paused && !voice.ended, starting: startingVoice,
    error: lastError, mediaError: voice.error?.code || null, readyState: voice.readyState,
    retry, trustedTap: lastTrustedTap, wechat})
};
window.addEventListener('resize', placeVoiceTap, {passive:true});
window.visualViewport?.addEventListener('resize', placeVoiceTap, {passive:true});
new ResizeObserver(placeVoiceTap).observe(frame);
frame.addEventListener('load', () => {
  childObserver?.disconnect();
  try {
    childObserver = new MutationObserver(placeVoiceTap);
    childObserver.observe(frame.contentDocument.getElementById('ui'), {attributes:true, attributeFilter:['class']});
  } catch {}
  placeVoiceTap();
});
window.addEventListener('pagehide', event => {
  if (event.persisted) return;
  voice.pause();
});

function syncScene() {
  // A direct atlas link starts with a Home return route. Defer its WebGL
  // context until the atlas actually returns; both renderers need GPU memory.
  const isHome = shell.dataset.page === 'home' && !/^#our-world(?:\/|$)/.test(location.hash);
  const covered = document.body.dataset.ourWorldOpen === 'true' || cosmos.open;
  // Do not create a new Home WebGL/iframe surface behind a closing atlas top layer.
  // The body observer starts it after the chapter transition actually releases it.
  if (isHome && !covered && !frame.getAttribute('src')) frame.src = frame.dataset.src;
  scene()?.setActive(isHome && !covered);
  placeVoiceTap();

}
window.addEventListener('hashchange', syncScene);
window.addEventListener('popstate', syncScene);
new MutationObserver(syncScene).observe(shell, { attributes: true, attributeFilter: ['data-page'] });
new MutationObserver(syncScene).observe(document.body, { attributes: true, attributeFilter: ['data-our-world-open'] });
new MutationObserver(syncScene).observe(cosmos, { attributes: true, attributeFilter: ['open'] });
frame.addEventListener('load', () => { syncScene(); syncVoice(); });

syncScene();
