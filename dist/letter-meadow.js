import { landscape, drawGarden, release, framing } from './meadow-art.js?v=dusk15';

// Index into Gwen's original letter. No second copy of her text or attribution.
const passages=[36,37,43,46,64,80,83,85,86,87,97,104,120,163,126,136,137,138,148,160,166,167,169,170,171];
const $=id=>document.getElementById(id);
const sky='assets/letters/twilight.webp';
const initial=13;

export function createMeadow({root,shell,reading,paragraphs,quiet}){
 const stage=$('letter-meadow'),canvas=$('meadow-paint'),field=$('meadow-flowers');
 const line=$('meadow-line'),title=$('meadow-title'),back=$('leave-meadow');
 const printer=$('meadow-print'),download=printer.querySelector('a'),photo=printer.querySelector('img');
 const printButton=$('make-print'),guide=$('meadow-guide');
 const ctx=canvas.getContext('2d');
 let lines=passages.map(i=>paragraphs[i]);
 let turning=null;
 if(!ctx||lines.some(t=>!t))throw Error('Cannot prepare the flower studies');
 let selected=initial,meadow=null,returnTo=null,top=0;
 let frame=0,stamp=0,elapsed=0,gesture=null,brush=null,job=0,blob=null,visible=false;
 const paused=()=>!visible||document.hidden||printer.open||!!document.body.dataset.ourWorldOpen;
 const controls=lines.map((text,index)=>{
   const btn=document.createElement('button');
   btn.type='button';btn.setAttribute('aria-pressed','false');
   btn.addEventListener('click',event=>{
     // Pointer activation uses the nearest *visible* flower. Keyboard and
     // screen-reader clicks have no pointing coordinates.
     if(event.detail===0)choose(index);
   });
   field.append(btn);
   return btn;
 });
 function fit(){
   if(!visible)return;
   const w=stage.clientWidth,h=stage.clientHeight;
   if(!w||!h||meadow?.w===w&&meadow.h===h)return;
   const dpr=Math.min(devicePixelRatio||1,3,Math.sqrt(4100000/(w*h)));
   canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr);
   ctx.setTransform(canvas.width/w,0,0,canvas.height/h,0,0);
   release(meadow);
   const focus=parseFloat(getComputedStyle(document.querySelector('.letter-dusk')).getPropertyValue('--camera'))/100;
   meadow=landscape(w,h,focus);
   meadow.layers.forEach((b,i)=>{
     const r=Math.max(22,b.radius);
     Object.assign(controls[i].style,{left:b.x+'px',top:b.y+'px',width:2*r+'px',height:2*r+'px'});
   });
   render();
 }
 const resize=new ResizeObserver(fit);
 function render(){
   if(!meadow)return;
   drawGarden(ctx,meadow,quiet()?6:elapsed,selected,!quiet());
 }
 function advance(now){
   frame=0;
   if(paused()||quiet()||!meadow)return;
   if(!stamp||now-stamp>=30){
     // Keep the reveal on time on slower devices. Only the spring needs a
     // short bounded step to remain stable after a dropped frame.
     const delta=stamp?(now-stamp)/1000:.016;
     const dt=Math.min(.05,delta);
     stamp=now;elapsed+=delta;
     for(const b of meadow.layers){
       b.velocity-=(b.sway*58+b.velocity*8.8)*dt;
       b.sway+=b.velocity*dt;
       b.flash=Math.max(0,b.flash-1.18*dt);
     }
     render();
   }
   frame=requestAnimationFrame(advance);
 }
 function sync(){
   cancelAnimationFrame(frame);frame=0;stamp=0;
   if(paused())return;
   if(!quiet())frame=requestAnimationFrame(advance);
   else {
     elapsed=6;
     for(const b of meadow.layers)b.velocity=b.flash=b.sway=0;
     render();
   }
 }
 function showLine(text){
   $('bloom-count').textContent=String((selected-initial+25)%25+1).padStart(2,'0')+'  /  25';
   line.toggleAttribute('data-long',text.length>25);
   const comma=text.indexOf('，');
   if(comma>=3&&comma<10&&text.length-comma<=12){
     const clause=document.createElement('span');
     clause.style.display='block';
     clause.textContent=text.slice(comma+1);
     line.replaceChildren(text.slice(0,comma+1),clause);
   }else line.textContent=text;
 }
 function choose(i){
   if(!visible||!meadow)return;
   const b=meadow.layers[i];
   controls[selected].setAttribute('aria-pressed','false');
   selected=i;
   controls[i].setAttribute('aria-pressed','true');
   showLine(lines[i]);
   if(!quiet()){
     b.flash=1;b.velocity=2.5;
     line.getAnimations().forEach(a=>a.cancel());
     line.animate([{opacity:0,translate:'0 8px'},{opacity:1,translate:'0 0'}],
        {duration:570,easing:'cubic-bezier(.18,.76,.24,1)'});
   }else render();
 }
 $('bloom-next').addEventListener('click',()=>choose((selected+1)%25));
 $('bloom-prev').addEventListener('click',()=>choose((selected+24)%25));
 function local(event){
   const box=canvas.getBoundingClientRect();
   return {x:event.clientX-box.left,y:event.clientY-box.top};
 }
 function breeze(point){
   if(!quiet()){
     const radius=Math.max(60,meadow.s*.19);
     const speed=brush?Math.max(-1,Math.min(1,(point.x-brush.x)/12)):0;
     for(const b of meadow.layers){
       const delta=b.x-point.x;
       const contact=Math.max(0,1-Math.hypot(delta,b.y-point.y)/radius);
       if(!contact)continue;
       b.velocity=Math.max(-4,Math.min(4,b.velocity+(speed*1.8+Math.sign(delta)*.55)*contact));
       b.flash=Math.max(b.flash,contact);
     }
   }
   brush=point;
 }
 field.addEventListener('pointerdown',event=>{
   if(!event.isPrimary||event.button!==0||!meadow)return;
   const start=local(event);
   gesture={id:event.pointerId,start,drag:false};
   brush=null;breeze(start);
   field.setPointerCapture(event.pointerId);
 });
 field.addEventListener('pointermove',event=>{
   if(!event.isPrimary||!meadow)return;
   const p=local(event);
   if(gesture&&Math.hypot(gesture.start.x-p.x,gesture.start.y-p.y)>10)gesture.drag=true;
   breeze(p);
 });
 field.addEventListener('pointerup',event=>{
   if(gesture?.id!==event.pointerId||!meadow)return;
   const {start,drag}=gesture;gesture=brush=null;
   if(drag)return;
   let nearest=-1,distance=Infinity;
   meadow.layers.forEach((b,i)=>{
     const d=Math.hypot(b.x+b.radius*b.sway-start.x,b.y-start.y);
     if(d<distance&&d<=Math.max(42,b.radius*1.45)){nearest=i;distance=d;}
   });
   if(nearest>=0)choose(nearest);
 });
 field.addEventListener('pointercancel',()=>{gesture=brush=null;});
 field.addEventListener('pointerleave',()=>{brush=null;});
 async function enter(trigger,paragraphs){
   if(turning)return;
   if(visible)return;
   top=root.scrollTop;returnTo=trigger;
   lines=passages.map(i=>paragraphs[i]);
   controls.forEach((control,i)=>control.setAttribute('aria-label',lines[i]));
   if(!quiet()){
     const handoff=reading.animate([{opacity:1,translate:'0 0'},{opacity:0,translate:'0 12vh'}],
       {duration:600,easing:'cubic-bezier(.53,.05,.77,.64)',fill:'forwards'});
     turning=handoff;
     await handoff.finished.catch(()=>{});
     if(turning!==handoff)return;
     handoff.cancel();turning=null;
   }
   visible=true;elapsed=quiet()?6:0;
   reading.hidden=true;stage.hidden=false;root.scrollTop=0;
   shell.dataset.meadow='true';
   fit();resize.observe(stage);sync();
   controls[selected].setAttribute('aria-pressed','true');showLine(lines[selected]);
   title.focus({preventScroll:true});
   if(!quiet()){
     stage.animate([{opacity:0},{opacity:1}],{duration:1050,easing:'ease-out'});
     stage.querySelector('.meadow-dedication').animate([{opacity:0,translate:'0 12px'},{opacity:1,translate:'0 0'}],{delay:260,duration:1120,fill:'backwards'});
   }
 }
 function leave(restore=true){
   turning?.cancel();turning=null;
   if(!visible)return;
   visible=false;job++;resize.disconnect();sync();
   if(printer.open)printer.close();
   printButton.disabled=false;
   stage.hidden=true;delete shell.dataset.meadow;
   release(meadow);
   meadow=gesture=brush=null;
   canvas.width=canvas.height=1;
   reading.hidden=false;
   if(restore){
     root.scrollTop=top;
     returnTo?.focus({preventScroll:true});
     if(!quiet())reading.animate([{opacity:.1},{opacity:1}],{duration:480});
   }
 }
 back.addEventListener('click',()=>leave());
 stage.addEventListener('keydown',e=>{if(e.key==='Escape'&&!printer.open){e.stopPropagation();leave();}});
 document.addEventListener('visibilitychange',sync);
 new MutationObserver(sync).observe(document.body,{attributes:true,attributeFilter:['data-our-world-open']});
 new MutationObserver(sync).observe(shell,{attributes:true,attributeFilter:['data-motion']});
 matchMedia('(prefers-reduced-motion:reduce)').addEventListener('change',sync);

 // A real PNG, rendered locally for iOS long-press as well as normal download.
 printButton.addEventListener('click',async()=>{
   if(!visible||printButton.disabled)return;
   const ticket=++job,index=selected;
   const scene=new Image();scene.src=sky;
   printButton.disabled=true;printButton.textContent='正在印花…';
   try{
     await Promise.all([scene.decode(),document.fonts.ready]);
     if(!visible||ticket!==job)return;
     const file=await wallpaper(scene,lines[index],index,getComputedStyle(title).fontFamily,
       getComputedStyle(line).fontFamily,getComputedStyle(stage.querySelector('.meadow-dedication p')).fontFamily);
     if(!visible||ticket!==job)return;
     if(!file)throw Error('Missing print');
     blob=URL.createObjectURL(file);
     photo.src=blob;download.href=blob;
     printer.showModal();sync();
   }catch{
     guide.textContent='壁纸还没印好，稍后再试一次。';
   }finally{
     printButton.disabled=false;printButton.textContent='留作壁纸 ↗';
   }
 });
 $('close-print').addEventListener('click',()=>printer.close());
 printer.addEventListener('close',()=>{
   if(blob)URL.revokeObjectURL(blob);
   blob=null;photo.removeAttribute('src');download.removeAttribute('href');sync();
 });
 function clear(){
   leave(false);
   lines=[];selected=initial;returnTo=null;
   controls.forEach(control=>{control.removeAttribute('aria-label');control.setAttribute('aria-pressed','false');});
 }
 return {enter,leave,clear};
}

