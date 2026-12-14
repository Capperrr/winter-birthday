(() => {
  const shell = document.querySelector('#main'), old = document.getElementById('journey-page');
  if (!shell || !old || !window.HTMLDialogElement) return;
  const frame = document.createElement('iframe'), box = document.createElement('dialog');
  box.id = 'winter-passage';
  box.setAttribute('aria-label','你走过的路，我陪你再走一遍');
  frame.title = 'Winter Birthday · 五站旅程';
  frame.setAttribute('allow','autoplay');
  box.append(frame);
  document.body.append(box);
  const style = document.createElement('style');
  style.textContent = `#winter-passage{position:fixed;inset:0;background:#040909 url(./passage/grove.webp) center/cover;width:100%;height:100%;max-height:none;max-width:none;margin:0;border:none;border-radius:0;overflow:hidden;padding:0;color:#fff}
  #winter-passage::backdrop{background:#030608}#winter-passage iframe{display:block;width:100%;height:100%;border:none;background:#040909}
  #winter-passage:not([open]){display:none!important}
  #main #panel-about #journey-page{height:0!important;min-height:0!important;max-height:0!important;opacity:0!important;overflow:hidden!important;margin:0!important;padding:0!important;pointer-events:none!important}
  #main #about-journey-bridge{min-height:min(72svh,620px);background:linear-gradient(180deg,#050c0ebf,#06151359 45%,#030b0dd9),url(./passage/grove.webp) 50% 54% /cover;color:#fff;isolation:isolate;position:relative;border:0;border-radius:0}
  #main #about-journey-bridge .about-idea-emblem{display:none}#main #about-journey-bridge :is(p,h2){color:#fffef6;text-shadow:0 2px 14px #0008}#main #about-journey-bridge #open-journey{background:transparent;color:white;border:0;border-bottom:1px solid #f3ecda99;padding:10px 0;border-radius:0;box-shadow:none}`;
  document.head.append(style);
  old.inert = true;
  const leave = (to='about') => {
    if(box.open) box.close();
    if(to==='destination') document.getElementById('tab-destination').click();
    else document.dispatchEvent(new CustomEvent('winter:about-section-request',{detail:'photos'}));
    setTimeout(()=>{if(shell.dataset.route==='journey')location.hash=to},850);
  };
  function sync() {
    if (shell.dataset.route === 'journey') {
      if (!box.open) {
        frame.src = new URL('./passage/scene.html'+(shell.dataset.motion==='off'?'?still=1':''),document.baseURI).href;
        box.showModal();
        frame.focus();
      }
    } else {
      if(box.open) box.close();
      if(frame.hasAttribute('src')) frame.removeAttribute('src');
    }
  }
  box.addEventListener('cancel',e=>{e.preventDefault();leave()});
  window.addEventListener('message',e=>{
    if(e.origin!==location.origin || e.source!==frame.contentWindow || !box.open)return;
    if(e.data==='passage:about')leave();
    if(e.data==='passage:destination')leave('destination');
  });
  new MutationObserver(sync).observe(shell,{attributes:true,attributeFilter:['data-route']});
  sync();
})();
