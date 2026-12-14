/* A local, independently accessible letter. No birthday gate, audio or modal owner. */
const root=document.getElementById('panel-private-letter');
const shell=document.getElementById('main');
const cover=document.getElementById('private-letter-cover');
const envelope=document.getElementById('private-letter-envelope');
const seal=document.getElementById('private-letter-seal');
const flap=document.getElementById('private-letter-flap');
const paper=document.getElementById('private-letter-sheet');
const paperHome=document.getElementById('private-letter-paper-home');
const paperSlot=document.getElementById('private-letter-paper-slot');
const reading=document.getElementById('private-letter-reading');
const copy=document.getElementById('private-letter-sheet-content');
const status=document.getElementById('private-letter-status');
const resume=document.getElementById('private-letter-resume');
const body=document.getElementById('private-letter-body');
const bookmarkKey='winter-finite-time-place-v1';
let place=0, pendingScroll=0, meadow;
const entrances=[...document.querySelectorAll('[data-enter-meadow]')];
try { place=Number(sessionStorage.getItem(bookmarkKey)) || 0; } catch { /* Keep the marker in memory. */ }
const reduced=matchMedia('(prefers-reduced-motion:reduce)');
const animations=new Set();
let data=null,serial=0,active=false,phase='sealed',width=root.clientWidth;
const quiet=()=>reduced.matches||shell.dataset.motion==='off';
function state(value){phase=value;root.dataset.letterState=value;}
function cancelAnimations(){for(const animation of animations)animation.cancel();animations.clear();}
function animate(element,keyframes,duration,options={}){
 const animation=element.animate(keyframes,{duration:quiet()?0:duration,easing:'cubic-bezier(.22,.72,.22,1)',fill:'forwards',...options});
 animations.add(animation);animation.finished.catch(()=>{});
 if(document.hidden||document.body.dataset.ourWorldOpen)animation.pause();
 return animation.finished.catch(()=>{});
}
const gate=document.getElementById('letter-lock');
const password=document.getElementById('letter-key');
const submit=gate.querySelector('button');
const message=document.getElementById('letter-error');
const bytes=encoded=>Uint8Array.from(atob(encoded),c=>c.charCodeAt(0));
function lockLetter(){
 root.dataset.locked='true';
 meadow?.clear();
 data=null;body.replaceChildren();
 for(const id of ['private-letter-salutation','private-letter-signature','meadow-line']){
  document.getElementById(id)?.replaceChildren();
 }
 password.value='';submit.disabled=false;message.textContent='';
}
async function decryptLetter(secret){
 const response=await fetch('assets/letters/finite-time.json?v=seal3',{cache:'no-store'});
 if(!response.ok)throw Error('Letter unavailable');
 const box=await response.json();
 const material=await crypto.subtle.importKey('raw',new TextEncoder().encode(secret),'PBKDF2',false,['deriveKey']);
 const key=await crypto.subtle.deriveKey({name:'PBKDF2',hash:'SHA-256',salt:bytes(box.salt),iterations:box.iterations},material,{name:'AES-GCM',length:256},false,['decrypt']);
 const plain=await crypto.subtle.decrypt({name:'AES-GCM',iv:bytes(box.iv)},key,bytes(box.ciphertext));
 return JSON.parse(new TextDecoder().decode(plain));
}
gate.addEventListener('submit',async event=>{
 event.preventDefault();
 if(!active||data||submit.disabled)return;
 const ticket=serial;
 submit.disabled=true;message.textContent='';
 try{
  const result=decryptLetter(password.value);
  password.value='';
  const value=await result;
  if(!active||ticket!==serial)return;
  if(value.id!=='loving-the-tangible-you'||!Array.isArray(value.paragraphs)||!value.paragraphs.length||value.paragraphs.some(p=>typeof p!=='string'))throw Error('Invalid letter');
  const heading=document.getElementById('private-letter-reading-title');
  const italic=document.createElement('em');
  const split=value.title.lastIndexOf(' in ');
  italic.textContent=value.title.slice(split+1);
  heading.replaceChildren(value.title.slice(0,split+1),italic);
  document.getElementById('private-letter-salutation').textContent=value.salutation;
  document.getElementById('private-letter-signature').textContent=value.signature;
  const fragment=document.createDocumentFragment();
  for(const text of value.paragraphs){const paragraph=document.createElement('p');paragraph.textContent=text;fragment.append(paragraph);}
  body.replaceChildren(fragment);
  data=value;root.dataset.locked='false';root.scrollTop=0;
  seal.focus({preventScroll:true});
  if(!quiet()){
   animate(status,[{opacity:0,translate:'0 6px'},{opacity:1,translate:'0 0'}],600,{fill:'none'});
   animate(seal,[{boxShadow:'0 0 0 0 #ffe3ac00'},{boxShadow:'0 0 32px 7px #ffe3ac7d'},{boxShadow:'0 0 0 0 #ffe3ac00'}],1300,{fill:'none'});
  }
 }catch(error){
  if(!active||ticket!==serial)return;
  message.textContent=error.name==='OperationError'?'密码不正确':'暂时无法打开，请重试';
  password.focus({preventScroll:true});
 }finally{if(ticket===serial)submit.disabled=false;}
});
window.addEventListener('pagehide',()=>{reset();lockLetter();});
// The paragraph survives changes in line wrapping and rotation. No letter
// content or personal text is copied into storage.
function bookmark(){
 pendingScroll=0;
 if(!active||phase!=='reading'||root.scrollTop<450||root.hidden||reading.hidden)return;
 const paragraphs=body.children;
 const line=root.getBoundingClientRect().top+65;
 let lo=0,hi=paragraphs.length;
 while(lo<hi){
  const mid=(lo+hi)>>>1;
  if(paragraphs[mid].getBoundingClientRect().bottom<line)lo=mid+1;
  else hi=mid;
 }
 if(!lo||lo===place||lo===paragraphs.length)return;
 place=lo;
 try {sessionStorage.setItem(bookmarkKey,String(lo));} catch { /* Storage may be disabled. */ }
}
root.addEventListener('scroll',()=>{
 if(!pendingScroll&&phase==='reading')pendingScroll=requestAnimationFrame(bookmark);
},{passive:true});
resume.addEventListener('click',()=>{
 const paragraph=body.children[place];
 if(phase!=='reading'||!paragraph)return;
 paragraph.scrollIntoView({block:'start',behavior:quiet()?'instant':'smooth'});
 paragraph.tabIndex=-1;
 paragraph.focus({preventScroll:true});
 if(!quiet())paragraph.animate([{color:'#97512f'},{color:'#443e35'}],{duration:1750,easing:'ease-in'});
});
// Keep the garden optional and completely out of the initial reading path.
async function visitMeadow(event) {
 const trigger=event.currentTarget, ticket=serial;
 if(!active||phase!=='reading'||reading.hidden||!data)return;
 for(const button of entrances)button.setAttribute('aria-busy','true');
 try{
  if(!meadow){
   const {createMeadow}=await import('./letter-meadow.js?v=dusk15');
   if(ticket!==serial||!active||reading.hidden)return;
   meadow=createMeadow({root,shell,reading,paragraphs:data.paragraphs,quiet});
  }
  await meadow.enter(trigger,data.paragraphs);
 }catch(error){
  console.warn('Letter garden unavailable',error);
  const label=trigger.lastChild;
  const original=label.textContent;
  label.textContent='花园未能打开，轻点重试';
  setTimeout(()=>{label.textContent=original;},3500);
 }finally{for(const button of entrances)button.removeAttribute('aria-busy');}
}
for(const button of entrances)button.addEventListener('click',visitMeadow);
function reset({focus=false}={}){
 meadow?.leave(false);
 cancelAnimationFrame(pendingScroll);pendingScroll=0;
 ++serial;cancelAnimations();state('sealed');root.removeAttribute('aria-busy');
 envelope.insertBefore(flap,seal);flap.removeAttribute('style');cover.hidden=false;reading.hidden=true;reading.removeAttribute('style');
 copy.hidden=true;paper.inert=true;paper.setAttribute('aria-hidden','true');
 paper.removeAttribute('style');paperHome.append(paper);seal.disabled=false;
 root.scrollTop=0;status.textContent='轻点火漆，拆开这封信。';
 if(focus)seal.focus({preventScroll:true});
}
function revealDocument(){
 resume.hidden=!(place>0&&body.children[place]);
 cover.hidden=true;reading.removeAttribute('style');reading.hidden=false;paperSlot.append(paper);
 paper.removeAttribute('style');cancelAnimations();
 copy.hidden=false;paper.inert=false;paper.removeAttribute('aria-hidden');
 state('reading');root.removeAttribute('aria-busy');root.scrollTop=0;
 document.getElementById('private-letter-reading-title').focus({preventScroll:true});
}
async function openLetter(){
 if(!active||!data||!['sealed','error'].includes(phase))return;
 const ticket=++serial;cancelAnimations();seal.disabled=true;root.setAttribute('aria-busy','true');state('breaking');root.focus({preventScroll:true});
 root.scrollTop=0;status.textContent='';
 const alive=()=>active&&ticket===serial;
 try{
  await animate(envelope,[{rotate:'0deg'},{rotate:'1.8deg',scale:'.983'}],215);
  if(!alive())return;
  state('opening');
  const flip={easing:'cubic-bezier(.42,.03,.32,1)'};
  animate(flap.firstElementChild,[{opacity:1},{opacity:1,offset:.52},{opacity:0,offset:.56},{opacity:0}],825,flip);
  animate(flap.lastElementChild,[{opacity:0},{opacity:0,offset:.52},{opacity:1,offset:.56},{opacity:1}],825,flip);
  animate(envelope,[{translate:'0 0'},{translate:'0 19%'}],925);
  await animate(flap,[{transform:'translateZ(5px) rotateX(0deg)'},{transform:'translateZ(-3px) rotateX(184deg)'}],825,flip);
  if(!alive())return;state('rising');
  flap.style.transformStyle='flat';
  flap.style.zIndex='0';envelope.insertBefore(flap,paperHome);
  animate(envelope,[{translate:'0 19%'},{translate:'0 44%'}],670);
  await animate(paper,[{translate:'0 0'},{translate:'0 -82%'}],620);
  if(!alive())return;
  const start=paper.getBoundingClientRect();
  // Measure the real reading slot, then carry this SAME sheet to it. The long
  // body remains hidden until the paper has reached its final width, avoiding
  // reflowing 173 paragraphs on every animation frame.
  reading.hidden=false;Object.assign(reading.style,{position:'absolute',inset:'0',visibility:'hidden',pointerEvents:'none'});
  const destination=paperSlot.getBoundingClientRect();
  const height=Math.min(760,Math.max(330,root.clientHeight-100));
  for(const animation of paper.getAnimations())animation.cancel();
  animate(envelope,[{opacity:1},{opacity:0,translate:'0 72%'}],530);
  root.append(paper);
  Object.assign(paper.style,{position:'fixed',left:destination.left+'px',top:destination.top+'px',width:destination.width+'px',height:height+'px',margin:'0',zIndex:'12',transformOrigin:'0 0',perspective:'1400px'});
  state('unfolding');
  const transform=`translate(${start.left-destination.left}px,${start.top-destination.top}px) scale(${start.width/destination.width},${start.height/height})`;
  const moving=animate(paper,[{transform},{transform:'translate(0,0) scale(1,1)'}],900);
  animate(paper.querySelector('.private-letter-fold--top'),[{transform:'rotateX(-16deg)'},{transform:'rotateX(0deg)'}],900);
  animate(paper.querySelector('.private-letter-fold--bottom'),[{transform:'rotateX(29deg)'},{transform:'rotateX(0deg)'}],900);
  await moving;if(!alive())return;
  revealDocument();
  animate(copy,[{opacity:0,translate:'0 7px'},{opacity:1,translate:'0 0'}],650,{fill:'none'});
 }catch(error){
  if(!alive())return;
  reset();state('error');status.textContent='信纸暂时没能展开，请再轻点火漆。';seal.focus({preventScroll:true});
  console.error('Private letter could not open',error);
 }
}
function sync(){
 const next=!root.hidden&&shell.dataset.page==='private-letter'&&!document.body.dataset.ourWorldOpen;
 if(next!==active){
  active=next;root.dataset.active=String(active);reset();lockLetter();
  if(active)width=root.clientWidth;
 }
 const paused=document.hidden||Boolean(document.body.dataset.ourWorldOpen);
 for(const animation of animations){if(paused&&animation.playState==='running')animation.pause();else if(!paused&&animation.playState==='paused')animation.play();}
}
envelope.addEventListener('click',()=>{
 if(!active||phase!=='sealed'&&phase!=='error')return;
 if(data)openLetter();else password.focus();
});
document.querySelectorAll('[data-fold-private-letter]').forEach(button=>button.addEventListener('click',()=>reset({focus:true})));
document.getElementById('private-letter-top').addEventListener('click',()=>{root.scrollTo({top:0,behavior:quiet()?'instant':'smooth'});});
root.addEventListener('keydown',event=>{if(event.key==='Escape'&&!['sealed','error','reading'].includes(phase)){event.preventDefault();reset({focus:true});}});
new MutationObserver(sync).observe(root,{attributes:true,attributeFilter:['hidden']});
new MutationObserver(sync).observe(document.body,{attributes:true,attributeFilter:['data-our-world-open']});
document.addEventListener('visibilitychange',sync);
window.addEventListener('resize',()=>{
 const next=root.clientWidth;
 if(active&&Math.abs(next-width)>20&&!['sealed','error','reading'].includes(phase)&&data){++serial;revealDocument();}
 width=next;
},{passive:true});
reduced.addEventListener('change',()=>{if(reduced.matches&&active&&data&&!['sealed','error','reading'].includes(phase)){++serial;revealDocument();}});
window.WINTER_PRIVATE_LETTER={diagnostics:()=>({active,phase,paragraphs:data?.paragraphs.length||0,loaded:Boolean(data),reduced:quiet(),sheet:paper.parentElement.id,animating:[...animations].filter(a=>a.playState==='running').length})};
sync();
