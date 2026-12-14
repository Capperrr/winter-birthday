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
  style.textContent = `#winter-passage{position:fixed;inset:0;background:#040909 url(./wild/wood.webp) center/cover;width:100%;height:100%;max-height:none;max-width:none;margin:0;border:none;border-radius:0;overflow:hidden;padding:0;color:#fff}
  #winter-passage::backdrop{background:#030608}#winter-passage iframe{display:block;width:100%;height:100%;border:none;background:#040909}
  #winter-passage:not([open]){display:none!important}
  #main #panel-about #journey-page{height:0!important;min-height:0!important;max-height:0!important;opacity:0!important;overflow:hidden!important;margin:0!important;padding:0!important;pointer-events:none!important}
  #winter-passage iframe{opacity:0;transition:opacity .4s ease}
  #winter-passage[data-ready] iframe{opacity:1}
  #winter-passage{background:#081c18 url(./wild/wood.webp) center / cover}
  @media(orientation:portrait){#winter-passage{background-image:url(./wild/wood-tall.webp)}}
  @media(prefers-reduced-motion:reduce){#winter-passage iframe{transition:none}}
  `;
  frame.addEventListener('load',()=>{if(box.open&&frame.hasAttribute('src'))box.dataset.ready='true'});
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
        delete box.dataset.ready;
        const url=new URL('./passage/scene.html?v=alpine25',document.baseURI);
        if(shell.dataset.motion==='off')url.searchParams.set('still','1');
        const stream=shell.querySelector('.wild .is-current[data-reel^="wood"] video');
        if(stream?.readyState>=2){
          const mark=stream.currentTime.toFixed(2);
          url.searchParams.set('at',mark);
          try{
            const still=document.createElement('canvas');
            still.width=960;still.height=Math.round(960*stream.videoHeight/stream.videoWidth);
            still.getContext('2d').drawImage(stream,0,0,still.width,still.height);
            box.style.backgroundImage='url('+still.toDataURL('image/jpeg',.88)+')';
          }catch{}
        }
        frame.src=url.href;
        box.showModal();
        frame.focus();
      }
    } else {
      if(box.open) box.close();
      box.style.backgroundImage='';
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
