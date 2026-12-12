(() => {
  'use strict';
  const finale = document.getElementById('birthday-finale');
  const joined = document.getElementById('finale-newspaper');
  const surprise = document.getElementById('finale-surprise');
  const start = document.getElementById('finale-phone-start');
  const phone = document.getElementById('winter-phone-dialog');
  const shell = document.getElementById('winter-phone-shell');
  const camera = document.getElementById('winter-camera-screen');
  const lock = document.getElementById('winter-phone-lockscreen');
  const preview = document.querySelector('.winter-camera-viewfinder img');
  const lockImage = document.getElementById('winter-lock-wallpaper');
  const notification = document.getElementById('winter-lock-notification');
  const shutter = document.getElementById('winter-shutter');
  const hint = document.getElementById('winter-camera-hint');
  const save = document.getElementById('winter-wallpaper-save');
  const reset = document.getElementById('winter-phone-reset');
  const close = document.getElementById('winter-phone-close');
  const power = document.getElementById('winter-phone-power');
  const main = document.getElementById('main');
  if (!finale || !start || !phone || !shutter) return;
  let revealTimer=0, notifyTimer=0, flashTimer=0, powerTimer=0, generation=0, lastShot='', lastFocused=null, shotBusy=false, powerReady=false;
  const reduced=window.matchMedia?.('(prefers-reduced-motion: reduce)');
  let revealGeneration=0,lastPageScroll=0;

  function isCelebrated(){return joined?.dataset.joined==='true' && !surprise.hidden;}
  function hideStart(){clearTimeout(revealTimer);revealGeneration++;start.hidden=true;start.disabled=true;start.removeAttribute('aria-busy');}
  function scheduleStart(){
    hideStart();
    if(!isCelebrated())return;
    // Reserve the action row immediately. Do not activate its target while the
    // celebration's automatic scroll is still moving the button under a finger.
    start.hidden=false;start.setAttribute('aria-busy','true');
    const ticket=revealGeneration,earliest=performance.now()+(reduced?.matches?0:520);
    lastPageScroll=performance.now();
    const ready=()=>{
      if(ticket!==revealGeneration||!isCelebrated())return;
      const wait=Math.max(earliest-performance.now(),reduced?.matches?0:120-(performance.now()-lastPageScroll));
      if(wait>0){revealTimer=window.setTimeout(ready,wait+1);return;}
      start.disabled=false;start.removeAttribute('aria-busy');
    };
    revealTimer=window.setTimeout(ready,reduced?.matches?0:520);
  }
  finale.addEventListener('scroll',()=>{lastPageScroll=performance.now()},{passive:true});
  start.hidden=true;
  if (surprise){
    new MutationObserver(scheduleStart).observe(surprise,{attributes:true,attributeFilter:['hidden']});
  }
  document.addEventListener('winter:finale-enter',()=>{
    hideStart();
    closePhone();
  });
  function loadImage(path){
    return new Promise(resolve=>{
      const img=new Image();
      img.onload=()=>resolve(img);
      img.onerror=()=>resolve(null);
      img.src=path;
      if(img.complete && img.naturalWidth)resolve(img);
    });
  }
  function roundRect(ctx,x,y,w,h,r){
    ctx.beginPath();ctx.moveTo(x+r,y);
    ctx.arcTo(x+w,y,x+w,y+h,r);
    ctx.arcTo(x+w,y+h,x,y+h,r);
    ctx.arcTo(x,y+h,x,y,r);
    ctx.arcTo(x,y,x+w,y,r);ctx.closePath();
  }
  function lines(ctx, text, x, y, maxWidth, lineHeight){
    const arr=[],words=Array.from(text);let line='';
    for(const ch of words){
      if(ctx.measureText(line+ch).width > maxWidth && line){arr.push(line);line=ch;} else line+=ch;
    }
    if(line)arr.push(line);
    arr.forEach((ln,i)=>ctx.fillText(ln,x,y+i*lineHeight));
    return y+arr.length*lineHeight;
  }
  function drawImageCover(ctx,img,x,y,w,h){
    const scale=Math.max(w/img.width,h/img.height),iw=img.width*scale,ih=img.height*scale;
    ctx.drawImage(img,x+(w-iw)/2,y+(h-ih)/2,iw,ih);
  }
  async function createBirthdayPhoto(){
    const canvas=document.createElement('canvas');canvas.width=720;canvas.height=1360;
    const c=canvas.getContext('2d');const W=canvas.width,H=canvas.height;
    const environment=await loadImage('assets/winter-v2/childhood/still.webp');
    c.fillStyle='#e9e4df';c.fillRect(0,0,W,H);
    if(environment){c.globalAlpha=.45;drawImageCover(c,environment,0,0,W,H);c.globalAlpha=1;}
    c.fillStyle='#f0e5d5d6';c.fillRect(0,0,W,H);
    c.fillStyle='#43434b';c.textAlign='center';
    c.font='37px Georgia,serif';c.fillText('原来我们会这样相遇。',W/2,186);
    const photo=(await loadImage('assets/finale-duo-cutout.avif')) || (await loadImage('assets/finale-childhood-crisp.avif')) || (await loadImage('assets/finale-childhood.webp'));
    if(photo){
      const fit=Math.min(640/photo.width,540/photo.height);
      const width=photo.width*fit,height=photo.height*fit;
      c.drawImage(photo,(W-width)/2,300+(540-height)/2,width,height);
    }
    c.fillStyle='#62585a';c.font='19px Georgia,serif';
    c.fillText('这一次，我们在同一张照片里。',360,861);
    const writing=await loadImage('assets/handwriting/gwen-birthday.png');
    if(writing)c.drawImage(writing,68,930,584,96);
    else {c.font='28px serif';c.fillText('我很荣幸，能够参与你的25岁。',360,988);}
    c.fillStyle='#796168';c.font='italic 23px Georgia,serif';
    c.fillText('How lucky I am to be here.',360,1098);
    const everyBirthday=await loadImage('assets/handwriting/gwen-every-birthday.png');
    if(everyBirthday)c.drawImage(everyBirthday,97,1155,526,68);
    c.fillStyle='#74686a';c.font='15px Georgia,serif';
    c.fillText('FOR WINTER · WITH LOVE · GWEN',360,1300);
    return canvas.toDataURL('image/png');
  }
  const quiet=()=>reduced?.matches||main?.dataset.motion==='off';
  function clearPending(){
    clearTimeout(notifyTimer);clearTimeout(flashTimer);clearTimeout(powerTimer);
    notifyTimer=flashTimer=powerTimer=0;generation++;shotBusy=false;
  }
  function readyPower(ready){
    powerReady=ready;power.disabled=!ready;
    shell.classList.toggle('is-power-ready',ready);shell.dataset.motion=quiet()?'off':'on';
  }
  async function openPhone(){
    if(!isCelebrated()||phone.open)return;
    clearPending();const token=generation;
    lastFocused=document.activeElement;lastShot='';
    shell.dataset.mode='camera';shell.classList.remove('is-snapping','is-powered-off');
    readyPower(false);camera.hidden=false;lock.hidden=true;notification.hidden=true;save.hidden=true;reset.hidden=true;
    main.dataset.phone='open';phone.showModal();shutter.disabled=true;
    hint.textContent='正在准备生日合照…';
    try{
      const image=await createBirthdayPhoto();if(token!==generation||!phone.open)return;
      lastShot=image;preview.src=image;
      await preview.decode();
      await Promise.all((shell.getAnimations?.()||[]).map(animation=>animation.finished.catch(()=>{})));
      if(token!==generation||!phone.open)return;
    }catch(e){if(token!==generation||!phone.open)return;}
    hint.textContent='轻点“拍照”，把这一刻变成锁屏';
    shutter.disabled=false;shutter.focus({preventScroll:true});
  }
  async function snap(){
    if(shotBusy||!phone.open||camera.hidden)return;
    shotBusy=true;shutter.disabled=true;const token=generation;
    shell.classList.remove('is-snapping');void shell.offsetWidth;shell.classList.add('is-snapping');
    if(!lastShot)try{lastShot=await createBirthdayPhoto()}catch(e){}
    if(token!==generation||!phone.open)return;
    if(!lastShot){
      shell.classList.remove('is-snapping');shotBusy=false;shutter.disabled=false;
      hint.textContent='合照暂未生成，请再点“拍照”重试';return;
    }
    flashTimer=window.setTimeout(()=>{
      if(token!==generation||!phone.open)return;
      shell.classList.remove('is-snapping');camera.hidden=true;lock.hidden=false;shell.dataset.mode='lock';
      if(lastShot){lockImage.src=lastShot;save.href=lastShot;save.hidden=false;}
      reset.hidden=false;notification.hidden=true;shotBusy=false;
      notifyTimer=window.setTimeout(()=>{
        if(token!==generation||!phone.open||lock.hidden)return;
        notification.hidden=false;readyPower(true);power.focus({preventScroll:true});
      },quiet()?100:1000);
    },quiet()?80:600);
  }
  function resetShot(){
    clearPending();readyPower(false);shutter.disabled=false;
    shell.dataset.mode='camera';camera.hidden=false;lock.hidden=true;
    shell.classList.remove('is-powered-off','is-snapping');notification.hidden=true;save.hidden=true;reset.hidden=true;
    hint.textContent='轻点“拍照”，把这一刻变成锁屏';
    shutter.focus({preventScroll:true});
  }
  function closed(){clearPending();readyPower(false);main.dataset.phone='closed';lastFocused?.focus?.({preventScroll:true});}
  function closePhone(){if(phone.open)phone.close();closed();}
  power.addEventListener('click',()=>{
    if(!powerReady||lock.hidden||!phone.open||shell.classList.contains('is-powered-off'))return;
    const token=generation;powerReady=false;power.disabled=true;shell.classList.remove('is-power-ready');shell.classList.add('is-powered-off');
    powerTimer=window.setTimeout(()=>{
      if(token!==generation||!phone.open)return;
      closePhone();shell.classList.remove('is-powered-off');document.dispatchEvent(new CustomEvent('winter:cosmos-open'));
    },quiet()?110:560);
  });
  start.addEventListener('click',openPhone);
  shutter.addEventListener('click',event=>{event.preventDefault();event.stopPropagation();snap();});
  reset?.addEventListener('click',resetShot);
  close?.addEventListener('click',event=>{event.preventDefault();event.stopPropagation();closePhone();});
  phone.addEventListener('close',closed);phone.addEventListener('click',e=>e.stopPropagation());
})();
