(() => {
 'use strict';
 const dialog=document.getElementById('winter-cosmos-dialog');
 if(!dialog)return;
 // A native dialog inside a hidden route still has zero layout dimensions.
 // Keep this independent epilogue outside Destination's display:none panel.
 if(dialog.parentElement!==document.body)document.body.append(dialog);
 const root=document.getElementById('cosmos-root');
 const canvas=document.getElementById('cosmos-stars');
 const ctx=canvas.getContext('2d',{alpha:true});
 const reduced=window.matchMedia?.('(prefers-reduced-motion:reduce)');
 const stages=['cosmos-intro','cosmos-blessings','cosmos-apod','cosmos-gallery','cosmos-creator','cosmos-closing'].map(id=>document.getElementById(id));
 const photos=[
   ['Breathe in the blue','海风与晴天'],
   ['Last light','日落之前'],
   ['Convenience store','便利店'],
   ['In bloom','樱花开的时候'],
   ['Sunlit afternoon','屋檐下的阳光'],
   ['Little things','货架间的瞬间'],
   ['City wanderer','红砖墙边'],
   ['Butterfly moment','花与蝶的片刻'],
   ['Old town afternoon','古城慢慢走'],
   ['Green pause','绿地里的休息'],
   ['City notes','走过街角'],
   ['After the rain','雨夜与倒影'],
   ['A rainy goodbye','雨中短暂的分别'],
   ['Before your class','上课前一起待过的星巴克'],
   ['Through the trees','树荫里的路'],
   ['Wild tides','走近海浪'],
   ['Just you','很自然的一个瞬间'],
   ['Quiet afternoons','草坪、树和风'],
   ['Winter by the lake','湖边的冬天']
 ];
 const wall=document.getElementById('cosmos-photo-wall');
 const preview=document.getElementById('cosmos-photo-lightbox');
 const previewPhoto=document.getElementById('cosmos-lightbox-photo');
 const previewCaption=document.getElementById('cosmos-lightbox-caption');
 const closeButton=document.getElementById('cosmos-close');
 const closeLabel=document.getElementById('cosmos-close-label');
 const starReader=document.getElementById('library-reader');
 const parents=[null,null,1,1,3,4];
 let current=0,selected=-1,returnFocus=null,photoFocus=null,introTimer=0;
 let raf=0,last=0,w=0,h=0,dpr=1,twinkles=[],shooting=[];
 const between=(a,b)=>a+Math.random()*(b-a);
 function tileStyle(el,i){
   el.style.setProperty('--pic-x',((i%4)*100/3)+'%');
   el.style.setProperty('--pic-y',(Math.floor(i/4)*25)+'%');
 }
 photos.forEach(([english,cn],i)=>{
   const item=document.createElement('button');item.type='button';item.className='photo-memory';
   item.style.setProperty('--tilt',(((i*23)%9)-4)*.57+'deg');
   item.style.setProperty('--drop',((i*37)%34)+'px');
   item.setAttribute('aria-label','放大第'+(i+1)+'张照片：'+cn);
   const frame=document.createElement('span');frame.className='photo-memory-frame';
   frame.style.backgroundImage='url("assets/memory-wall/memory-'+String(i+1).padStart(2,'0')+'.webp")';
    frame.style.backgroundSize='cover';frame.style.backgroundPosition='center';
   const en=document.createElement('span');en.className='photo-memory-title';en.textContent=english;
   const name=document.createElement('span');name.className='photo-memory-caption';name.textContent=cn;
   item.append(frame,en,name);item.addEventListener('click',()=>openPhoto(i));wall.append(item);
 });
 function openPhoto(i){
   selected=(i+photos.length)%photos.length;
   previewPhoto.src='assets/memory-wall/memory-'+String(selected+1).padStart(2,'0')+'.webp';
   previewPhoto.alt='照片 '+(selected+1)+'：'+photos[selected][1];
   for(const delta of [-1,1]){const neighbor=new Image();neighbor.src='assets/memory-wall/memory-'+String((selected+delta+photos.length)%photos.length+1).padStart(2,'0')+'.webp';}
   previewCaption.textContent=photos[selected][0]+' · '+photos[selected][1];
   if(preview.hidden)photoFocus=document.activeElement;
   preview.hidden=false;
   document.getElementById('cosmos-lightbox-close').focus({preventScroll:true});
 }
 function closePhoto(){preview.hidden=true;selected=-1;photoFocus?.focus?.({preventScroll:true});photoFocus=null}
 function updateBackControl(){
   const reading=current===1&&!starReader.hidden;
   const label=reading||current===2||current===3?'返回星空':current===4?'返回相册':current===5?'返回画室':'退出宇宙';
   closeLabel.textContent=label;
   closeButton.dataset.action=reading||parents[current]!==null?'back':'exit';
   closeButton.setAttribute('aria-label',label==='退出宇宙'?'退出宇宙，返回刚才的页面':label);
 }
 document.getElementById('cosmos-lightbox-close').addEventListener('click',closePhoto);
 document.getElementById('cosmos-lightbox-prev').addEventListener('click',()=>openPhoto(selected-1));
 document.getElementById('cosmos-lightbox-next').addEventListener('click',()=>openPhoto(selected+1));
 preview.addEventListener('click',e=>{if(e.target===preview)closePhoto()});
 function showStage(n, commitTransition=false){
   const names=['universe','starlight','universe','gallery','creator','closing'];
   if (!commitTransition && window.WINTER_TRANSITIONS && stages[current].classList.contains('is-active')) {
     return window.WINTER_TRANSITIONS.navigate({
       from:names[current],to:names[n],element:stages[current],
       commit:()=>showStage(n,true)
     });
   }
   clearTimeout(introTimer);
    current=n;
    updateBackControl();
    dialog.dataset.filmScene=n===3?'gallery':n===4?'creator':n===5?'closing':'universe';
    const intro=document.getElementById('cosmos-intro');
    intro.classList.remove('is-complete');
    if(n===0){void intro.offsetWidth;introTimer=setTimeout(()=>{if(dialog.open&&current===0)intro.classList.add('is-complete')},reduced?.matches?0:10900);}
   stages.forEach((stage,i)=>{stage.classList.toggle('is-active',i===n);stage.setAttribute('aria-hidden',String(i!==n))});
   root.scrollTop=0;dialog.scrollTop=0;
    document.dispatchEvent(new CustomEvent('winter:cosmos-stage',{detail:{stage:stages[n].id}}));
   syncSky();
   const title=stages[n].querySelector('h2')||stages[n].querySelector('button');
   if(title){title.setAttribute('tabindex','-1');title.focus({preventScroll:true})}
 }
 function resize(){
   dpr=Math.min(window.devicePixelRatio||1,1.5);
   w=window.innerWidth;h=window.innerHeight;
   canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr);
   ctx.setTransform(dpr,0,0,dpr,0,0);
   twinkles=Array.from({length:Math.min(110,Math.round(w*h/11500))},()=>({
      x:Math.random()*w,y:Math.random()*h,r:between(.3,1.6),phase:between(0,6.283),alpha:between(.27,.8),speed:between(.2,.7)
   }));
 }
 function skyActive(){return dialog.open&&current<3&&current!==1&&!document.hidden&&dialog.dataset.motion!=='off'&&!reduced?.matches}
 function syncSky(){
   if(raf){cancelAnimationFrame(raf);raf=0}
   if(!skyActive()){if(ctx)ctx.clearRect(0,0,w,h);return}
   resize();last=0;shooting=[];
   raf=requestAnimationFrame(starLoop);
 }
 function starLoop(t){
   if(!ctx||!skyActive()){raf=0;return}
   if(last&&t-last<29){raf=requestAnimationFrame(starLoop);return}
   const dt=Math.min(2.8,(t-(last||t-16))/16);last=t;
   ctx.clearRect(0,0,w,h);
   for(const dot of twinkles){
     const brightness=dot.alpha*(.77+.23*Math.cos(t*.001*dot.speed+dot.phase));
     ctx.fillStyle='rgba(224,226,249,'+brightness+')';ctx.beginPath();ctx.arc(dot.x,dot.y,dot.r,0,Math.PI*2);ctx.fill();
   }
   if(!reduced?.matches){
     if(Math.random()<.006 && shooting.length<2)shooting.push({x:between(.3,.95)*w,y:between(.05,.42)*h,v:between(5,10),life:1});
     for(const p of shooting){
       const len=54;p.x-=p.v*dt;p.y+=p.v*.53*dt;p.life-=.018*dt;
       const grd=ctx.createLinearGradient(p.x,p.y,p.x+len,p.y-len*.53);
       grd.addColorStop(0,'rgba(255,247,230,'+Math.max(0,p.life*.82)+')');grd.addColorStop(1,'rgba(255,247,230,0)');
       ctx.beginPath();ctx.strokeStyle=grd;ctx.lineWidth=1.4;ctx.moveTo(p.x,p.y);ctx.lineTo(p.x+len,p.y-len*.53);ctx.stroke();
     }
     shooting=shooting.filter(p=>p.life>0&&p.y<h);
   }
   raf=requestAnimationFrame(starLoop);
 }
 function open(){
   if(dialog.open)return;
   preview.hidden=true;selected=-1;returnFocus=document.activeElement;
   dialog.showModal();showStage(0);
 }
 function close(){
   if(!preview.hidden){closePhoto();return}
   if(current===1&&!starReader.hidden){document.getElementById('library-reader-close').click();return}
   if(parents[current]!==null){showStage(parents[current]);return}
   if(dialog.open)dialog.close();
 }
 closeButton.addEventListener('click',close);
 dialog.addEventListener('close',()=>{
   clearTimeout(introTimer);
    if(raf){cancelAnimationFrame(raf);raf=0}shooting=[];returnFocus?.focus?.({preventScroll:true});
 });
 const hasParentView=()=>!preview.hidden||parents[current]!==null||current===1&&!starReader.hidden;
 // Handle nested Escape before the browser's CloseWatcher. Repeated native
 // cancel requests can be non-cancelable and otherwise dismiss the entire sky.
 dialog.addEventListener('keydown',e=>{if(e.key==='Escape'&&hasParentView()){e.preventDefault();e.stopPropagation();close()}});
 dialog.addEventListener('cancel',e=>{if(hasParentView()){e.preventDefault();close()}});
 new MutationObserver(updateBackControl).observe(starReader,{attributes:true,attributeFilter:['hidden']});
 document.addEventListener('keydown',e=>{
   if(!dialog.open || preview.hidden)return;
   if(e.key==='ArrowRight'){e.preventDefault();openPhoto(selected+1)}
   if(e.key==='ArrowLeft'){e.preventDefault();openPhoto(selected-1)}
 });
 window.addEventListener('resize',()=>{if(skyActive())resize()},{passive:true});
 document.addEventListener('visibilitychange',syncSky);
 reduced?.addEventListener('change',syncSky);
 new MutationObserver(syncSky).observe(dialog,{attributes:true,attributeFilter:['data-motion']});

 document.getElementById('cosmos-to-stars').addEventListener('click',()=>showStage(1));
 document.getElementById('cosmos-to-apod').addEventListener('click',()=>showStage(2));
 document.getElementById('cosmos-to-gallery').addEventListener('click',()=>showStage(3));
 document.getElementById('cosmos-gallery-to-creator').addEventListener('click',()=>showStage(4));
  document.getElementById('cosmos-creator-back').addEventListener('click',()=>showStage(3));
  document.getElementById('cosmos-gallery-home').addEventListener('click',()=>{
   dialog.close();location.hash='#home';
 });
 document.getElementById('cosmos-to-closing').addEventListener('click',()=>showStage(5));
 document.getElementById('cosmos-closing-back').addEventListener('click',()=>showStage(4));
 document.getElementById('cosmos-closing-home').addEventListener('click',()=>{dialog.close();location.hash='#home';});
 document.addEventListener('winter:cosmos-open',open);
})();
