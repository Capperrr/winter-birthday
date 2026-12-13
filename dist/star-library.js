/* The literary sky owns only #cosmos-blessings. No external renderer or paid service. */
const root=document.getElementById('star-library');
const dialog=document.getElementById('winter-cosmos-dialog');
const stage=document.getElementById('cosmos-blessings');
const field=document.getElementById('library-field');
const canvas=document.getElementById('library-sky');
const reader=document.getElementById('library-reader');
const body=document.getElementById('library-reading-body');
const closeButton=document.getElementById('library-reader-close');
const status=document.getElementById('library-load-status');
const retry=document.getElementById('library-retry');
const environment=root.querySelector('.library-environment');
const reduced=matchMedia('(prefers-reduced-motion:reduce)');
let ctx=null;
try{ctx=canvas.getContext('2d',{alpha:true});}catch{}
const storageKey='winter-star-library-read-v1';
const categories={keepsake:'留给你的话',love:'关于爱',memory:'我们与以后',time:'关于时间',life:'关于生命',growth:'慢慢长大',freedom:'自由生长',books:'文学收藏',quiet:'无声的星光'};
let read=new Set();
try{const saved=JSON.parse(localStorage.getItem(storageKey)||'[]');if(Array.isArray(saved))read=new Set(saved.filter(x=>typeof x==='string'));}catch{}
const discovered=new Set(read);
const buttons=new Map();
const targetPoses=new WeakMap();
let records=[],loading=null,active=false,raf=0,last=0,w=0,h=0,dpr=1,spacing=0,period=0,safeTop=0,safeBottom=0;
let pan=0,velocity=0,gesture=null,suppressUntil=0,hoverId=null,selected=null,focusRecord=null,focusDepth=0,closing=false;
let entered=0,trace=[],particles=[],frameCount=0,lastFps=0,fpsFrames=0,fps=0,lowFrames=0,slow=false,paintMs=0;
let tilt={x:0,y:0},pointer={x:0,y:0,until:0};
let bounds={left:0,top:0};
let flatUrl='',flatSize='',failedFlatSize='',baking=false,quality='layered';
let ambientTimer=0,meteorAt=-Infinity;
const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x));
const mod=(x,n)=>((x%n)+n)%n;
const seed=i=>{const n=Math.sin(i*127.1+311.7)*43758.5453;return n-Math.floor(n);};
const dust=Array.from({length:160},(_,i)=>({x:seed(i+1),y:seed(i+210),z:.2+seed(i+44)*.8,r:.25+seed(i+97)*.75,phase:seed(i+33)*Math.PI*2}));
root.dataset.render=ctx?'canvas':'dom';
root.dataset.quality=quality;
field.tabIndex=0;