function wallpaper(image,text,index,latin,chinese,signature){
 const w=1440,h=2560;
 function sheet(){
   const canvas=document.createElement('canvas');canvas.width=w;canvas.height=h;
   return canvas;
 }
 const canvas=sheet(),c=canvas.getContext('2d');
 const {scale,left,top}=framing(w,h,.30);
 c.drawImage(image,left,top,image.width*scale,image.height*scale);
 const light=c.createLinearGradient(0,0,0,h);
 light.addColorStop(0,'#050e2840');light.addColorStop(.35,'#0b153571');light.addColorStop(.62,'#102b5400');light.addColorStop(1,'#06132072');
 c.fillStyle=light;c.fillRect(0,0,w,h);
 const flora=sheet(),art=landscape(w,h,.30);
 drawGarden(flora.getContext('2d'),art,6,index,false);
 release(art);
 c.drawImage(flora,0,0);flora.width=flora.height=1;
 // Leave the top of the print clear for the lock-screen clock.
 c.textAlign='center';c.shadowColor='#231c30a1';c.shadowBlur=18;
 c.fillStyle='#ffe7b9';c.font='italic 500 76px '+latin;
 c.fillText('For your 25th winter',w/2,592);
 const rows=[];
 const chars=Array.from(text),width=Math.ceil(chars.length/Math.ceil(chars.length/15));
 for(let i=0;i<chars.length;){
   let end=i+width;
   if(/[，。！？、]/.test(chars[end]||''))end++;
   rows.push(chars.slice(i,end).join(''));i=end;
 }
 c.fillStyle='#fff7e7';c.font='400 76px '+chinese;
 const y=800-(rows.length-1)*53;
 rows.forEach((row,i)=>c.fillText(row,w/2,y+i*108,1220));
 c.font='400 110px '+signature;c.fillText('Gwen',w/2,y+108*rows.length+46);
 return new Promise(resolve=>canvas.toBlob(file=>{
   canvas.width=canvas.height=1;
   resolve(file);
 },'image/png'));
}
