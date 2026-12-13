(() => {
  'use strict';
  const gallery = document.getElementById('cosmos-gallery');
  const wall = document.getElementById('cosmos-photo-wall');
  if (!gallery || !wall) return;
  const cards = [...wall.querySelectorAll('.photo-memory')];
  if (cards.length !== 19) return;
  gallery.classList.add('cosmos-constellation-album');
  const toggle = gallery.querySelector('.memory-expand');
  const dialog = gallery.closest('dialog');
  const canvas = gallery.querySelector('.memory-bloom');
  const viewer = document.getElementById('cosmos-photo-lightbox');
  const previous = document.getElementById('memory-previous');
  const next = document.getElementById('memory-next');
  const counter = document.getElementById('memory-index');
  const portrait = matchMedia('(orientation: portrait)');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');

  // Asymmetric half-arcs across three depths, using each photograph's own ratio.
  const positions = [
    [10,32,-3.5],[22,21,2.4],[35,12,-1.5],[49,9,1.6],[64,12,-2.8],[78,18,2.6],[90,29,4],
    [9,61,3.2],[21,52,-2.5],[34,44,1.2],[49,39,-1.7],[63,43,2.8],[77,49,-2.2],[91,59,2.9],
    [23,80,-3],[36,74,2.2],[50,69,-1.8],[64,72,2.4],[78,80,-2.5]
  ];
  const ratios = [.605455,.561818,.666364,.666364,.561818,.562727,.666364,1.500682,.561818,
    .75,1.500682,.799091,.749091,.75,1.77706,.562727,.567273,.562727,.75];
  const sizes = [92,77,99,88,103,82,89,86,105,96,113,84,102,87,99,94,111,83,103];
  let expanded = false;
  const flights=new Set();

  cards.forEach((card, i) => {
    const frame = card.querySelector('.photo-memory-frame');
    const img = document.createElement('img');
    img.src = 'assets/memory-wall/memory-' + String(i + 1).padStart(2,'0') + '.webp';
    img.alt = '';
    img.decoding = 'async';
    img.loading = 'lazy';
    img.draggable = false;
    frame.replaceChildren(img);
    // The original lightbox still opens the same full-resolution file.
    frame.style.removeProperty('background-image');
    const [x,y,angle] = positions[i];
    const row = Math.floor(i/4);
    const column = i%4;
    const values = {
      '--photo-ratio': ratios[i], '--photo-area': sizes[i]*Math.sqrt(ratios[i]),
      '--arc-x': (x*.82+10)-50, '--arc-y': (y-(x-50)*.22+3)-50,
      '--phone-x': column*24+14+[0,2,-1,0,6][row]-50, '--phone-y': 13+row*18+Math.abs(column-1.5)*2.8-50,
      '--arc-angle': (angle*.76)+'deg',
    };
    Object.entries(values).forEach(([name,value]) => card.style.setProperty(name,value));
    frame.style.setProperty('--print','url("'+img.src+'")');
  });
  let position=0, target=0, speed=0, grab=null, suppressUntil=0;
  let raf=0,last=0,lastBloom=0,time=0,painted=NaN,selected=-1;
  let particles=null,loading=false,visible=true;
  const clamp=(n,min,max)=>Math.min(max,Math.max(min,n));
  const wrap=n=>(n%cards.length+cards.length)%cards.length;
  const onStage=()=>dialog.open && gallery.classList.contains('is-active');
  const active=()=>onStage() && viewer.hidden && !expanded && visible &&
    !document.hidden && !document.body.hasAttribute('data-our-world-open');
  const still=()=>reduced.matches || dialog.dataset.motion==='off';

  // Project a moving arc of the roll. Both sides recede from the focal plane.
  // Only the five nearest frames are painted between stops.
  function project(force=false){
    if(!force && painted===position)return;
    painted=position;
    const centre=wrap(Math.round(position));
    const changed=selected!==centre || force;
    if(changed){
      selected=centre;
      counter.textContent=String(centre+1).padStart(2,'0')+'  /  '+cards.length;
      wall.dataset.current=String(centre);
      if(!expanded && wall.contains(document.activeElement)){
        cards[centre].focus({preventScroll:true});
      }
    }
    cards.forEach((card,i)=>{
      if(changed){
        card.tabIndex=expanded || i===centre ? 0 : -1;
        card.setAttribute('aria-hidden',String(!expanded && i!==centre));
        card.toggleAttribute('data-current',i===centre);
      }
      const d=wrap(i-position+cards.length/2)-cards.length/2;
      const far=Math.abs(d), near=far<2.1;
      if (!near && !force && !card.hasAttribute('data-near'))return;
      card.toggleAttribute('data-near',near);
      const t=clamp(d,-2.1,2.1);
      const a=t*.91;
      const x=portrait.matches?1.12*Math.sin(a)+.10*t:1.225*Math.sin(a)+.135*t;
      const y=(1-Math.cos(a))*-.10+Math.sin(a)*(portrait.matches ? .10 : .22);
      const z=-(1-Math.cos(a))*1.14;
      const angle=-t*(portrait.matches?42:54);
      card.style.setProperty('--orbit','translate(-50%,-50%) translate3d('+
        (100*x).toFixed(2)+'%,'+(100*y).toFixed(2)+'%,calc(var(--panel-width) * '+z.toFixed(4)+')) rotateY('+angle.toFixed(2)+'deg)');
      card.style.setProperty('--exposure',String(clamp(1.03-.32*far,0,1)*clamp(2.1-far,0,1)));
      card.style.setProperty('--glint',(48-58*t)+'%');
      card.style.setProperty('--order',Math.round(110-far*45));
    });
  }
  function tick(now){
    raf=0;
    if(!active())return;
    const dt=last ? Math.min(.14,(now-last)/1000) : .016;
    last=now;
    const settling=position!==target || speed!==0;
    if(!grab?.drag){
      if(still())position=target;
      else{
        // Analytic damped spring keeps the landing consistent across refresh rates.
        const w=9.5,decay=Math.exp(-w*dt), delta=position-target;
        const k=speed+w*delta;
        position=target+(delta+k*dt)*decay;
        speed=(speed-w*k*dt)*decay;
      }
      if(Math.abs(position-target)<.0006 && Math.abs(speed)<.013){position=target;speed=0;}
    }
    project();
    if(!still())time+=dt;
    // Keep native photo transforms responsive. The quiet sky only needs 24 Hz.
    if(particles && (settling || now-lastBloom>=40 || !lastBloom || still())){
      particles.draw(position,time);
      lastBloom=now;
    }
    if(!still() && (particles || (position!==target && !grab?.drag))) wake();
  }
  function wake(){
    if(!raf && active())raf=requestAnimationFrame(tick);
  }
  function resize(){
    if(!onStage())return;
    project(true);
    particles?.resize();lastBloom=0;
    wake();
  }
  async function sync(){
    cancelAnimationFrame(raf);raf=last=0;
    if(!onStage()){
      wall.classList.remove('is-dragging');
      particles?.dispose();particles=null;
      stopFlights();grab=null;
      return;
    }
    if(!active())return;
    wake();
    if(!particles && !loading && !canvas.dataset.still){
      loading=true;
      try{
        const {illuminate}=await import('./memory-bloom.js?v=field-1');
        // Let the dialog and the first photo composite before allocating the GPU layer.
        await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
        if(!active())return;
        particles=illuminate(canvas);
        if(!particles) canvas.dataset.still='true';
        resize();
      }catch{
        // Leave the real sky and the full photo roll available offline.
      }finally{loading=false;}
    }
  }
  function stopFlights(){
    for(const effect of flights)effect.cancel();
    flights.clear();
  }
  function set(value){
    stopFlights();
    // Keep the controls and the page scroll fixed while the photographs change scale.
    const animate=onStage() && expanded!==value && !still();
    const before=animate ? cards.map(card=>card.getBoundingClientRect()) : null;
    expanded=value;
    if(value)dialog.removeAttribute('data-entrance');
    wall.dataset.expanded=String(value);
    gallery.classList.toggle('is-spread',value);
    toggle.textContent=value?'收拢回忆':'展开全部';
    toggle.setAttribute('aria-expanded',String(value));
    grab=null;speed=0;position=target=Math.round(position);
    project(true);sync();
    if(!before)return;
    const after=cards.map(card=>card.getBoundingClientRect());
    const transforms=cards.map(card=>getComputedStyle(card).transform);
    const front=before[selected];
    cards.forEach((card,i)=>{
      const close=card.hasAttribute('data-near');
      if(!value && !close)return;
      const from=close?before[i]:front, to=after[i];
      const dx=from.x+from.width/2-to.x-to.width/2;
      const dy=from.y+from.height/2-to.y-to.height/2;
      const size=clamp(from.width/to.width,.16,2.1);
      const motion=card.animate([
        {transform:`translate(${dx}px,${dy}px) ${transforms[i]} scale(${size})`,opacity:close ? .88 : 0},
        {transform:transforms[i]}
      ],{duration:650,delay:(i%7)*15,fill:'backwards',easing:'cubic-bezier(.19,.77,.26,1)'});
      flights.add(motion);
      motion.finished.then(()=>flights.delete(motion),()=>flights.delete(motion));
    });
  }
  function step(amount){
    stopFlights();
    target+=amount;
    if(still()){position=target;project();}
    wake();
  }
  wall.addEventListener('pointerdown',e=>{
    if(expanded || !e.isPrimary || e.button!==0)return;
    stopFlights();suppressUntil=0;
    grab={id:e.pointerId,x:e.clientX,y:e.clientY,prev:e.clientX,t:e.timeStamp,
      start:position,unit:clamp(wall.clientWidth*.37,165,590),drag:false};
  });
  wall.addEventListener('pointermove',e=>{
    if(!grab || e.pointerId!==grab.id)return;
    const dx=e.clientX-grab.x,dy=e.clientY-grab.y;
    if(!grab.drag){
      if(Math.max(Math.abs(dx),Math.abs(dy))<7)return;
      if(Math.abs(dx)<=Math.abs(dy)*1.15){grab=null;return;}
      grab.drag=true;
      wall.setPointerCapture(e.pointerId);
      wall.classList.add('is-dragging');
    }
    const instant=(grab.prev-e.clientX)*1000/Math.max(10,e.timeStamp-grab.t)/grab.unit;
    speed=.55*speed+.45*clamp(instant,-6,6);
    grab.prev=e.clientX;grab.t=e.timeStamp;
    position=grab.start-dx/grab.unit;
    project();wake();
  });
  function release(e){
    if(!grab || e.pointerId!==grab.id)return;
    if(grab.drag){
      suppressUntil=performance.now()+350;
      if(e.timeStamp-grab.t>100 || e.type==='pointercancel')speed=0;
      const distance=position-grab.start;
      target=Math.round(position+speed*.13);
      if(Math.abs(distance)>.19 && target===Math.round(grab.start))target+=Math.sign(distance);
      wall.classList.remove('is-dragging');
    }
    grab=null;wake();
  }
  wall.addEventListener('pointerup',release);
  wall.addEventListener('pointercancel',release);
  // WebKit forwards the original photo's lost capture when the wall takes
  // ownership. That bubbling event is the start of the drag, not its end.
  wall.addEventListener('lostpointercapture',e=>{if(e.target===wall)release(e);});
  wall.addEventListener('click',e=>{
    const card=e.target.closest('.photo-memory');
    if(performance.now()<suppressUntil && e.detail!==0){
      e.preventDefault();e.stopImmediatePropagation();return;
    }
    if(!card)return;
    const i=cards.indexOf(card);
    if(!expanded && i!==selected && e.detail!==0){
      e.preventDefault();e.stopImmediatePropagation();
      target=Math.round(position)+wrap(i-selected+9)-9;wake();
    }else{
      target=position=i;speed=0;project(true);
    }
  },true);
  let wheelAt=-Infinity;
  wall.addEventListener('wheel',e=>{
    if(expanded || e.ctrlKey || Math.abs(e.deltaY)>Math.abs(e.deltaX))return;
    if(Math.abs(e.deltaX)<2)return;
    e.preventDefault();
    if(e.timeStamp-wheelAt>190)step(Math.sign(e.deltaX));
    wheelAt=e.timeStamp;
  },{passive:false});
  gallery.addEventListener('keydown',e=>{
    if(expanded || !['ArrowLeft','ArrowRight'].includes(e.key))return;
    e.preventDefault();
    step(e.key==='ArrowLeft'?-1:1);

  });
  previous.addEventListener('click',()=>step(-1));
  next.addEventListener('click',()=>step(1));
  toggle.addEventListener('click',()=>set(!expanded));
  document.addEventListener('winter:cosmos-stage',e=>{
    if(e.detail.stage==='cosmos-gallery')set(false);
    else sync();
  });
  const observer=new MutationObserver(sync);
  observer.observe(document.body,{attributes:true,attributeFilter:['data-our-world-open']});
  observer.observe(dialog,{attributes:true,attributeFilter:['open','data-motion']});
  observer.observe(viewer,{attributes:true,attributeFilter:['hidden']});
  canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();particles=null;});
  canvas.addEventListener('webglcontextrestored',sync);
  document.addEventListener('visibilitychange',sync);
  reduced.addEventListener('change',sync);
  new ResizeObserver(resize).observe(canvas);
  new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;sync()}).observe(wall);
  set(false);
})();