function live(){return dialog.open&&stage.classList.contains('is-active')&&!document.hidden&&!document.body.dataset.ourWorldOpen;}
function moving(){return !reduced.matches&&dialog.dataset.motion!=='off';}
function measure(){
 const r=root.getBoundingClientRect();bounds={left:r.left,top:r.top};w=r.width;h=r.height;
 if(!w||!h)return;
 const title=root.querySelector('.library-heading').getBoundingClientRect();
 const footer=root.querySelector('.library-footer').getBoundingClientRect();
 safeTop=Math.max(title.bottom-r.top+38,Math.min(h*.33,245));
 safeBottom=Math.max(footer.height+34,76);
 if(h<620)safeTop=Math.min(safeTop,190);
 spacing=Math.max(115,Math.min(420,w*.34));
 // Silent stars remain in the sky, but must not add an empty seam wider than a
 // phone viewport when a reader follows the right-swipe hint around the loop.
 period=(Math.max(3,...records.filter(x=>x.body).map(x=>x.position.x))+.65)*spacing;
 dpr=Math.min(devicePixelRatio||1,2);
 const cw=Math.round(w*dpr),ch=Math.round(h*dpr);
 if(canvas.width!==cw||canvas.height!==ch){canvas.width=cw;canvas.height=ch;ctx?.setTransform(dpr,0,0,dpr,0,0);}
 if(quality==='composited'&&flatSize!==`${cw}x${ch}`)compositeEnvironment();
}
// Software compositors can spend far more time blending full-screen image planes
// than drawing the stars. Bake those SAME local layers once at the current Retina
// resolution; keep the interactive stars, touch response and text at full quality.
async function compositeEnvironment(){
 if(baking||!ctx||!w||!h)return;
 const width=Math.round(w*dpr),height=Math.round(h*dpr),key=`${width}x${height}`;
 if(failedFlatSize===key)return;
 baking=true;let complete=false;
 try{
  const images=[...environment.querySelectorAll('picture img')];
  const decoded=await Promise.all(images.map(img=>img.decode().then(()=>true).catch(()=>false)));
  if(!decoded[0])return;
  const plate=document.createElement('canvas');plate.width=width;plate.height=height;
  const ink=plate.getContext('2d',{alpha:false});if(!ink)return;
  ink.fillStyle='#030812';ink.fillRect(0,0,width,height);
  for(let i=0;i<images.length;i++){
   if(!decoded[i])continue;
   const img=images[i],scale=Math.max(width/img.naturalWidth,height/img.naturalHeight)*[1.025,1.035,1.04][i];
   const iw=img.naturalWidth*scale,ih=img.naturalHeight*scale;
   ink.globalAlpha=[.43,.22,.7][i]*(i===1 ? .7 : 1);ink.drawImage(img,(width-iw)*.54,(height-ih)*.5,iw,ih);
  }
  ink.globalAlpha=1;
  const side=ink.createLinearGradient(0,0,width,0);side.addColorStop(0,'#030813b0');side.addColorStop(.76,'#03081300');ink.fillStyle=side;ink.fillRect(0,0,width,height);
  const top=ink.createLinearGradient(0,0,0,height);for(const [point,color] of [[0,'#020713b3'],[.5,'#02071316'],[.7,'#02081215'],[1,'#02061199']])top.addColorStop(point,color);ink.fillStyle=top;ink.fillRect(0,0,width,height);
  const blob=await new Promise(resolve=>plate.toBlob(resolve,'image/png'));if(!blob)return;
  const url=URL.createObjectURL(blob),image=new Image();image.className='library-composite';image.alt='';image.src=url;
  try{await image.decode();}catch{URL.revokeObjectURL(url);return;}
  environment.querySelector('.library-composite')?.remove();environment.prepend(image);
  if(flatUrl)URL.revokeObjectURL(flatUrl);flatUrl=url;flatSize=key;quality='composited';root.dataset.quality=quality;
  complete=true;failedFlatSize='';
 }finally{baking=false;if(!complete)failedFlatSize=key;if(quality==='composited'&&active&&key!==`${Math.round(w*dpr)}x${Math.round(h*dpr)}`)queueMicrotask(compositeEnvironment);}
}
function project(record,withFocus=true){
 let x=mod(record.position.x*spacing-pan,period);
 if(x>period-w*.23)x-=period;
 x+=tilt.x*record.position.depth*13;
 const horizon=Math.min(h-safeBottom,h*(w/h<.85 ? .62 : .68));
 let y=safeTop+Math.max(110,horizon-safeTop)*record.position.y+tilt.y*record.position.depth*9;
 if(withFocus&&record===focusRecord&&focusDepth>.001){
  x+=(w*.5-x)*focusDepth;
  y+=(Math.max(76,reader.offsetTop+16)-y)*focusDepth;
 }
 return{x,y};
}
function available(record,p,t){
 if(record.hidden&&!discovered.has(record.id)){
  if(p.x>30&&p.x<w-30&&((t-entered>8000&&pointer.until>t&&Math.hypot(p.x-pointer.x,p.y-pointer.y)<130)||(t-entered>18000&&Math.abs(pan)>spacing*.3)))discovered.add(record.id);
  else return false;
 }
 return !!record.body&&p.x>22&&p.x<w-22&&p.y>safeTop-20&&p.y<h-safeBottom+12;
}
function setPlane(name,value){const text=value.toFixed(2)+'px';if(root.style.getPropertyValue(name)!==text)root.style.setProperty(name,text);}
function layoutTargets(t){
 const reachable=[];
 for(const record of records){
  const button=buttons.get(record.id);if(!button)continue;
  const p=project(record),shown=available(record,p,t)&&!selected&&!closing&&!reachable.some(other=>Math.abs(other.x-p.x)<52&&Math.abs(other.y-p.y)<52);
  if(shown)reachable.push(p);
  if(button.hidden===shown){button.hidden=!shown;button.disabled=!shown;button.tabIndex=shown?0:-1;button.setAttribute('aria-hidden',String(!shown));}
  if(shown){const transform=`translate3d(${(p.x-24).toFixed(2)}px,${(p.y-24).toFixed(2)}px,0)`;if(targetPoses.get(button)!==transform){button.style.transform=transform;targetPoses.set(button,transform);}}
  const isRead=String(read.has(record.id));if(button.dataset.read!==isRead)button.dataset.read=isRead;
 }
}
function markRead(record){
 read.add(record.id);discovered.add(record.id);
 try{localStorage.setItem(storageKey,JSON.stringify([...read]));}catch{}
}
function sourceText(record){
 const source=record.source||{};
 if(source.verification==='verified')return [record.author,source.title&&'《'+source.title+'》',source.translator&&source.translator+' 译',source.page].filter(Boolean).join(' · ');
 return '';
}
function openRecord(record){
 if(performance.now()<suppressUntil||!record.body||closing)return;
 selected=record;focusRecord=record;hoverId=null;velocity=0;gesture=null;markRead(record);
 body.textContent=record.body;body.dataset.language=/^[\x00-\x7F\u2018-\u201D\s.,’]+$/.test(record.body)?'en':'zh';
 document.getElementById('library-reading-category').textContent=categories[record.category]||'留给你的话';
 document.getElementById('library-reading-source').textContent=sourceText(record);
 reader.hidden=false;reader.scrollTop=0;root.dataset.reading='true';
 if(moving())reader.animate([{opacity:0,translate:'0 13px'},{opacity:1,translate:'0 0'}],{duration:620,easing:'cubic-bezier(.2,.7,.2,1)'});
 body.focus({preventScroll:true});
 document.getElementById('library-live').textContent=record.body;
 layoutTargets(performance.now());requestFrame();
}
function wordsToDust(record){
 if(!moving())return;
 const node=body.firstChild;if(!node||node.nodeType!==Node.TEXT_NODE)return;
 const area=reader.getBoundingClientRect(),target=project(record,false),range=document.createRange();
 const text=node.textContent;const stride=Math.max(1,Math.ceil(text.length/80));
 for(let i=0;i<text.length;i+=stride){
  if(/\s/.test(text[i]))continue;
  range.setStart(node,i);range.setEnd(node,Math.min(i+1,text.length));const r=range.getBoundingClientRect();
  if(r.bottom<area.top||r.top>area.bottom)continue;
  particles.push({x:r.left-bounds.left+r.width*.5,y:r.top-bounds.top+r.height*.5,tx:target.x,ty:target.y,start:performance.now(),duration:600+seed(i)*500,bend:(seed(i+11)-.5)*38,r:.45+seed(i+7)*.7});
 }
}
async function closeReader({focus=true,immediate=false}={}){
 if(!selected||closing)return;
 const previous=selected;closing=true;
 if(!immediate)wordsToDust(previous);
 if(!immediate&&moving())await reader.animate([{opacity:1,translate:'0 0'},{opacity:0,translate:'0 -5px'}],{duration:240,fill:'forwards'}).finished.catch(()=>{});
 for(const a of reader.getAnimations())a.cancel();
 reader.hidden=true;delete root.dataset.reading;selected=null;closing=false;
 if(!moving()){focusDepth=0;focusRecord=null;}
 layoutTargets(performance.now());
 if(focus&&!buttons.get(previous.id)?.hidden)buttons.get(previous.id)?.focus({preventScroll:true});
 requestFrame();
}
function drawStar(x,y,r,color,alpha,hot=false){
 if(!ctx||alpha<.005)return;
 ctx.globalAlpha=clamp(alpha);ctx.fillStyle=color;
 ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.fill();
 if(hot){
  ctx.strokeStyle=color;ctx.lineWidth=.45;ctx.globalAlpha=clamp(alpha*.24);
  ctx.beginPath();ctx.moveTo(x-r*2,y);ctx.lineTo(x+r*2,y);ctx.moveTo(x,y-r*2.7);ctx.lineTo(x,y+r*2.7);ctx.stroke();
  const g=ctx.createRadialGradient(x,y,0,x,y,r*4.5);g.addColorStop(0,color+'1a');g.addColorStop(1,color+'00');ctx.fillStyle=g;ctx.globalAlpha=alpha;ctx.fillRect(x-r*4.5,y-r*4.5,r*9,r*9);
 }
}
function paint(t,dt=.016){
 const started=performance.now();
 layoutTargets(t);
 if(!ctx||!w||!h)return;
 ctx.clearRect(0,0,w,h);ctx.globalAlpha=1;
 const isMoving=moving(),inside=pointer.until>t;
 const readRect=selected?reader.getBoundingClientRect():null;
 const obscured=(x,y)=>!!readRect&&x>readRect.left-bounds.left-25&&x<readRect.right-bounds.left+25&&y>readRect.top-bounds.top-20&&y<readRect.bottom-bounds.top+20;
 const density=slow?90:160;
 for(let i=0;i<density;i++){
  const dot=dust[i];let x=mod(dot.x*w-pan*dot.z*.026,w),y=dot.y*h;
  let a=.15+dot.z*.24;
  if(isMoving)a*=.83+.17*Math.sin(t*.00019*(.5+dot.z)+dot.phase);
  for(const sample of trace){const age=(t-sample.t)/950;if(age<0||age>1)continue;const dx=x-sample.x,dy=y-sample.y,d=Math.hypot(dx,dy);if(d<105){const force=(1-d/105)*(1-age);x+=dx/Math.max(1,d)*force*8;y+=dy/Math.max(1,d)*force*8;a+=force*.19;}}
  drawStar(x,y,dot.r,'#c8d9e8',obscured(x,y)?0:selected?a*.26:a);
 }
 // Only already-read neighbours make a small, organic star chart. No orbit or progress UI.
 const known=records.filter(r=>read.has(r.id)&&r.body);
 ctx.lineWidth=.65;ctx.strokeStyle='#ddcba2';
 for(let i=0;i<known.length;i++){
  const a=project(known[i]),next=known.slice(i+1).find(r=>r.category===known[i].category);
  if(!next)continue;const b=project(next);
  if(Math.hypot(a.x-b.x,a.y-b.y)>Math.min(w*.73,430)||a.x<0||b.x<0||a.x>w||b.x>w)continue;
  if(selected)continue;
  ctx.globalAlpha=.15;ctx.beginPath();ctx.moveTo(a.x,a.y);ctx.lineTo(b.x,b.y);ctx.stroke();
 }
 for(let i=0;i<records.length;i++){
  const record=records[i],p=project(record);if(p.x< -30||p.x>w+30)continue;
  const isRead=read.has(record.id),awake=!record.hidden||discovered.has(record.id),hot=record.id===hoverId||record===focusRecord&&focusDepth>.1;
  const reveal=isMoving?clamp((t-entered-(i%5)*110)/900):1;
  const readable=!!record.body&&awake&&(record===selected||!buttons.get(record.id)?.hidden);
  // The tiny native light and its invisible touch target share one position.
  // Native compositing twinkles while idle without uploading a full Retina canvas.
  if(readable&&record!==selected)continue;
  let alpha=(readable ? .76 : .35)*(awake?1:.48)*reveal;
  if(isMoving)alpha*=.89+.11*Math.sin(t*(.00026+(i%7)*.000019)+i*1.713);
  if(selected&&record!==selected)alpha*=obscured(p.x,p.y)?0:.25;
  const radius=(readable?1.25:0.7)+record.position.depth*.6+(hot ? .65 : 0);
  drawStar(p.x,p.y,radius,isRead?'#e6d0a2':record.color,alpha,readable);
 }
 // A quiet meteor is ambient only. It never contains time-limited, missable content.
 const meteor=t-meteorAt;if(isMoving&&!selected&&meteor>=0&&meteor<1300){
  const k=meteor/1300,x=w*.78-k*w*.25,y=safeTop*.72+k*70;ctx.globalAlpha=Math.sin(k*Math.PI)*.32;ctx.strokeStyle='#d3deea';ctx.lineWidth=.9;ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x+26,y-9);ctx.stroke();
 }
 particles=particles.filter(p=>t-p.start<p.duration);
 for(const p of particles){const k=clamp((t-p.start)/p.duration),ease=k*k*(3-2*k);drawStar(p.x+(p.tx-p.x)*ease+Math.sin(k*Math.PI)*p.bend,p.y+(p.ty-p.y)*ease,p.r,'#e4d6bb',(1-k)*.7);}
 ctx.globalAlpha=1;
 if(inside&&isMoving&&!selected){const g=ctx.createRadialGradient(pointer.x,pointer.y,0,pointer.x,pointer.y,64);g.addColorStop(0,'#b8d4ef07');g.addColorStop(1,'#b8d4ef00');ctx.fillStyle=g;ctx.fillRect(pointer.x-64,pointer.y-64,128,128);}
 paintMs=paintMs*.9+(performance.now()-started)*.1;
}
function tick(t){
 raf=0;if(!active)return;
 const elapsed=last?t-last:16,dt=clamp(elapsed/1000,.001,.25);last=t;
 if(elapsed>32)lowFrames++;else lowFrames=Math.max(0,lowFrames-1);if(lowFrames>40)slow=true;
 if(quality==='layered'&&lowFrames>6&&t-entered>1500&&!gesture&&!selected)compositeEnvironment();
 if(!gesture&&Math.abs(velocity)>.2){const decay=Math.exp(-4.7*dt);pan+=velocity*(1-decay)/4.7;velocity*=decay;}else if(!gesture)velocity=0;
 const livePointer=pointer.until>t&&!selected;
 tilt.x+=((livePointer?(pointer.x/w-.5)*2:0)-tilt.x)*(1-Math.exp(-dt*5));
 tilt.y+=((livePointer?(pointer.y/h-.5)*2:0)-tilt.y)*(1-Math.exp(-dt*5));
 focusDepth+=((selected?1:0)-focusDepth)*(1-Math.exp(-dt*6));
 if(!moving()){focusDepth=selected?1:0;tilt={x:0,y:0};}
 if(!selected&&focusDepth<.002){focusDepth=0;focusRecord=null;}
 // The sky can be explored indefinitely; image planes stay inside their bleed.
 const drift=Math.sin(pan/Math.max(1,period)*Math.PI*2);
 setPlane('--sky-far-x',-tilt.x*2-drift*2);setPlane('--sky-far-y',-tilt.y*1.5);
 setPlane('--sky-mid-x',-tilt.x*Math.min(7,w*.01)-drift*Math.min(4,w*.004));setPlane('--sky-mid-y',-tilt.y*3);
 setPlane('--sky-near-x',-tilt.x*Math.min(14,w*.012)-drift*2);setPlane('--sky-near-y',-tilt.y*5);
 trace=trace.filter(p=>t-p.t<950);paint(t,dt);frameCount++;fpsFrames++;
 if(t-lastFps>1000){fps=fpsFrames*1000/(t-(lastFps||t-1000));fpsFrames=0;lastFps=t;}
 const settling=Math.abs(velocity)>.2||Math.abs(tilt.x)+Math.abs(tilt.y)>.004||Math.abs(focusDepth-(selected?1:0))>.002;
 const animating=gesture||livePointer||settling||trace.length||particles.length||t-meteorAt<1300||t-entered<2400;
 if(moving()&&ctx&&animating)raf=requestAnimationFrame(tick);
 else scheduleAmbient();
}
function requestFrame(){if(active&&!raf){last=0;lastFps=performance.now();fpsFrames=0;fps=0;raf=requestAnimationFrame(tick);}}
function scheduleAmbient(){
 if(ambientTimer||!active||!moving()||!ctx)return;
 ambientTimer=setTimeout(()=>{ambientTimer=0;if(active&&moving()&&!selected){meteorAt=performance.now();requestFrame();}scheduleAmbient();},23000+seed(frameCount+8)*8000);
}
async function load(){
 if(records.length)return;
 if(loading)return loading;
 root.dataset.state='loading';status.textContent='星光正在抵达…';retry.hidden=true;
 loading=fetch(new URL('./assets/star-library.json',import.meta.url)).then(r=>{if(!r.ok)throw Error('Star library HTTP '+r.status);return r.json();}).then(data=>{
  const ids=new Set();
  for(const record of data.entries){if(!record.id||ids.has(record.id)||typeof record.body!=='string'||!Number.isFinite(record.position?.x)||!Number.isFinite(record.position?.y))throw Error('Invalid star record');ids.add(record.id);}
  records=data.entries;
  for(const [index,record] of records.entries()){
   if(!record.body)continue;
   const b=document.createElement('button');b.type='button';b.className='library-star-target';b.dataset.starId=record.id;
   b.setAttribute('aria-label','星光：'+record.body.slice(0,22)+(record.body.length>22?'…':''));
   b.style.setProperty('--star-color',record.color);b.style.setProperty('--star-size',(2.5+record.position.depth*1.2).toFixed(2)+'px');b.style.setProperty('--star-cycle',(12+seed(index+93)*15).toFixed(2)+'s');b.style.setProperty('--star-phase',(-seed(index+34)*27).toFixed(2)+'s');
   const fallback=document.createElement('span');fallback.className='library-star-fallback';fallback.setAttribute('aria-hidden','true');b.append(fallback);
   b.addEventListener('click',()=>openRecord(record));b.addEventListener('pointerenter',()=>{hoverId=record.id;requestFrame();});b.addEventListener('pointerleave',()=>{hoverId=null;requestFrame();});b.addEventListener('focus',()=>{hoverId=record.id;requestFrame();});b.addEventListener('blur',()=>{hoverId=null;requestFrame();});
   buttons.set(record.id,b);field.append(b);
  }
  entered=performance.now();root.dataset.state='ready';measure();requestFrame();
 }).catch(error=>{root.dataset.state='error';status.textContent='星光暂时没有抵达。可以再试一次，或先去别处看看。';retry.hidden=false;console.error(error);}).finally(()=>{loading=null;});
 return loading;
}
function sync(){
 const next=live();active=next;root.dataset.active=String(next);root.dataset.reduced=String(!moving());
 dialog.dataset.libraryActive=String(next);
 if(!next){if(raf)cancelAnimationFrame(raf);raf=0;clearTimeout(ambientTimer);ambientTimer=0;gesture=null;velocity=0;trace=[];return;}
 if(!moving()){clearTimeout(ambientTimer);ambientTimer=0;}
 if(!records.length&&root.dataset.state!=='error')load();measure();last=0;requestFrame();
}
function touchPoint(x,y){
 const t=performance.now();pointer={x:x-bounds.left,y:y-bounds.top,until:t+850};
 if(!trace.length||Math.hypot(pointer.x-trace.at(-1).x,pointer.y-trace.at(-1).y)>5)trace.push({x:pointer.x,y:pointer.y,t});
 if(trace.length>14)trace.shift();requestFrame();
}
field.addEventListener('pointerdown',event=>{
 if(!event.isPrimary||event.button!==0||selected)return;
 gesture={id:event.pointerId,x:event.clientX,y:event.clientY,lastX:event.clientX,t:performance.now(),pan,dragging:false,vertical:false};velocity=0;touchPoint(event.clientX,event.clientY);
},{passive:true});
field.addEventListener('pointermove',event=>{
 if(!active||selected)return;touchPoint(event.clientX,event.clientY);
 const g=gesture;if(!g||g.id!==event.pointerId||g.vertical)return;
 const dx=event.clientX-g.x,dy=event.clientY-g.y;
 if(!g.dragging){if(Math.abs(dy)>8&&Math.abs(dy)>Math.abs(dx)*1.15){g.vertical=true;return;}if(Math.abs(dx)<6||Math.abs(dx)<Math.abs(dy)*1.15)return;g.dragging=true;field.dataset.dragging='true';field.setPointerCapture(event.pointerId);}
 const now=performance.now(),dt=Math.max(9,now-g.t);velocity=clamp(-(event.clientX-g.lastX)/dt*1220,-1500,1500);g.t=now;g.lastX=event.clientX;
 pan=g.pan-dx*1.22;requestFrame();
},{passive:true});
function release(event,cancelled=false){
 const g=gesture;if(!g||g.id!==event.pointerId)return;
 if(g.dragging)suppressUntil=performance.now()+420;
 gesture=null;delete field.dataset.dragging;
 if(cancelled||!moving())velocity=0;
 if(field.hasPointerCapture(event.pointerId))field.releasePointerCapture(event.pointerId);
 requestFrame();
}
field.addEventListener('pointerup',e=>release(e),{passive:true});field.addEventListener('pointercancel',e=>release(e,true),{passive:true});
field.addEventListener('touchmove',e=>{if(e.touches.length===1)touchPoint(e.touches[0].clientX,e.touches[0].clientY);},{passive:true});
field.addEventListener('pointerleave',()=>{pointer.until=0;requestFrame();},{passive:true});
field.addEventListener('keydown',event=>{
 if(!['ArrowLeft','ArrowRight'].includes(event.key)||selected)return;
 event.preventDefault();pan+=(event.key==='ArrowRight'?1:-1)*spacing*.88;velocity=0;paint(performance.now());
 const visible=[...buttons.values()].filter(b=>!b.hidden);visible[Math.floor(visible.length/2)]?.focus({preventScroll:true});requestFrame();
});
root.addEventListener('click',event=>{
 if(selected&&!event.target.closest('.library-reading-body,.library-reading-source,.library-reader button,.library-footer,.library-star-target'))closeReader();
});
closeButton.addEventListener('click',()=>closeReader());
dialog.addEventListener('close',()=>closeReader({focus:false,immediate:true}));
retry.addEventListener('click',load);
document.getElementById('library-to-gallery').addEventListener('click',()=>document.getElementById('cosmos-to-gallery').click());
document.addEventListener('winter:cosmos-stage',event=>{if(event.detail.stage!=='cosmos-blessings')closeReader({focus:false,immediate:true});sync();});
new MutationObserver(sync).observe(dialog,{attributes:true,attributeFilter:['open','data-motion']});
new MutationObserver(sync).observe(document.body,{attributes:true,attributeFilter:['data-our-world-open']});
document.addEventListener('visibilitychange',sync);window.addEventListener('resize',()=>{measure();requestFrame();},{passive:true});reduced.addEventListener('change',sync);
window.addEventListener('pagehide',()=>{active=false;if(raf)cancelAnimationFrame(raf);raf=0;clearTimeout(ambientTimer);ambientTimer=0;});window.addEventListener('pageshow',sync);
window.WINTER_STAR_LIBRARY={diagnostics:()=>({active,render:root.dataset.render,quality,canvasIdle:!raf,state:root.dataset.state,entries:records.length,texts:records.filter(r=>r.body).length,visible:[...buttons].filter(([,b])=>!b.hidden).map(([id])=>id),read:[...read],selected:selected?.id||null,pan,canvas:[canvas.width,canvas.height],dpr,fps,frames:frameCount,paintMs,traceSamples:trace.length,returningDust:particles.length,pointer:trace.length?{x:pointer.x,y:pointer.y}:null,reduced:!moving()}),explore:delta=>{pan+=delta;requestFrame();}};
sync();
// A review link opens this existing Cosmos chapter without changing the birthday unlock state.
const previewStage = new URLSearchParams(location.search).get('preview');
if(previewStage==='starlight'||previewStage==='memories'){
 const enter=()=>{
   // Once the visitor leaves the review, ordinary chapter links must reload normally.
   dialog.addEventListener('close',()=>{
     const url=new URL(location.href);
     if(url.searchParams.get('preview')===previewStage){
       url.searchParams.delete('preview');
       history.replaceState(history.state,'',url);
     }
   },{once:true});
   document.dispatchEvent(new CustomEvent('winter:cosmos-open'));
   document.getElementById(previewStage==='memories'?'cosmos-to-gallery':'cosmos-to-stars').click();
 };
 if(document.readyState==='complete')enter();else document.addEventListener('DOMContentLoaded',enter,{once:true});
}
