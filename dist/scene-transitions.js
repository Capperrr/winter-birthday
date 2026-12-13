/* One owner for route changes. An interrupted shot cannot commit a stale URL. */
(() => {
  'use strict';
  const shell=document.getElementById('main');
  const reduced=matchMedia('(prefers-reduced-motion:reduce)');
  const quiet=()=>document.hidden||reduced.matches||shell.dataset.motion==='off';
  const wait=ms=>new Promise(resolve=>setTimeout(resolve,ms));
  let serial=0, dissolve=null;
  const effects=new Set();

  function cancel(){
    serial++;
    dissolve?.skipTransition();
    dissolve=null;
    for(const effect of effects)effect.cancel();
    effects.clear();
    shell.dataset.transition='idle';
  }
  function enter(to){
    const group={
      about:['.winter-about-entry-kicker','.winter-about-context h2','.winter-about-context .winter-about-current-name'],
      notes:['.about-heading h2','.about-reading-hint'],
      destination:['.letter-kicker','.destination-love-note','.letter-postscript'],
      unlock:['.unlock-overline','.unlock-name','.unlock-help'],
      letter:['.letter-page-header h2','.country-selector','.memory-note:not([hidden])'],
      afterword:['.afterword-overline','.afterword-heading h2'],
      finale:['#birthday-finale-title','.finale-help']
    };
    (group[to]||[]).forEach((selector,i)=>{
      const el=shell.querySelector(selector);
      if(!el?.getClientRects().length)return;
      const effect=el.animate([{opacity:.25,translate:'0 11px'},{opacity:1,translate:'0 0'}],
        {duration:650,delay:65*i,easing:'cubic-bezier(.18,.77,.2,1)',fill:'backwards'});
      effects.add(effect);
      effect.finished.catch(()=>{}).then(()=>effects.delete(effect));
    });
  }
  async function navigate({from,to,commit}){
    cancel();
    const ticket=serial;
    // Journey has its own scroll choreography. Never snapshot a scroller
    // halfway through its travel, or a permission prompt above the camera.
    const scroll=to==='journey'&&from==='about';
    if(!from||from===to||quiet()||scroll){
      commit();
      window.WINTER_SCENES?.sync();
      return;
    }
    shell.dataset.transition='out';
    const ready=window.WINTER_SCENES?.prepare(to);
    const optical=!!document.startViewTransition && from!=='cake' && to!=='cake' && from!=='unlock';
    const view=document.getElementById('page-content');
    if(!optical)effects.add(view.animate([{opacity:1},{opacity:.22}],{duration:165,fill:'forwards',easing:'ease-in'}));
    await Promise.all([wait(optical?50:155),Promise.race([ready,wait(255)])]);
    if(ticket!==serial)return;
    let applied=false;
    const switchPage=async()=>{
      if(ticket!==serial||applied)return;
      applied=true;
      for(const effect of effects)effect.cancel();
      effects.clear();
      commit();
      const loaded=window.WINTER_SCENES?.sync();
      shell.dataset.transition='in';
      document.dispatchEvent(new CustomEvent('winter:scene-enter',{detail:{from,to}}));
      if(!quiet()){
        if(!optical)effects.add(view.animate([{opacity:.3},{opacity:1}],{duration:440,easing:'ease-out'}));
        enter(to);
      }
      // A slow image may never hold the route hostage.
      if(optical)await Promise.race([loaded,wait(95)]);
    };
    if(optical&&!quiet()){
      try {
        dissolve=document.startViewTransition(switchPage);
        dissolve.ready.catch(()=>{});
        await dissolve.finished;
      } catch(error) {
        if(!applied)await switchPage();
        else throw error;
      }
    }else{
      await switchPage();
      await wait(650);
    }
    if(ticket===serial){
      dissolve=null;
      effects.clear();
      shell.dataset.transition='idle';
    }
  }
  window.WINTER_TRANSITIONS={navigate,cancel};
  reduced.addEventListener('change',()=>{if(reduced.matches)dissolve?.skipTransition();});
  document.addEventListener('visibilitychange',()=>{if(document.hidden)dissolve?.skipTransition();});
})();
