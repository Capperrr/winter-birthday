// Let the paper, the birthday greeting and the last photograph share one camera.
(()=>{
 const $=s=>document.querySelector(s);
 const shell=$('#main'),about=$('#panel-about'),idea=$('#about-journey-bridge');
 const cosmos=$('#winter-cosmos-dialog'),closing=$('#cosmos-closing');
 const reduced=matchMedia('(prefers-reduced-motion:reduce)'),tall=matchMedia('(orientation:portrait)');
 const stage=document.createElement('div');
 stage.className='wild';stage.setAttribute('aria-hidden','true');
 shell.prepend(stage);
 const still=()=>shell.dataset.motion==='off'||reduced.matches;
 let active=null,summit=null,uncovered=null,scrollFrame=0,progress=-1;
 const idle=()=>document.hidden||document.body.dataset.ourWorldOpen==='true';
 function play(shot,enabled){
   if(!shot)return;
   const video=shot.firstChild;
   if(!enabled||still()){
     video.pause();
     return;
   }
   if(!video.hasAttribute('src'))video.src='wild/'+shot.dataset.reel+'.mp4';
   if(video.paused)video.play().catch(()=>{ /* Keep the sharp still on power-saving devices. */ });
 }
 function retire(shot){
   if(!shot)return;
   const video=shot.firstChild;
   video.pause();shot.classList.remove('is-current');
   setTimeout(()=>{video.removeAttribute('src');video.load();shot.remove()},still()?0:1250);
 }
 function project(parent,last,name){
   if(last?.dataset.reel===name)return last;
   if(!name){retire(last);return null}
   const shot=document.createElement('div'),video=document.createElement('video');
   shot.className='reel';shot.dataset.reel=name;
   video.defaultMuted=video.muted=true;video.loop=true;video.playsInline=true;
   video.setAttribute('muted','');video.setAttribute('playsinline','');
   video.preload='none';video.poster='wild/'+name+'.webp';
   shot.style.backgroundImage='url('+video.poster+')';
   video.setAttribute('aria-hidden','true');
   if(name==='saas-fee')video.id='summit-movie';
   // Fade into the matching first frame before looping. Never reverse a wave.
   video.addEventListener('timeupdate',()=>{
     if(video.duration>1.6)video.classList.toggle('edge',video.duration-video.currentTime<.77);
   });
   video.addEventListener('playing',()=>{video.classList.add('moving')});
   video.addEventListener('error',()=>video.classList.remove('moving'));
   shot.append(video);parent.append(shot);
   void shot.offsetHeight;shot.classList.add('is-current');
   retire(last);
   return shot;
 }
 function restore(){
   if(!uncovered)return;
   const {node,button,items}=uncovered;
   node.removeAttribute('data-landscape');
   items.forEach(el=>el.inert=false);
   button.setAttribute('aria-pressed','false');
   button.lastChild.textContent='看风景';
   uncovered=null;
 }
 function lookout(node,targets){
   const button=document.createElement('button');
   button.type='button';button.className='lookout';button.setAttribute('aria-pressed','false');
   button.innerHTML='<svg aria-hidden="true" width="19" height="16" viewBox="0 0 22 18" fill="none" stroke="currentColor" stroke-linecap="round"><path d="M1 6V1h5m10 0h5v5m0 6v5h-5M6 17H1v-5"/></svg><span>看风景</span>';
   button.addEventListener('click',()=>{
     if(uncovered){restore();return}
     const items=[...node.querySelectorAll(targets)];
     uncovered={node,button,items};items.forEach(el=>el.inert=true);
     button.setAttribute('aria-pressed','true');button.lastChild.textContent='返回';
     node.dataset.landscape='open';
   });
   node.append(button);
 }
 lookout(idea,'.about-idea-copy');
 lookout($('#birthday-dialog'),'.birthday-overline,h2,.wish-sender,.birthday-actions');
 lookout(closing,'.summit-copy');
 document.addEventListener('keydown',e=>{
   if(uncovered&&e.key==='Escape'){e.preventDefault();e.stopImmediatePropagation();restore()}
 },true);
 function light(){
   scrollFrame=0;
   if(shell.dataset.wild!=='dusk')return;
   const frame=about.getBoundingClientRect(),bounds=idea.getBoundingClientRect();
   const n=Math.min(1,Math.max(0,((frame.bottom-bounds.top)/frame.height-.12)/.67));
   if(n===progress)return;
   progress=n;
   stage.style.setProperty('--clear',n.toFixed(3));
   if(n<.2&&uncovered?.node===idea)restore();
 }
 function move(){if(!scrollFrame)scrollFrame=requestAnimationFrame(light)}
 about.addEventListener('scroll',move,{passive:true});
 addEventListener('resize',move,{passive:true});
 function change(){
   const r=shell.dataset.route;
   const name=r==='about'?(about.dataset.aboutMode==='notes'?(tall.matches?'wood-tall':'wood'):'28338'):
     r==='destination'&&shell.dataset.destination==='greeting'?'sundown':
     ['destination','unlock'].includes(r)?'foam':'';
   const mode=name==='28338'?'morning':name.startsWith('wood')?'dusk':name?'coast':'';
   const peak=cosmos.open&&closing.classList.contains('is-active');
   if(uncovered&&(uncovered.node===closing?!peak:cosmos.open||idle()||(uncovered.node===idea?mode!=='dusk':name!=='sundown')))restore();
   shell.dataset.wild=mode;
   active=project(stage,active,name);
   summit=project(closing.querySelector('.summit'),summit,peak?'saas-fee':'');
   play(active,!idle()&&!cosmos.open);
   play(summit,!idle()&&peak);
   move();
 }
 const observe=new MutationObserver(change);
 observe.observe(shell,{attributes:true,attributeFilter:['data-route','data-motion','data-destination']});
 observe.observe(about,{attributes:true,attributeFilter:['data-about-mode']});
 observe.observe(document.body,{attributes:true,attributeFilter:['data-our-world-open']});
 observe.observe(cosmos,{attributes:true,attributeFilter:['open','data-film-scene']});
 observe.observe(closing,{attributes:true,attributeFilter:['class']});
 document.addEventListener('visibilitychange',change);
 for(const q of [reduced,tall])q.addEventListener('change',change);
 change();
 const intro=document.querySelector('.winter-about-stage');
 intro.addEventListener('pointermove',e=>{if(reduced.matches||shell.dataset.motion==='off'||e.pointerType!=='mouse')return;const b=intro.getBoundingClientRect();intro.style.setProperty('--tilt',((e.clientX-b.left)/b.width-.5)*10+'deg')});
 intro.addEventListener('pointerleave',()=>intro.style.setProperty('--tilt','0deg'));
})();
{
 const entry=document.querySelector('.winter-about-entry');
 if(entry)entry.append(...entry.querySelectorAll('.winter-about-stage-status,.winter-about-entry-nav,.winter-about-gesture-hint'));
}
