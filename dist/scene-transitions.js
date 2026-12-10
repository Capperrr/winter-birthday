/* Routing commits after a short outgoing beat. Newer input always supersedes it. */
(() => {
  'use strict';
  const shell = document.getElementById('main');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  let serial = 0;
  let animations = [];
  const wait = milliseconds => new Promise(resolve => setTimeout(resolve,milliseconds));
  const disabled = () => reduced.matches || shell.dataset.motion === 'off';

  function content(route) {
    const selectors = {
      home:'#panel-home',about:'.winter-about-entry',journey:'.journey-heading',
      destination:'#envelope-stage',unlock:'.unlock-poem',cake:'.grand-cake-intro',
      letter:'.letter-page-header',afterword:'.afterword-copy',finale:'.finale-story',
      'private-letter':'#panel-private-letter'
    };
    return document.querySelector(selectors[route] || '#panel-home');
  }
  function cancelAnimations() {
    for (const animation of animations) animation.cancel();
    animations = [];
  }
  async function navigate({from,to,commit,element}) {
    const ticket = ++serial;
    cancelAnimations();
    if (!from || from === to || disabled()) {
      commit();
      window.WINTER_SCENES?.sync();
      shell.dataset.transition = 'idle';
      return;
    }
    shell.dataset.transition = 'out';
    const outgoing = element || content(from);
    if (outgoing) animations.push(outgoing.animate([
      {opacity:1,translate:'0 0'},
      {opacity:.2,translate:from === 'journey' ? '-12px 0' : '0 -11px'}
    ],{duration:190,easing:'cubic-bezier(.36,0,.62,1)',fill:'forwards'}));
    const ready = window.WINTER_SCENES?.prepare(to);
    await Promise.all([wait(175),Promise.race([ready,wait(600)])]);
    if (ticket !== serial) return;
    cancelAnimations();
    commit();
    window.WINTER_SCENES?.sync();
    shell.dataset.transition = 'in';
    document.dispatchEvent(new CustomEvent('winter:scene-enter',{detail:{from,to}}));
    await wait(760);
    if (ticket === serial) shell.dataset.transition = 'idle';
  }
  window.WINTER_TRANSITIONS = {navigate};
  reduced.addEventListener('change',() => {if(reduced.matches)cancelAnimations();});
  document.addEventListener('visibilitychange',() => {if(document.hidden)cancelAnimations();});
})();
