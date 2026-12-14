'use strict';
const $=id=>document.getElementById(id);
const scene=$('scene'),forest=$('forest'),movie=forest.querySelector('video'),deck=$('deck'),intro=$('intro'),mist=$('mist'),flare=$('flare'),preface=$('preface'),letter=$('letter'),info=$('info');
const reduce=matchMedia('(prefers-reduced-motion: reduce)').matches||new URLSearchParams(location.search).has('still');
const wood='../wild/wood'+(matchMedia('(orientation:portrait)').matches?'-tall':'');
const mark=Math.max(0,Math.min(8.15,Number(new URLSearchParams(location.search).get('at'))||0));
movie.poster=wood+'.webp';
movie.muted=true;
movie.src=wood+'.mp4'+(mark?'#t='+mark:'');
if(mark)movie.addEventListener('loadedmetadata',()=>{if(movie.currentTime<.1)movie.currentTime=mark},{once:true});
const clamp=(v,min=0,max=1)=>Math.max(min,Math.min(max,v)),ease=(a,b,t)=>{const v=clamp((t-a)/(b-a));return v*v*(3-2*v)};
const mod=n=>(n%5+5)%5,pi=Math.PI;
const names=['DAZHOU','SCHOOL\nDAYS','NAN’AN','SOUTHAMPTON','SHENZHEN'],places=['四川达州','达州一中','重庆南岸','南安普顿','深圳相遇'];
const data=stops.map(s=>({...s,source:credits.find(c=>c.id===s.key)}));
const path=i=>'../assets/'+data[i].source.file;
const nav=[],cards=[];
let tour=!reduce,nextAt=10.6;
let now=0,age=reduce?8:0,clock=0,pos=0,goal=0,idx=-1,paused=reduce,drag=null,blockTap=0,wheelTime=0,anim=0,dirty=true,u=0,v=0,px=0,py=0,draw=null,ambient=null;
const mobile=()=>innerWidth<=innerHeight;
data.forEach((s,i)=>{
  const photo=document.createElement('button'),button=document.createElement('button');
  photo.className='photo';photo.dataset.i=i;photo.setAttribute('aria-label',places[i]+'，查看照片和信');
  photo.innerHTML='<img draggable="false" src="'+path(i)+'" alt=""><strong>'+names[i]+'</strong><small>'+places[i]+'</small><span class="glaze"></span>';
  photo.onclick=()=>{if(performance.now()<blockTap||age<7)return;if(i===idx&&Math.abs(goal-pos)<.32)openLetter();else choose(i)};
  deck.append(photo);cards.push(photo);
  button.textContent=places[i];button.onclick=()=>choose(i);$('places').append(button);nav.push(button);
  if(s.source.source_url){
    const p=document.createElement('p');
    const link=(url,title)=>{const a=document.createElement('a');a.target='_blank';a.rel='noopener';a.href=url;a.textContent=title;p.append(a)};
    link(s.source.source_url,places[i]);p.append(' · '+s.source.author+' · ');link(s.source.license_url,s.source.license);$('sources').append(p);
  }
});
function select(){
  idx=mod(Math.round(goal));
  for(let i=0;i<5;i++){
    nav[i].setAttribute('aria-current',i===idx);cards[i].setAttribute('aria-current',i===idx);
    cards[i].tabIndex=i===idx&&age>=7?0:-1;
  }
  $('position').textContent='0'+(idx+1)+'  /  05';
  dirty=true; wake();
}
function move(n){tour=false;if(age<7){skip();return} goal=Math.round(goal)+n;select()}
function choose(i){move(mod(i-idx+2)-2)}
function depart(to){
  if(parent!==window)parent.postMessage('passage:'+to,location.origin);
  else location.href='../#'+to;
}
$('back').onclick=$('exit').onclick=()=>depart('about');
$('prev').onclick=()=>move(-1);$('next').onclick=()=>move(1);$('read').onclick=()=>openLetter();
$('credit').onclick=()=>{tour=false;info.showModal();wake()};$('hideInfo').onclick=()=>info.close();
info.addEventListener('click',e=>{if(e.target===info&&e.clientY<info.getBoundingClientRect().top)info.close()});
for(const d of [letter,info])d.addEventListener('close',()=>{now=0;wake()});
const key='winter-journey-notes-v1';
let memory={};
function load(){
  try{const m=JSON.parse(localStorage.getItem(key)||'{}');if(typeof m==='object'&&m&&!Array.isArray(m))memory=m}catch{}
  if(!memory.dazhou)memory.dazhou=memory['dazhou-tianfu']||memory['dazhou-luofu']||'';
}
function edit(mode){
  $('page').hidden=mode;$('form').hidden=!mode;
  if(mode){$('note').value=memory[data[idx].key]||'';$('note').focus();$('notice').textContent=''}
  else $('write').textContent=memory[data[idx].key]?'看看我的回答':'写下我的回答';
}
function openLetter(){tour=false;
  if(age<7)return;
  load();
  const s=data[idx];
  for(const [id,text] of Object.entries({period:s.period,where:names[idx].replace('\n',' '),heading:s.title,fact:s.fact,prose:s.prose,question:s.question,prompt:s.question,english:s.english,source:s.caption,notice:''}))$(id).textContent=text;
  $('large').src=path(idx);$('large').alt=s.caption;
  $('fact').hidden=!s.fact;$('forward').textContent=idx===4?'去过生日':'下一站';
  edit(false);letter.showModal();letter.scrollTop=0;
  $('dismiss').focus({preventScroll:true});wake();
}
$('write').onclick=()=>edit(true);$('cancel').onclick=()=>edit(false);
$('dismiss').onclick=()=>letter.close();$('forward').onclick=()=>{letter.close();if(idx<4)move(1);else depart('destination')};
$('form').onsubmit=e=>{
  e.preventDefault();load();
  const answer=$('note').value.trim(),name=data[idx].key;
  if(answer)memory[name]=answer;else{delete memory[name];if(!idx){delete memory['dazhou-tianfu'];delete memory['dazhou-luofu']}}
  try{localStorage.setItem(key,JSON.stringify(memory));edit(false);$('notice').textContent=answer?'已保存在这台设备上。':'已清空这一站的回答。'}
  catch{$('notice').textContent='浏览器无法保存，请先复制这段话。'}
};
function playVideo(){
  if(!paused&&!document.hidden&&age<4.55)movie.play().catch(()=>{});
  else movie.pause();
}
function setPaused(state){
  paused=state;const label=paused?'继续动画':'暂停动画';
  $('toggle').setAttribute('aria-label',label);$('toggle').title=label;
  $('toggle').querySelector('path').setAttribute('d',paused?'M7 5v14l11-7Z':'M9 5v14M15 5v14');
  now=0;playVideo();wake();
}
function skip(){tour=false;age=8;movie.pause();select();wake()}
$('skip').onclick=skip;$('toggle').onclick=()=>setPaused(!paused);
$('again').onclick=()=>{age=0;tour=true;nextAt=10.6;pos=goal=0;clock=0;movie.currentTime=0;select();setPaused(false)};
function check(){return !letter.open&&!info.open}
document.addEventListener('keydown',e=>{
  if(!check())return;
  if(e.key==='Escape'){e.preventDefault();if(age<7)skip();else depart('about');return}
  if(e.key==='ArrowRight'||e.key==='ArrowDown'){e.preventDefault();move(1)}
  if(e.key==='ArrowLeft'||e.key==='ArrowUp'){e.preventDefault();move(-1)}
  if(e.target.tagName!=='BUTTON'&&(e.key===' '||e.key==='Enter')){e.preventDefault();if(age<7)skip();else openLetter()}
});
scene.addEventListener('pointerdown',e=>{
  if(!e.isPrimary||e.button!==0||age<7||e.target.closest('header,#places,.foot'))return;
  tour=false;drag={id:e.pointerId,x:e.clientX,y:e.clientY,initial:pos,at:performance.now(),last:0,moved:false};
});
scene.addEventListener('pointermove',e=>{
  if(!e.isPrimary)return;
  if(e.pointerType==='mouse'){u=e.clientX/innerWidth*2-1;v=e.clientY/innerHeight*2-1}
  if(!drag||drag.id!==e.pointerId)return;
  const dx=e.clientX-drag.x,dy=e.clientY-drag.y,d=Math.abs(dx)>=Math.abs(dy)?dx:dy;
  if(!drag.moved&&Math.abs(d)<7)return;
  if(!drag.moved){scene.setPointerCapture(e.pointerId);drag.moved=true}
  drag.last=d;pos=drag.initial-d/Math.min(innerWidth*.51,560);dirty=true;wake();
});
function up(e){
  if(!drag||drag.id!==e.pointerId)return;
  if(drag.moved){
    blockTap=performance.now()+330;
    const flick=Math.abs(drag.last)>22&&performance.now()-drag.at<415;
    goal=Math.round(pos);
    if(flick&&goal===Math.round(drag.initial))goal-=Math.sign(drag.last);
    select();
  }
  drag=null;wake();
}
scene.addEventListener('pointerup',up);scene.addEventListener('pointercancel',up);
scene.addEventListener('pointerleave',()=>{u=v=0});
scene.addEventListener('wheel',e=>{
  if(e.ctrlKey)return;
  const d=Math.abs(e.deltaX)>Math.abs(e.deltaY)?e.deltaX:e.deltaY;
  const time=performance.now();
  if(Math.abs(d)<9||time-wheelTime<620)return;
  wheelTime=time;move(Math.sign(d));
},{passive:true});
function render(){
  const t=age,fade=ease(1.86,3.35,t),album=ease(5.06,6.96,t),entry=ease(5.35,7.0,t);
  const mode=t<2.7?'forest':t<7?'title':'album';
  if(scene.dataset.mode!==mode){scene.dataset.mode=mode;intro.setAttribute('aria-hidden',mode!=='title');select()}
  const wide=innerWidth,high=innerHeight;
  const beam=ease(1.22,2.18,t)*(1-ease(2.18,2.95,t));
  if(t<7.4||dirty){
    forest.style.transform='scale('+(1+.048*ease(.1,2.52,t))+')';
    forest.style.opacity=1-ease(1.95,3.25,t)*.88;
    forest.style.clipPath='inset(0 0 '+(ease(2.03,3.38,t)*100)+'% 0)';
    mist.style.opacity=ease(1.95,3.25,t);
    preface.style.opacity=ease(.16,.74,t)*(1-ease(1.48,2,t));
    flare.style.opacity=beam*.52;flare.style.transform='scale('+(beam*1.5+.22)+')';
    intro.style.transform='translateY('+((1-fade)*57-68*album)+'vh)';
    intro.style.opacity=fade*(1-ease(5.17,6.23,t));
  }
  const turn=pos-(1-entry)*1.1;
  if(entry<=0){deck.style.visibility='hidden'}
  else{
    deck.style.visibility='visible';
    const radius=mobile()?.676:.535;
    for(let i=0;i<5;i++){
      let a=(i-turn)*2*pi/5,s=Math.sin(a),c=Math.cos(a);
      let z=(1-c)*-.32*wide,scale=(1500-z)/1500;
      const depth=ease(-.75,.96,c),b=1-depth,centre=depth**8;
      let left=wide*radius*s*scale,top=(1-entry)*high*.72+Math.sin(clock*.59+i)*3.8+high*.058*b+Math.cos(a)*py*4;
      let tilt=mobile()?43:48;
      let rY=-s*tilt+px*3.8*centre;
      const card=cards[i];
      card.style.opacity=entry*ease(-.39,.79,c);
      card.style.transform='translate3d('+left+'px,'+top+'px,'+z+'px) rotateY('+rY+'deg) rotateX('+(-py*3.3*centre+3*b)+'deg) rotateZ('+s*2.7+'deg) scale('+(1-.18*b)*scale+')';
      card.style.setProperty('--rim',(42+px*40-55*s)+'%');
      card.style.pointerEvents=(c>-.28&&mode==='album')?'auto':'none';
      card.style.filter='brightness('+(1-.35*b)+') saturate('+(1-.15*b)+')';
    }
  }
  if(draw)draw({clock,t,fade,album,x:px,y:py,turn});
  dirty=false;
}
function tick(ms){
  anim=0;if(document.hidden||!check())return;
  if(!dirty&&!drag&&now&&ms-now<26&&age>=7&&Math.abs(goal-pos)<.001){wake();return}
  const dt=now?Math.min(.4,(ms-now)/1000):0;now=ms;
  if(!paused){age+=dt;clock+=dt}
  if(tour&&age>=nextAt&&!paused&&!drag){
    goal++;nextAt+=3.9;if(goal>=4)tour=false;select();
  }
  if(age>4.6&&!movie.paused)movie.pause();
  const f=1-Math.exp(-dt*6);
  px+=((paused?0:u)-px)*f;py+=((paused?0:v)-py)*f;
  if(!drag){pos=reduce||Math.abs(goal-pos)<.00065?goal:pos+(goal-pos)*(1-Math.exp(-dt*6.85))}
  render();
  if(!paused||pos!==goal&&!drag)wake();
}
function wake(){if(!anim)anim=requestAnimationFrame(tick)}
addEventListener('resize',()=>{dirty=true;wake()});document.addEventListener('visibilitychange',()=>{now=0;playVideo();wake()});
addEventListener('pageshow',()=>{now=0;wake()});
function fallback(){
  if(ambient)return;
  const c=ambient=document.createElement('canvas'),ctx=c.getContext('2d',{alpha:true});
  const stack=document.createElement('video');
  stack.loop=stack.playsInline=stack.muted=true;
  stack.poster='column.webp';stack.src='column.mp4';
  stack.setAttribute('playsinline','');stack.setAttribute('muted','');
  stack.style.cssText='position:absolute;inset:0;margin:auto;height:102%;width:auto;max-width:98%;mix-blend-mode:screen;object-fit:fill;opacity:0';
  $('optics').replaceChildren(c,stack);
  const sheets=[];
  const sheetAt=j=>{if(!sheets[j]){const img=sheets[j]=new Image();img.src='quartz'+j+'.webp';img.onload=wake}return sheets[j]};
  const prime=()=>{if(!sheets[0])for(const i of [3,0,1,2,4,5,6,7])sheetAt(i)};
  if(!reduce)prime();
  let state=71220;
  const r=()=>((state=Math.imul(state,1664525)+1013904223>>>0)/4294967296);
  const flecks=Array.from({length:4100},(_,i)=>[r(),r(),r(),r(),r(),i%5]);
  const colors=['#f3ccb0','#da7cab','#9389f1','#72b6ed','#9de5d5'];
  let spinning=false;
  function spin(){
    const play=age>5&&!paused&&!document.hidden&&check();
    if(spinning===play)return;
    spinning=play;
    if(play)stack.play().catch(()=>{});else stack.pause();
  }
  for(const el of [letter,info])new MutationObserver(spin).observe(el,{attributes:true,attributeFilter:['open']});
  document.addEventListener('visibilitychange',spin);
  draw=({clock,t,fade,album,x,y,turn})=>{
    const w=innerWidth,h=innerHeight,res=Math.min(devicePixelRatio||1,1.65,Math.sqrt(1600000/(w*h))),size=Math.min(w,h);
    if(c.width!==Math.round(w*res)||c.height!==Math.round(h*res)){c.width=Math.round(w*res);c.height=Math.round(h*res)}
    ctx.setTransform(res,0,0,res,0,0);ctx.clearRect(0,0,w,h);
    ctx.save();ctx.translate(w/2,h*.5);
    const cy=clock*.105+turn*.56;
    for(let i=0;i<(album>.002?flecks.length:660);i++){
      const [a,b,s,e,l,k]=flecks[i];let X,Y,R;
      if(i<660){
        X=(a-.5)*w+Math.cos(cy+l*25)*22+x*12;
        Y=(b-.5)*h+Math.sin(cy*1.45+e*36)*30;R=s*s*1.85+.32;
        ctx.fillStyle=k===2?'#d9edfe':'#f6d289';ctx.globalAlpha=(.22+.42*e)*(.68+.32*Math.sin(clock*1.4+25*a));
      }else{
        const theta=cy+(b-.5)*12.3+k*1.256,osc=.065+.092*Math.cos(b*21+k*1.6+cy),dist=(.26+osc+(a-.5)*s*.31);
        X=(Math.sin(theta)*dist+(l-.5)*.07)*size+x*15;
        Y=(b-.5)*h+Math.sin(e*6.28)*12;R=e*1.8+.4;
        ctx.fillStyle=colors[k];
        ctx.globalAlpha=album*(.09+.55*e)*(.75+.25*Math.sin(theta+l*9.8));
      }
      ctx.fillRect(X,Y,R,R)
    }
    ctx.restore();
    if(album<1&&fade>0){
      prime();
      const n=clamp(Math.round((t-2)*20),0,88);
      let tile=sheetAt(Math.floor(n/12)),sub=n%12;
      if(!tile.naturalWidth){tile=sheetAt(3);sub=2}
      if(tile.naturalWidth){
        const D=h*(mobile()?.88*Math.min(1,w/h/.92):Math.min(1.12,w/h*.68))*(1-.72*album)*(.16+.84*fade)/1.825;
        ctx.save();ctx.translate(w*(.5+(mobile()?.069:.04)*(1-album))+x*7,h*(mobile()?.532:.49)+Math.sin(clock*1.35)*7);
        ctx.globalAlpha=1-ease(.6,1,album);ctx.rotate(x*.027-y*.045);
        ctx.drawImage(tile,sub%4*560,Math.floor(sub/4)*560,560,560,-D/2,-D/2,D,D);ctx.restore();
      }
    }
    stack.style.opacity=album*.87;
    stack.style.transform='translateX('+x*9+'px) scale('+(.3+.72*album)+') rotate('+Math.sin(turn*1.3+clock*.5)*7+'deg)';
    spin();
  };wake()
}
$('optics').addEventListener('fallback',fallback);
const probe=document.createElement('canvas');
const gl=probe.getContext('webgl2',{alpha:true,antialias:true,powerPreference:'low-power'});
if(gl)import('./glass.js').then(m=>{draw=m.optics($('optics'),gl);dirty=true;wake()}).catch(fallback);
else fallback();
select();setPaused(reduce);render();
