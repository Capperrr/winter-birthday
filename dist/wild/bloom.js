// Draw from the original botanical atlas even when a 3-D context cannot be created.
window.paintWinterField=function(canvas,atlas,options) {
 const {go,ui,loader,voiceNotice,setVoicePlaying}=options;
 const g=canvas.getContext('2d',{alpha:false}),reduce=matchMedia('(prefers-reduced-motion:reduce)').matches;
 let glowing=false,blend=0,w=1,h=1,last=0,frame=0,active=true,travel=0,boost=0,clock=0,seed=1215;
 const rand=()=>((seed=(Math.imul(1664525,seed)+1013904223)>>>0)/4294967296);
 const dots=[],lights=[],path=[],glows=[];
 for(let i=0;i<3600;i++){
   const leaf=i%3!==1,side=rand()>.5?1:-1;
   dots.push([rand(),side*(.07+rand()*.76),rand()*6.283,.55+rand()*.85,(leaf?32:0)+Math.floor(rand()*32),leaf,rand()])
 }
 for(let i=0;i<140;i++)glows.push([rand(),rand(),rand()*6,rand()]);
 function resize(){w=innerWidth;h=innerHeight;const pr=Math.min(devicePixelRatio,1.5,1700/Math.max(w,h));canvas.width=w*pr;canvas.height=h*pr;g.setTransform(pr,0,0,pr,0,0);if(active)paint(0)}
 function glow(x,y,r,rgb,a){const grad=g.createRadialGradient(x,y,.01,x,y,r);grad.addColorStop(0,'rgba('+rgb+','+a+')');grad.addColorStop(.32,'rgba('+rgb+','+(a*.42)+')');grad.addColorStop(1,'rgba('+rgb+',0)');g.fillStyle=grad;g.fillRect(x-r,y-r,2*r,2*r)}
 function paint(dt){
   clock+=dt;blend=reduce?Number(glowing):blend+(Number(glowing)-blend)*(1-Math.exp(-dt*3.9));travel+=dt*((reduce?0:.019)+boost);boost*=Math.exp(-dt*2.25);
   g.globalAlpha=1;g.fillStyle='#04070b';g.fillRect(0,0,w,h);glow(w*.48,h*.32,h*.68,'50,63,82',.49);
   const size=Math.max(680,Math.min(w,h*1.6)),horizon=h*.275;
   const lane=z=>.5+.111*Math.sin(z*8+travel*1.8-.56)*z;
   const rows=[];
   for(const b of dots){
     const z=(b[0]+travel)%1,z2=z*z;
     let X=w*(lane(z)+b[1]*(.55+z*.78)),Y=horizon+h*(.91*z2-.25*Math.pow(Math.abs(b[1]),1.4)+.042*Math.sin(13*b[1]+travel*2));
     const r=size*(.007+.077*z2)*b[3]*(b[5]?1.19:.7);
     if(X< -r||X>w+r||Y< -r||Y>h+r)continue;
     let a=0;
     for(const pt of lights){const f=Math.hypot(pt.x-X,pt.y-Y)/(size*.16);if(f<1){a+=pt.strength*(1-f);X+=(X-pt.x)*a*.34;Y+=(Y-pt.y)*a*.3}}
     rows.push([Y,X+r*.09*Math.sin(clock*.73+b[2]),r,b[4],Math.min(1,(b[5]?.27:.52)*(.24+z*.74+b[6]*.56)*Math.min(1,z*6)+a*1.4)])
   }
   rows.sort((a,b)=>a[0]-b[0]);
   for(const [Y,X,r,t,opacity] of rows){g.globalAlpha=opacity*(1-blend*.96);g.drawImage(atlas,t%8*256,Math.floor(t/8)*256,256,256,X-r/2,Y-r/2,r,r)}
   g.globalAlpha=1;
   if(blend>.005){
    g.globalCompositeOperation='lighter';
    for(let j=0;j<rows.length;j+=3){
     const [Y,X,r,t,o]=rows[j];
     const f=blend*(Y-h*.4)*.4;
     const xx=X+Math.sin(j+clock*.61)*f*.38,yy=Y-f+Math.cos(j+clock*.37)*blend*18;
     const k=(.68+.3*Math.sin(clock*.87+j))*o*blend;
     if(j%9===0)glow(xx,yy,Math.min(26,r*.42),'243,179,109',k*.65);
     g.fillStyle='rgba(255,215,156,'+k+')';g.beginPath();g.arc(xx,yy,Math.max(.7,r*.034),0,6.284);g.fill()
    }
    g.globalCompositeOperation='source-over'
   }
   for(const [x,y,s,a] of glows){
    let X=x*w+11*Math.sin(clock*.43+s),Y=h*((y-clock*.009+100)%1),q=(.51+.49*Math.cos(clock*.92+s*4))*a;
    if(q>.34)glow(X,Y,11*q+2,'242,186,109',q*.42);
    g.fillStyle='rgba(255,228,166,'+q+')';g.beginPath();g.arc(X,Y,.6+q*1.35,0,6.29);g.fill()
   }
   g.globalCompositeOperation='lighter';
   for(let i=lights.length-1;i>=0;i--){const p=lights[i];glow(p.x,p.y,size*.16,'255,186,102',.45*p.strength);p.strength-=dt*.71;if(p.strength<=0)lights.splice(i,1)}
   g.globalCompositeOperation='source-over';
 }
 function loop(ms){frame=0;if(!active||document.hidden)return;if(ms-last>39){paint(Math.min(.085,(ms-last)/1000));last=ms}if(!reduce||lights.length)frame=requestAnimationFrame(loop)}
 function start(){if(!frame&&active)frame=requestAnimationFrame(loop)}
 function light(e,click){if(e.target.closest('button,a'))return;const x=e.clientX,y=e.clientY;lights.unshift({x,y,strength:click?1:.57});if(lights.length>3)lights.length=3;if(click&&!reduce)boost=.23;start()}
 addEventListener('pointerdown',e=>light(e,true));addEventListener('pointermove',e=>light(e,false));
 addEventListener('resize',resize);document.addEventListener('visibilitychange',start);
 go.addEventListener('click',e=>{
   e.preventDefault();glowing=!glowing;
   go.setAttribute('aria-pressed',String(glowing));
   if(reduce)paint(0);else start();
 });
 window.winterBloom={setActive(v){active=v;if(v)start()},setVoicePlaying,voiceNotice};
 resize();start();loader.classList.add('gone');ui.classList.add('on');
};
