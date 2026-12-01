/* Scene surfaces move in winter-film. This file owns foreground entrances and pause state. */
(() => {
  'use strict';
  const shell = document.getElementById('main');
  const cosmos = document.getElementById('winter-cosmos-dialog');
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const motion = new Set();
  const shown = new WeakSet();
  const quiet = () => reduce.matches || shell.dataset.motion === 'off';
  let current = '';

  function animate(element, keyframes, options = {}) {
    if (!element || quiet() || document.hidden) return;
    const action = element.animate(keyframes,{
      duration:760,easing:'cubic-bezier(.18,.76,.24,1)',...options
    });
    motion.add(action);
    action.finished.catch(() => {}).finally(() => motion.delete(action));
  }
  function reveal(element, delay=0) {
    animate(element,[
      {opacity:0,translate:'0 13px',clipPath:'inset(15% 0 0 0)'},
      {opacity:1,translate:'0 0',clipPath:'inset(0% 0 0 0)'}
    ],{delay,fill:'backwards'});
  }
  function enter(key) {
    if (!key || key === 'home') return;
    for (const action of motion) action.cancel();
    motion.clear();
    current = key;
    shell.dataset.entrance = key;
    if (key === 'about') {
      reveal(document.querySelector('.winter-about-context'),145);
      document.querySelectorAll('.winter-about-card-image').forEach((image,i) => {
        animate(image,[{opacity:0,translate:'0 24px',rotate:'3deg'},{opacity:1,translate:'0 0',rotate:'0deg'}],
          {delay:Math.abs(i-3)*85+80,duration:870,fill:'backwards'});
      });
    } else if (key.startsWith('journey')) {
      reveal(document.querySelector('.journey-heading'),80);
    } else if (key === 'envelope') {
      reveal(document.querySelector('.letter-kicker'),80);
      animate(document.querySelector('.envelope-scene'),[{opacity:.2,translate:'0 14px'},{opacity:1,translate:'0 0'}],{duration:950});
      reveal(document.querySelector('.destination-love-note'),270);
    } else if (key === 'cake') {
      reveal(document.querySelector('.grand-cake-intro'),140);
    } else if (key === 'finale') {
      reveal(document.querySelector('.finale-story h2'),50);
      reveal(document.querySelector('.finale-help'),180);
      animate(document.querySelector('.finale-polaroid-mat'),[{opacity:.1,translate:'0 22px'},{opacity:1,translate:'0 0'}],{delay:160,duration:950,fill:'backwards'});
    } else if (key === 'gallery') {
      reveal(document.querySelector('.cosmos-gallery-head'),40);
      document.querySelectorAll('.photo-memory').forEach((photo,i) => {
        animate(photo,[{opacity:0,translate:`${i%2?8:-8}px ${14+i%4*3}px`},{opacity:1,translate:'0 0'}],
          {delay:(i%7)*48,duration:850,fill:'backwards'});
      });
    } else if (key === 'letter') {
      reveal(document.querySelector('.letter-page-header'),80);
      reveal(document.querySelector('.letter-lake'),190);
      reveal(document.querySelector('.country-selector'),290);
    } else if (key === 'afterword') {
      animate(document.querySelector('.afterword-heading'),[
        {clipPath:'inset(0 100% 0 0)',opacity:.2},{clipPath:'inset(0 0% 0 0)',opacity:1}
      ],{duration:980});
    }
  }
  const roots = [document.getElementById('journey-afterword'),document.getElementById('letter-page')];
  for (const root of roots) {
    const observer = new IntersectionObserver(entries => {
      for (const {target,isIntersecting} of entries) {
        if (!isIntersecting || shown.has(target) || root.hidden) continue;
        shown.add(target);
        reveal(target,80);
      }
    },{root,threshold:.12});
    root.querySelectorAll('.afterword-line,.afterword-final,.gwen-afterword-ink,.memory-letter-text').forEach(line => observer.observe(line));
  }
  function pause() {
    const disabled = quiet();
    const stopped = document.hidden || shell.dataset.motionPaused === 'true';
    shell.dataset.ambient = disabled ? 'off' : stopped ? 'paused' : 'on';
    cosmos.dataset.ambient = disabled ? 'off' : document.hidden || !document.getElementById('cosmos-photo-lightbox').hidden ? 'paused' : 'on';
    for (const action of motion) {
      if (disabled) action.cancel();
      else if (document.hidden) action.pause();
      else if (action.playState === 'paused') action.play();
    }
  }
  document.addEventListener('winter:scene-enter',event => {
    const to = event.detail.to;
    enter(to === 'destination' ? 'envelope' : to === 'journey' ? 'journey' : to);
  });
  document.addEventListener('winter:scene-ready',event => {
    if (shell.dataset.transition === 'out' || event.detail.key === current) return;
    // Scrolling between travel stops changes the horizon without moving the prose.
    if (event.detail.key.startsWith('journey-') && current.startsWith('journey')) return;
    enter(event.detail.key);
  });
  document.addEventListener('visibilitychange',pause);
  reduce.addEventListener('change',pause);
  new MutationObserver(pause).observe(shell,{attributes:true,attributeFilter:['data-motion','data-motion-paused']});
  new MutationObserver(pause).observe(document.getElementById('cosmos-photo-lightbox'),{attributes:true,attributeFilter:['hidden']});
  const cake = document.getElementById('cake-page');
  const flames = () => {
    const count = cake.querySelectorAll('.grand-candle-flame.candle-is-lit').length;
    cake.style.setProperty('--candle-glow',String(count/5));
  };
  new MutationObserver(flames).observe(cake,{subtree:true,attributes:true,attributeFilter:['class','data-cake-state']});
  flames();pause();
})();
