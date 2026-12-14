(()=>{
 const shell=document.querySelector('#main'),about=document.querySelector('#panel-about');
 const reduced=matchMedia('(prefers-reduced-motion:reduce)');
 const stage=document.createElement('div');
 stage.className='wild';stage.setAttribute('aria-hidden','true');
 stage.innerHTML='<video muted playsinline loop preload="none"></video><div class="air"></div>';
 shell.prepend(stage);
 const movie=stage.firstChild;
 movie.muted=true;
 let current='';
 function change(){
   const r=shell.dataset.route;
   const key=r==='about'?'28338':['destination','unlock'].includes(r)?'44496':'';
   const mode=key==='28338'?(about.dataset.aboutMode==='notes'?'dusk':'morning'):key?'coast':'';
   shell.dataset.wild=mode;
   if(key!==current){
    current=key;movie.pause();
    if(key){
      stage.style.backgroundImage='url(wild/'+key+'.webp)';
      movie.poster='wild/'+key+'.webp';movie.src='wild/'+key+'.mp4';movie.load();
    }
   }
   const quiet=shell.dataset.motion==='off'||reduced.matches||document.hidden||!current||document.body.dataset.ourWorldOpen==='true'||document.querySelector('#winter-cosmos-dialog').open;
   if(quiet)movie.pause();else movie.play().catch(()=>{});
 }
 const observe=new MutationObserver(change);
 observe.observe(shell,{attributes:true,attributeFilter:['data-route','data-motion']});
 observe.observe(about,{attributes:true,attributeFilter:['data-about-mode']});
 observe.observe(document.body,{attributes:true,attributeFilter:['data-our-world-open']});
 observe.observe(document.querySelector('#winter-cosmos-dialog'),{attributes:true,attributeFilter:['open']});
 document.addEventListener('visibilitychange',change);reduced.addEventListener('change',change);change();
 const intro=document.querySelector('.winter-about-stage');
 intro.addEventListener('pointermove',e=>{if(reduced.matches||shell.dataset.motion==='off'||e.pointerType!=='mouse')return;const b=intro.getBoundingClientRect();intro.style.setProperty('--tilt',((e.clientX-b.left)/b.width-.5)*10+'deg')});
 intro.addEventListener('pointerleave',()=>intro.style.setProperty('--tilt','0deg'));
})();
