/* WINTER About Me: an actual first chapter (seven 3D photos),
   followed by the untouched editable "25" notes.
   The separate enlarged portrait dialog remains available on a center-card tap. */
(()=>{
  'use strict';
  const shell=document.getElementById('main');
  const about=document.getElementById('panel-about');
  const notesHeading=about?.querySelector('.about-heading');
  const pins=Array.from(about?.querySelectorAll('.keepsake-mosaic .portrait-pin[data-portrait]')||[])
    .sort((a,b)=>Number(a.dataset.portrait)-Number(b.dataset.portrait));
  if(!shell||!about||!notesHeading||pins.length!==7||about.querySelector('.winter-about-entry'))return;
  const reduce=window.matchMedia('(prefers-reduced-motion:reduce)');
  const intro=document.createElement('section');
  intro.className='winter-about-entry';
  intro.setAttribute('aria-label','About Me 第一章 · 七个瞬间');
  intro.innerHTML=
    '<div class="winter-about-context">'+
      '<p class="winter-about-entry-kicker" lang="en">Seven <em>moments</em></p>'+
      '<h2 tabindex="-1">关于你，先从这些瞬间开始。</h2>'+
      '<p class="winter-about-stage-status" aria-live="polite"></p>'+
      '<p class="winter-about-gesture-hint">横滑换照片，轻点中间放大</p>'+
      '<div class="winter-about-entry-nav" aria-label="切换照片">'+
        '<button type="button" class="winter-about-previous" aria-label="上一张照片">←</button>'+
        '<button type="button" class="winter-about-next" aria-label="下一张照片">→</button>'+
      '</div>'+
      '<button type="button" class="winter-about-to-notes">写给 25 岁的自己 <span aria-hidden="true">↓</span></button>'+
    '</div>'+
    '<div class="winter-about-stage" role="region" aria-label="七张生活照片，左右滑动或点击旁边照片切换">'+
      '<svg aria-hidden="true" class="print-line" viewBox="0 0 1000 100" preserveAspectRatio="none">'+
      '<path d="M-10 5.8 Q500 32.2 1010 5.8" fill="none" stroke="#503721" stroke-width="3" vector-effect="non-scaling-stroke"/>'+
      '<path d="M-10 5.8 Q500 32.2 1010 5.8" fill="none" stroke="#f5d09b" stroke-width="1.5" stroke-dasharray="3 1" vector-effect="non-scaling-stroke"/></svg></div>';
  const chapterNav=document.createElement('nav');
  chapterNav.className='about-chapter-nav';
  chapterNav.setAttribute('aria-label','About Me 的三个部分，可直接前往');
  chapterNav.innerHTML='<button type="button" data-about-section="photos"><span>01</span> 七个瞬间</button>'+
    '<button type="button" data-about-section="notes"><span>02</span> 写给25岁的自己</button>'+
    '<button type="button" data-about-section="journey"><span>03</span> 走过的路</button>';
  about.prepend(chapterNav,intro);
  const readingHint=document.createElement('button');
  readingHint.type='button';
  readingHint.className='about-reading-hint';
  readingHint.hidden=true;
  readingHint.innerHTML='<span class="about-reading-hint-copy"></span><span class="about-reading-arrow" aria-hidden="true">↓</span>';
  // Put the invitation in the heading's normal flow, never over a photo or private text.
  const noteHint=document.createElement('p');
  noteHint.className='margin-invitation';
  noteHint.textContent='轻点一张便笺，写给未来的自己。';
  notesHeading.append(noteHint,readingHint);
  let readingFrame=0;
  function updateReading(){
    readingFrame=0;
    if(about.hidden||shell.dataset.page!=='about'){readingHint.hidden=true;return;}
    const isIntro=about.dataset.aboutMode==='intro';
    const bounds=about.getBoundingClientRect();
    const journeyBounds=document.getElementById('journey-page').getBoundingClientRect();
    const inJourney=!isIntro&&journeyBounds.top<bounds.top+Math.min(240,bounds.height*.3);
    const current=isIntro?'photos':inJourney?'journey':'notes';
    chapterNav.querySelectorAll('button').forEach(button=>{
      if(button.dataset.aboutSection===current)button.setAttribute('aria-current','step');
      else button.removeAttribute('aria-current');
    });
    readingHint.hidden=isIntro;
    readingHint.querySelector('.about-reading-hint-copy').textContent='继续往下，还有你走过的路';
    readingHint.setAttribute('aria-label','往下看看，前往有个小主意和你走过的路');
  }
  function scheduleReading(){if(!readingFrame)readingFrame=requestAnimationFrame(updateReading);}
  about.addEventListener('scroll',scheduleReading,{passive:true});
  const stage=intro.querySelector('.winter-about-stage');
  const status=intro.querySelector('.winter-about-stage-status');
  const previous=intro.querySelector('.winter-about-previous');
  const next=intro.querySelector('.winter-about-next');
  const toNotes=intro.querySelector('.winter-about-to-notes');
  const back=document.createElement('button');
  back.className='winter-about-notes-back';
  back.type='button';
  back.textContent='← 回到七个瞬间';
  notesHeading.after(back);
  const cards=pins.map((pin,i)=>{
    const item=document.createElement('button');
    item.type='button';
    item.className='winter-about-card';
    item.dataset.index=String(i);
    item.style.setProperty('--entry-i',String(Math.abs(i-3)));
    item.setAttribute('aria-label','第 '+(i+1)+' 张照片：'+(pin.querySelector('.portrait-words small')?.textContent||''));
    const photo=document.createElement('span');
    photo.className='winter-about-card-image';
    photo.setAttribute('aria-hidden','true');
    photo.style.setProperty('--tile-x',pin.style.getPropertyValue('--tile-x')||'0%');
    photo.style.setProperty('--tile-y',pin.style.getPropertyValue('--tile-y')||'0%');
    const en=document.createElement('span');
    en.className='winter-about-card-english';
    en.textContent=pin.querySelector('.portrait-words b')?.textContent||'WINTER';
    const zh=document.createElement('span');
    zh.className='winter-about-card-chinese';
    zh.textContent=pin.querySelector('.portrait-words small')?.textContent||'';
    item.append(photo,en,zh);
    stage.append(item);
    return item;
  });
  let selected=3;
  let position=3;
  let pointer=null;
  let frame=0;
  let settleFrame=0;
  let announced=-1;
  let clickSuppression=0;
  function distance(){
    return Math.max(85,cards[0].offsetWidth*(stage.clientWidth<620?1:1.13));
  }
  function setCardPositions(){
    frame=0;
    // Attach each print by the clip at its top center. The same parabola
    // describes the cord in SVG and the travel of the clip during a swipe.
    const space=distance(),half=stage.clientWidth*.5,height=stage.clientHeight;
    cards.forEach((card,i)=>{
      const d=i-position, m=Math.abs(d), x=d*space;
      const u=x/Math.max(1,half*1.02);
      const y=height*(.19-.132*u*u);
      const angle=-Math.atan(.264*u*height/Math.max(1,half))*180/Math.PI;
      const lean=[-5,2.5,-3,-2.3,4,-4,3][i];
      const twist=angle*.43+lean*.75+Math.max(-4,Math.min(4,(position-selected)*6));
      const scale=1-.16*Math.min(1.6,m);
      const visible=Math.abs(x)<half+space*.55;
      card.style.setProperty('--entry-shade',Math.min(.31,m*.17).toFixed(3));
      card.style.setProperty('--entry-transform',
        'translate3d(calc(-50% + '+x.toFixed(2)+'px),'+y.toFixed(2)+'px,0) rotate('+twist.toFixed(2)+'deg) scale('+scale.toFixed(3)+')');
      card.style.setProperty('--entry-opacity',visible?'1':'0');
      card.style.setProperty('--entry-z',String(Math.round(50-m*8)));
      card.dataset.near=String(m>.75 && m<1.25);
      card.dataset.current=String(i===selected);
      card.tabIndex=i===selected?0:-1;
      card.style.pointerEvents=visible?'auto':'none';
    });
    if (announced !== selected) {
      announced=selected;
      previous.disabled=selected===0;
      next.disabled=selected===cards.length-1;
      status.textContent=String(selected+1).padStart(2,'0')+' / 07　·　'+cards[selected].querySelector('.winter-about-card-chinese').textContent;
    }
  }
  function schedule(){
    if(frame)return;
    frame=requestAnimationFrame(setCardPositions);
  }
  function stopSettle(){
    if(settleFrame) cancelAnimationFrame(settleFrame);
    settleFrame=0;
  }
  function choose(i){
    selected=Math.min(cards.length-1,Math.max(0,Math.round(i)));
    stage.classList.remove('is-dragging');
    stopSettle();
    if(reduce.matches||shell.dataset.motion==='off'||Math.abs(position-selected)<.02){
      position=selected;
      setCardPositions();
      return;
    }
    let last=performance.now(), velocity=0;
    function settle(now){
      settleFrame=0;
      if(about.hidden||document.hidden||about.dataset.aboutMode!=='intro'){
        position=selected;
        return;
      }
      const dt=Math.min(.032,(now-last)/1000);
      last=now;
      velocity+=(182*(selected-position)-23*velocity)*dt;
      position+=velocity*dt;
      if(Math.abs(selected-position)<.003&&Math.abs(velocity)<.02){
        position=selected;
        setCardPositions();
        return;
      }
      setCardPositions();
      settleFrame=requestAnimationFrame(settle);
    }
    setCardPositions();
    settleFrame=requestAnimationFrame(settle);
  }
  previous.addEventListener('click',()=>choose(selected-1));
  next.addEventListener('click',()=>choose(selected+1));
  cards.forEach((card,i)=>{
    card.addEventListener('click',()=>{
      if(clickSuppression)return;
      if(i!==selected){choose(i);return}
      pins[i].click(); // Open original high-resolution viewer, no duplicated modal implementation.
    });
  });
  stage.addEventListener('keydown',event=>{
    if(!['ArrowLeft','ArrowRight','Home','End'].includes(event.key))return;
    event.preventDefault();
    if(event.key==='ArrowLeft')choose(selected-1);
    else if(event.key==='ArrowRight')choose(selected+1);
    else if(event.key==='Home')choose(0);
    else choose(cards.length-1);
    cards[selected].focus({preventScroll:true});
  });
  stage.addEventListener('pointerdown',event=>{
    if(event.pointerType==='touch')return; // iPad uses native TouchEvents below
    if(!event.isPrimary||(event.pointerType==='mouse'&&event.button!==0)||pointer)return;
    pointer={id:event.pointerId,x:event.clientX,y:event.clientY,
      lastX:event.clientX,lastT:performance.now(),velocity:0,
      active:false,vertical:false};
  },{passive:true});
  stage.addEventListener('pointermove',event=>{
    const p=pointer;
    if(!p||p.id!==event.pointerId||p.vertical)return;
    const dx=event.clientX-p.x,dy=event.clientY-p.y;
    if(!p.active){
      if(Math.abs(dy)>12&&Math.abs(dy)>Math.abs(dx)){p.vertical=true;return;}
      if(Math.abs(dx)<7||Math.abs(dx)<Math.abs(dy)*1.2)return;
      p.active=true;
      stopSettle();
      stage.classList.add('is-dragging');
      try{stage.setPointerCapture(event.pointerId)}catch(_){}
    }
    const t=performance.now();
    p.velocity=p.velocity*.65+((event.clientX-p.lastX)/Math.max(8,t-p.lastT))*.35;
    p.lastX=event.clientX;p.lastT=t;
    let nextPosition=selected-dx/distance();
    // Touch resistance at both ends rather than wrapping to a distant photo.
    if(nextPosition<0)nextPosition=nextPosition*.22;
    else if(nextPosition>cards.length-1)nextPosition=cards.length-1+(nextPosition-(cards.length-1))*.22;
    position=nextPosition;
    schedule();
    if(event.cancelable)event.preventDefault();
  },{passive:false});
  function release(event,cancelled){
    const p=pointer;
    if(!p||event.pointerId!==p.id)return;
    pointer=null;
    if(!p.active){stage.classList.remove('is-dragging');return}
    const dx=event.clientX-p.x;
    stage.classList.remove('is-dragging');
    clickSuppression=1;
    setTimeout(()=>{clickSuppression=0},220);
    let steps=cancelled?0:Math.round(-(dx+p.velocity*120)/distance());
    if(!cancelled&&steps===0&&Math.abs(dx)>30)steps=dx>0?-1:1;
    steps=Math.max(-2,Math.min(2,steps));
    choose(selected+steps);
  }
  stage.addEventListener('pointerup',e=>release(e,false),{passive:true});
  stage.addEventListener('pointercancel',e=>release(e,true),{passive:true});
  stage.addEventListener('lostpointercapture',()=>{
    if(pointer?.active){pointer=null;choose(selected)}
  });

  // iPad Safari/Chrome: use non-passive native TouchEvents for horizontal
  // gestures. Pointer Events can be cancelled by browser scrolling before
  // a light finger movement reaches the old drag threshold.
  let finger=null;
  function findFinger(list,id){
    for(let n=0;n<list.length;n++)if(list[n].identifier===id)return list[n];
    return null;
  }
  stage.addEventListener('touchstart',event=>{
    if(event.touches.length!==1||finger)return;
    const t=event.changedTouches[0];
    finger={id:t.identifier,x:t.clientX,y:t.clientY,
      lastX:t.clientX,lastT:performance.now(),velocity:0,
      horizontal:false,vertical:false};
  },{passive:true});
  stage.addEventListener('touchmove',event=>{
    const p=finger;
    if(!p||event.touches.length!==1||p.vertical)return;
    const t=findFinger(event.touches,p.id);
    if(!t)return;
    const dx=t.clientX-p.x,dy=t.clientY-p.y;
    if(!p.horizontal){
      if(Math.abs(dy)>8&&Math.abs(dy)>Math.abs(dx)*1.2){p.vertical=true;return}
      if(Math.abs(dx)<3||Math.abs(dx)<Math.abs(dy)*.9)return;
      p.horizontal=true;
      stopSettle();
      stage.classList.add('is-dragging');
    }
    if(event.cancelable)event.preventDefault();
    const time=performance.now(),dt=Math.max(9,time-p.lastT);
    p.velocity=p.velocity*.67+((t.clientX-p.lastX)/dt)*.33;
    p.lastX=t.clientX;p.lastT=time;
    let pos=selected-dx/distance();
    if(pos<0)pos*=.2;
    if(pos>cards.length-1)pos=(cards.length-1)+(pos-(cards.length-1))*.2;
    position=pos;
    schedule();
  },{passive:false});
  function finishFinger(event,cancelled=false){
    if(!finger)return;
    const t=findFinger(event.changedTouches,finger.id);
    if(!t)return;
    const p=finger;finger=null;
    if(!p.horizontal){stage.classList.remove('is-dragging');return}
    const dx=t.clientX-p.x;
    stage.classList.remove('is-dragging');
    clickSuppression=1;
    setTimeout(()=>{clickSuppression=0},480);
    let steps=cancelled?0:Math.round(-(dx+p.velocity*95)/distance());
    if(!cancelled&&steps===0&&Math.abs(dx)>=12)steps=dx>0?-1:1;
    steps=Math.max(-2,Math.min(2,steps));
    choose(selected+steps);
  }
  stage.addEventListener('touchend',e=>finishFinger(e),{passive:true});
  stage.addEventListener('touchcancel',e=>finishFinger(e,true),{passive:true});

  stage.addEventListener('click',event=>{
    if(!clickSuppression)return;
    clickSuppression=0;
    event.preventDefault();event.stopPropagation();event.stopImmediatePropagation();
  },true);
  function showIntro(reset=true){
    stopSettle();
    if(reset){selected=3;position=3}
    about.dataset.aboutMode='intro';
    shell.dataset.aboutTheme='daylight';
    document.querySelector('meta[name="theme-color"]').content='#c2d9cb';
    about.scrollTop=0;
    setCardPositions();
    scheduleReading();
  }
  function showNotes(focusHeading = true){
    stopSettle();
    about.dataset.aboutMode='notes';
    shell.dataset.aboutTheme='paper';
    document.querySelector('meta[name="theme-color"]').content='#f3efe6';
    scheduleReading();
    if (!focusHeading) return;
    about.scrollTop=0;
    const heading=notesHeading.querySelector('h2');
    heading?.setAttribute('tabindex','-1');
    requestAnimationFrame(()=>heading?.focus({preventScroll:true}));
  }
  toNotes.addEventListener('click',()=>{
    if (!window.WINTER_TRANSITIONS) {showNotes();return;}
    window.WINTER_TRANSITIONS.navigate({from:'about',to:'notes',element:intro,commit:()=>showNotes()});
  });
  chapterNav.addEventListener('click',event=>{
    const button=event.target.closest('[data-about-section]');
    if(!button)return;
    if(button.dataset.aboutSection==='journey')document.getElementById('open-journey').click();
    else document.dispatchEvent(new CustomEvent('winter:about-section-request',{detail:button.dataset.aboutSection}));
  });
  about.addEventListener('winter:about-section-show',event=>{
    if(event.detail.section==='photos'){
      showIntro(false);
      intro.querySelector('h2')?.focus({preventScroll:true});
    }else if(event.detail.transitioned)showNotes();
    else toNotes.click();
  });
  readingHint.addEventListener('click',()=>{
    if(about.dataset.aboutMode==='intro'){toNotes.click();return;}
    const bridge=document.getElementById('about-journey-bridge');
    bridge.scrollIntoView({block:'center',behavior:reduce.matches||shell.dataset.motion==='off'?'instant':'smooth'});
  });
  about.addEventListener('winter:about-journey-enter',()=>{
    if (about.dataset.aboutMode !== 'notes') showNotes(false);
  });
  about.addEventListener('winter:about-start',()=>showIntro(false));
  back.addEventListener('click',()=>{
    const commit=()=>{showIntro(false);requestAnimationFrame(()=>intro.querySelector('h2')?.focus({preventScroll:true}));};
    if (window.WINTER_TRANSITIONS) window.WINTER_TRANSITIONS.navigate({from:'notes',to:'about',element:notesHeading,commit});
    else commit();
  });
  let wasAbout=false;
  function syncRoute(){
    const now=shell.dataset.page==='about'&&!about.hidden;
    if(now&&!wasAbout){
      if(location.hash==='#journey'){
        showNotes(false);
        requestAnimationFrame(()=>{
          if(location.hash==='#journey'&&!about.hidden)document.getElementById('journey-page').scrollIntoView({block:'start',behavior:'instant'});
        });
      }else showIntro(true);
    }
    else if(!now)stopSettle();
    scheduleReading();
    wasAbout=now;
  }
  new MutationObserver(syncRoute).observe(shell,{attributes:true,attributeFilter:['data-page']});
  window.addEventListener('resize',()=>{if(!about.hidden){setCardPositions();scheduleReading();}},{passive:true});
  // Late fonts and iPad split view both resize the print line without a window resize.
  const lineSize=new ResizeObserver(()=>{if(stage.clientWidth)schedule()});
  lineSize.observe(stage);
  lineSize.observe(cards[0]);
  if(reduce.addEventListener)reduce.addEventListener('change',()=>{if(!about.hidden)choose(selected)});
  syncRoute();

  const bridge=document.getElementById('about-journey-bridge');
  const emblem=bridge.querySelector('.about-idea-emblem');
  const invitation=bridge.querySelector('.about-idea-copy p');
  const sentence=invitation.textContent;
  const readable=document.createElement('span');
  readable.className='sr-only';
  readable.textContent=sentence;
  invitation.replaceChildren(readable,...Array.from(sentence,(letter,index)=>{
    const mark=document.createElement('span');
    mark.className='about-idea-letter';
    mark.textContent=letter;
    mark.setAttribute('aria-hidden','true');
    mark.style.setProperty('--letter-delay',index*18+'ms');
    return mark;
  }));
  if ('IntersectionObserver' in window) {
    const reveal=new IntersectionObserver(entries=>{
      if (!entries.some(entry=>entry.isIntersecting)) return;
      bridge.dataset.arrived='true';
      reveal.disconnect();
    },{root:about,threshold:.35});
    reveal.observe(bridge);
  }
  let magnetBounds;
  emblem.addEventListener('pointerenter',()=>{ magnetBounds=emblem.getBoundingClientRect(); });
  emblem.addEventListener('pointermove',event=>{
    if (!magnetBounds || event.pointerType === 'touch' || reduce.matches || shell.dataset.motion === 'off') return;
    const x=(event.clientX-magnetBounds.left)/magnetBounds.width-.5;
    const y=(event.clientY-magnetBounds.top)/magnetBounds.height-.5;
    emblem.style.setProperty('--idea-x',x*12+'px');
    emblem.style.setProperty('--idea-y',y*9+'px');
  },{passive:true});
  emblem.addEventListener('pointerleave',()=>{
    magnetBounds=null;
    emblem.style.removeProperty('--idea-x');
    emblem.style.removeProperty('--idea-y');
  });
  let switchOff;
  emblem.addEventListener('pointerdown',()=>{
    bridge.dataset.lit='true';
    clearTimeout(switchOff);
    switchOff=setTimeout(()=>{ delete bridge.dataset.lit; },1200);
  },{passive:true});
})();
