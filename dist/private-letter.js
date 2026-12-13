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
let data=null,loading=null,serial=0,active=false,phase='sealed',width=root.clientWidth;
const quiet=()=>reduced.matches||shell.dataset.motion==='off';
function state(value){phase=value;root.dataset.letterState=value;}
function cancelAnimations(){for(const animation of animations)animation.cancel();animations.clear();}
function animate(element,keyframes,duration,options={}){
 const animation=element.animate(keyframes,{duration:quiet()?0:duration,easing:'cubic-bezier(.22,.72,.22,1)',fill:'forwards',...options});
 animations.add(animation);animation.finished.catch(()=>{});
 if(document.hidden||document.body.dataset.ourWorldOpen)animation.pause();
 return animation.finished.catch(()=>{});
}
async function load(){
 if(data)return data;
 if(!loading)loading=fetch('assets/letters/finite-time.json').then(async response=>{
  if(!response.ok)throw Error('Letter HTTP '+response.status);
  const value=await response.json();
  if(value.id!=='loving-the-tangible-you'||!Array.isArray(value.paragraphs)||!value.paragraphs.length||value.paragraphs.some(p=>typeof p!=='string'))throw Error('Invalid letter');
  document.getElementById('private-letter-reading-title').textContent=value.title;
  document.getElementById('private-letter-salutation').textContent=value.salutation;
  document.getElementById('private-letter-signature').textContent=value.signature;
  const fragment=document.createDocumentFragment();
  for(const text of value.paragraphs){const paragraph=document.createElement('p');paragraph.textContent=text;fragment.append(paragraph);}
  body.replaceChildren(fragment);
  data=value;return value;
 }).catch(error=>{loading=null;throw error;});
 return loading;
}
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
   const {createMeadow}=await import('./letter-meadow.js?v=1');
   if(ticket!==serial||!active||reading.hidden)return;
   meadow=createMeadow({root,shell,reading,paragraphs:data.paragraphs,quiet});
  }
  meadow.enter(trigger);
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
 cover.hidden=false;reading.hidden=true;reading.removeAttribute('style');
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
 if(!active||!['sealed','error'].includes(phase))return;
 const ticket=++serial;cancelAnimations();seal.disabled=true;root.setAttribute('aria-busy','true');state('breaking');root.focus({preventScroll:true});
 root.scrollTop=0;status.textContent='让信纸慢慢展开。';
 const alive=()=>active&&ticket===serial;
 try{
  await load();if(!alive())return;
  await animate(seal,[{transform:'translate(-50%,-50%) translateZ(10px)'},{transform:'translate(-50%,-56%) translateZ(28px) rotate(-7deg)',opacity:1,offset:.42},{transform:'translate(-32%,-67%) translateZ(35px) rotate(-13deg)',opacity:0}],650);
  if(!alive())return;state('opening');
  // A triangular flap's reverse is mirrored horizontally, so it occupies the
  // SAME paper silhouette. Explicit face exposure also avoids WebKit's SVG
  // backface/compositing discrepancy during a nested 3D rotation.
  animate(flap.firstElementChild,[{opacity:1},{opacity:1,offset:.25},{opacity:0,offset:.32},{opacity:0}],1250,{easing:'linear'});
  animate(flap.lastElementChild,[{opacity:0},{opacity:0,offset:.25},{opacity:1,offset:.32},{opacity:1}],1250,{easing:'linear'});
  await animate(flap,[{transform:'translateZ(5px) rotateX(0deg)'},{transform:'translateZ(5px) rotateX(-166deg)'}],1250);
  if(!alive())return;state('rising');
  animate(envelope,[{transform:'rotate(-2deg) translateY(0)'},{transform:'rotate(-1deg) translateY(25px)'}],1000);
  await animate(paper,[{translate:'0 0'},{translate:'0 -52%'}],1100);
  if(!alive())return;
  const start=paper.getBoundingClientRect();
  // Measure the real reading slot, then carry this SAME sheet to it. The long
  // body remains hidden until the paper has reached its final width, avoiding
  // reflowing 173 paragraphs on every animation frame.
  reading.hidden=false;Object.assign(reading.style,{position:'absolute',inset:'0',visibility:'hidden',pointerEvents:'none'});
  const destination=paperSlot.getBoundingClientRect();
  const height=Math.min(760,Math.max(330,root.clientHeight-100));
  for(const animation of paper.getAnimations())animation.cancel();
  root.append(paper);
  Object.assign(paper.style,{position:'fixed',left:destination.left+'px',top:destination.top+'px',width:destination.width+'px',height:height+'px',margin:'0',zIndex:'12',transformOrigin:'0 0',perspective:'1400px'});
  state('unfolding');
  const transform=`translate(${start.left-destination.left}px,${start.top-destination.top}px) scale(${start.width/destination.width},${start.height/height})`;
  const moving=animate(paper,[{transform},{transform:'translate(0,0) scale(1,1)'}],1700);
  animate(paper.querySelector('.private-letter-fold--top'),[{transform:'rotateX(-16deg)'},{transform:'rotateX(0deg)'}],1700);
  animate(paper.querySelector('.private-letter-fold--bottom'),[{transform:'rotateX(29deg)'},{transform:'rotateX(0deg)'}],1700);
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
 const next=!root.hidden&&shell.dataset.page==='private-letter';
 if(next!==active){active=next;root.dataset.active=String(active);reset();if(active){width=root.clientWidth;load().catch(()=>{});if(!quiet()){
  animate(cover.querySelector('.private-letter-cover-heading'),[{translate:'0 10px'},{translate:'0 0'}],850,{fill:'none'});
  animate(envelope,[{translate:'0 14px'},{translate:'0 0'}],1000,{fill:'none'});
 }}}
 const paused=document.hidden||Boolean(document.body.dataset.ourWorldOpen);
 for(const animation of animations){if(paused&&animation.playState==='running')animation.pause();else if(!paused&&animation.playState==='paused')animation.play();}
}
seal.addEventListener('click',openLetter);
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
