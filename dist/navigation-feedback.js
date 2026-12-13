/* Small, immediate physical feedback. Haptics are progressive enhancement;
   Safari does not expose a general-purpose vibration API. */
(() => {
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  const quiet=()=>reduced.matches||document.getElementById('main').dataset.motion==='off';
  const buttons=[...document.querySelectorAll('#page-tabs button,.world-chapter-nav button')];
  const animations=new WeakMap();
  let held=null;
  function stop(button){animations.get(button)?.cancel();animations.delete(button);}
  function press(button){
    if(button.disabled)return;
    if(held&&held!==button)release(held,true);
    held=button;stop(button);button.dataset.pressed='true';
    const label=button.querySelector('.chapter-nav-label');
    if(!label)return;
    // Apply the depressed state in this input event, before an animation frame.
    label.style.transform=quiet()?'none':'translateY(1px) scale(.95)';
  }
  function release(button,cancelled=false,event){
    if(!button)return;
    held=null;delete button.dataset.pressed;
    const label=button.querySelector('.chapter-nav-label');
    const from=label?getComputedStyle(label).transform:'none';stop(button);
    label?.style.removeProperty('transform');
    if(label)animations.set(button,label.animate([{transform:from},{transform:cancelled?'none':'translateY(-.4px) scale(1.018)',offset:.5},{transform:'none'}],{duration:quiet()?0:cancelled?140:380,easing:'cubic-bezier(.2,.75,.25,1)',fill:'none'}));
    if(!cancelled&&event?.isTrusted&&event.pointerType==='touch'&&typeof navigator.vibrate==='function')navigator.vibrate(8);
  }
  buttons.forEach(button=>{
    button.addEventListener('pointerdown',event=>{if(event.isPrimary&&event.button===0)press(button);},{passive:true});
    button.addEventListener('keydown',event=>{if(!event.repeat&&(event.key===' '||event.key==='Enter'))press(button);});
    button.addEventListener('keyup',event=>{if(event.key===' '||event.key==='Enter')release(button,false,event);});
    button.addEventListener('blur',()=>{if(held===button)release(button,true);});
  });
  document.addEventListener('pointerup',event=>release(held,false,event),{passive:true});
  document.addEventListener('pointercancel',()=>release(held,true),{passive:true});
})();
