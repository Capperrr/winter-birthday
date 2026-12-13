/* A first-visit demonstration, with an explicit way to read it again. */
(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const page = $('cake-page'), shell = $('main'), guide = $('winter-cake-guide');
  const help = $('winter-cake-help'), start = $('cake-guide-start');
  const camera = $('winter-cake-camera-enable');
  if (!page || !shell || !guide || !help || !camera) return;
  const key = 'winter-cake-guide-seen-v1';
  let seen = false;
  try { seen = sessionStorage.getItem(key) === 'true'; } catch {}
  const current = () => shell.dataset.destination === 'cake' && !page.hidden && page.dataset.cakeState === 'unlit';
  function markSeen() { seen = true; try { sessionStorage.setItem(key, 'true'); } catch {} }
  function dismiss() { markSeen(); if (guide.open) guide.close(); }
  function show() {
    if (!current() || guide.open) return;
    start.textContent = window.WINTER_GESTURES?.active ? '知道了，继续点火' : '开启镜头，开始点火';
    guide.showModal();
    document.dispatchEvent(new CustomEvent('winter:cake-guide-shown'));
    $('cake-guide-title').focus({preventScroll:true});
  }
  function sync() {
    help.hidden = !current();
    if (!current()) { if (guide.open) guide.close(); return; }
    if (!seen && page.dataset.sceneReady === 'true' && !document.querySelector('dialog[open]') && document.body.dataset.ourWorldOpen !== 'true') show();
  }
  help.addEventListener('click', show);
  $('cake-guide-close').addEventListener('click', dismiss);
  $('cake-guide-later').addEventListener('click', dismiss);
  guide.addEventListener('cancel', markSeen);
  guide.addEventListener('click', event => {
    const r = guide.getBoundingClientRect();
    if (event.target === guide && (event.clientX < r.left || event.clientX > r.right || event.clientY < r.top || event.clientY > r.bottom)) dismiss();
  });
  start.addEventListener('click', () => {
    dismiss();
    // Keep permission within this native tap; do not await a fetch or animation.
    if (!window.WINTER_GESTURES?.active && !camera.disabled) camera.click();
  });
  camera.addEventListener('click', markSeen);
  new MutationObserver(sync).observe(page, {attributes:true, attributeFilter:['hidden','data-scene-ready','data-cake-state']});
  new MutationObserver(sync).observe(shell, {attributes:true, attributeFilter:['data-destination']});
  new MutationObserver(sync).observe(document.body, {attributes:true, attributeFilter:['data-our-world-open']});
  sync();
})();
