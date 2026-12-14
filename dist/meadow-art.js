/* Botanical study for the end of the letter. All measurements, including the wind
   field, are in layout pixels. Print and display share the same seed and poses. */
const tau=2*Math.PI;
const clamp=n=>Math.max(0,Math.min(1,n));
const ease=n=>1-Math.pow(1-clamp(n),3);
const randomFrom=seed=>()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
function surface(w,h=w){
  const canvas=document.createElement('canvas');
  canvas.width=Math.ceil(w);canvas.height=Math.ceil(h);
  return canvas;
}
function paint(gradient,colors){
  colors.forEach((color,i)=>gradient.addColorStop(i/(colors.length-1),color));
  return gradient;
}
function disk(ctx,x,y,r,color){
  ctx.fillStyle=color;
  ctx.beginPath();ctx.arc(x,y,r,0,tau);ctx.fill();
}
function light(ctx,x,y,r,color){
  const glow=ctx.createRadialGradient(x,y,0,x,y,r);
  glow.addColorStop(0,color);glow.addColorStop(1,'rgba(255,213,105,0)');
  ctx.fillStyle=glow;ctx.fillRect(x-r,y-r,r*2,r*2);
}
// Eight-petalled cosmos, old rose, sulphur cosmos and white anemone.
const colors=[
  ['#953b24','#f09d79','#ffd4af','#fff2d3'],
  ['#443272','#8173be','#b6b8ff','#eff7ff'],
  ['#95503d','#ebc6a3','#fff1cf','#fffbed'],
  ['#771838','#a44072','#ee8dac','#ffdbca'],
  ['#703348','#d07895','#fba7ad','#ffe1c6'],
  ['#342340','#816889','#b2a0c9','#f2dce9']
];
function corolla(id,palette,size){
  const canvas=surface(size),c=canvas.getContext('2d',{willReadFrequently:true}),rand=randomFrom(218+id*17);
  const shades=colors[palette],count=[8,10,8,7,9][id%5];
  c.translate(size/2,size/2);c.scale(size/234,size/234);
  for(let n=0;n<count;n++){
    c.save();c.rotate(tau*n/count+(rand()-.5)*.115);
    const l=86+rand()*18,w=(27+rand()*13)*8/count,tip=(rand()-.5)*w*.57;
    c.beginPath();c.moveTo(-3,-3);
    c.bezierCurveTo(-w*.37,-l*.34,-w*1.25,-l*.62,tip-w*.78,-l*.93);
    // Scalloped, slightly uneven edges. Each petal has its own veins.
    for(let k=0;k<5;k++){
      const x=tip+w*(k*1.56/5-.78);
      const y=-l*(.93+.07*Math.sin((k+1)*Math.PI/5)-rand()*.043);
      c.quadraticCurveTo(x+w*.08,y-6,x+w*.312,y);
    }
    c.bezierCurveTo(w*1.12,-l*.69,w*.43,-l*.28,4,-4);
    c.closePath();
    c.fillStyle=paint(c.createLinearGradient(-7,-4,tip,-l),shades);
    c.shadowColor='#39162958';c.shadowBlur=5;c.shadowOffsetX=2;c.shadowOffsetY=3;c.fill();
    c.shadowColor='transparent';
    c.strokeStyle='#fff5d799';c.lineWidth=.62;c.stroke();
    c.clip();
    c.fillStyle=paint(c.createLinearGradient(-w,-l*.6,w,-l*.75),
      ['#ffedcbbd','#fe9c5408','#77344832','#ffd5a723','#5e203752']);
    c.fillRect(-w*1.4,-l-10,w*2.8,l+11);
    for(let k=0;k<54;k++){
      const x=(rand()-.5)*w*2;
      c.beginPath();c.moveTo(x*.13,-7);
      c.bezierCurveTo(x*.19,-l*.35,x*.74+tip*.45,-l*.56,tip+x,-l*(.83+rand()*.22));
      c.lineWidth=rand()*.98+.13;c.strokeStyle=k%3===0?'#8933322b':'#fff1cf40';c.stroke();
    }
    c.restore();
  }
  light(c,0,-3,43,'#ffc440ad');
  disk(c,0,0,18,'#67301b');
  for(let n=0;n<225;n++){
    const a=n*2.39996,r=Math.sqrt(n/225)*(19+rand()*3);
    const x=Math.cos(a)*r,y=Math.sin(a)*r;
    disk(c,x,y,1+rand()*1.6,r<10?'#85390e':rand()>.39?'#ef890e':'#b54906');
    disk(c,x-.2,y-.85,.44+rand()*1.13,r<9?'#e68727':y<0?'#fff6a1':'#ffd151');
  }
  return canvas;
}
function line(c,x0,y0,qx,qy,x,y,weight,color){
  c.beginPath();c.moveTo(x0,y0);c.quadraticCurveTo(qx,qy,x,y);
  c.lineWidth=weight;c.strokeStyle=color;c.stroke();
}
function frond(c,x,y,scale,angle,green){
  c.save();c.translate(x,y);c.rotate(angle);c.scale(scale,scale);
  line(c,0,0,0,-40,13,-95,1.8,green);
  for(let i=0;i<9;i++){
    const direction=i%2===0?-1:1;
    const base=-i*8.9,tx=direction*(37-i*2.8),ty=base-35+i*1.4;
    c.beginPath();c.moveTo(i*i*.16,base);
    c.quadraticCurveTo(tx*.8,base-6,tx,ty);
    c.quadraticCurveTo(tx*.79,base-12,i*i*.16,base-2);
    c.fillStyle=green;c.fill();
    line(c,tx*.58,base-11,tx*.74,base-14,tx*1.25,base-22,1,green);
  }
  c.restore();
}
// Each leaf is a small pen study. Reusing its silhouette avoids rebuilding
// hundreds of tiny paths on every movement of the stem.
function leafStudy(tint,resolution) {
  const canvas=surface(100*resolution);
  const c=canvas.getContext('2d',{willReadFrequently:true});
  c.scale(resolution,resolution);frond(c,50,99,1,0,tint);
  return canvas;
}
function leaf(c,texture,x,y,scale,angle){
  c.save();c.translate(x,y);c.rotate(angle);c.scale(scale,scale);
  c.drawImage(texture,-50,-99,100,100);
  c.restore();
}
// Backlit, fine seed heads across the slope. Rasterised once per layout.
function bank(w,h,resolution){
  const img=surface(w*resolution,h*resolution),c=img.getContext('2d',{willReadFrequently:true});
  c.scale(resolution,resolution);
  const r=randomFrom(871),s=Math.min(w,h);
  const fringe=paint(c.createLinearGradient(0,h*.45,0,h),['#153a5900','#445b9a32','#162f58c4','#0b213bf0','#051123']);
  c.fillStyle=fringe;c.fillRect(0,h*.45,w,h*.55);
  light(c,w*.27,h*.52,s*.39,'#f6bbc051');
  for(let band=0;band<3;band++){
    const top=h*(.59+band*.115);
    const ink=[['#9d9ee06a','#b1daff60','#7491c362'],['#244268cb','#52759b92','#40507c89'],['#102945','#0b1c33','#315671bb']][band];
    const textures=ink.map(color=>leafStudy(color,1));
    for(let i=0;i<Math.min(1680,1.05*w);i++){
      const x=w*r(),y=top+(r()-.42)*h*.18+Math.sin(x/w*5)*h*.054;
      const lean=(r()-.5)*s*.17,point=x+lean;
      const k=Math.floor(r()*3),tone=ink[k];
      const a=s*(r()+.21)*(.0024+.001*band);
      line(c,x,h,x+lean*.44,y+s*.12,point,y,a*.54,tone);
      if(i%4===0){
        leaf(c,textures[k],x+lean*.66,y+s*.13,s*(.00015+.00054*r()),r()*2-1);
      }else{
        for(let k=0;k<7;k++)disk(c,point+r()*a*4-a*2,y+k*a*.86,a*(.35+r()),k%3?tone:'#dfdbff74');
      }
    }
  }
  // Drifts of distant blooms following the contours of the valley.
  const petals=['#e5daff','#91afff','#ffd6ec','#b499ef','#fff0d3'];
  for(let i=0;i<w*.19;i++){
    const u=r(),d=r(),x=w*u,y=h*(.527+.054*Math.sin(u*5)+.37*d);
    const a=s*(.0016+.007*d*d),tone=petals[Math.floor(r()*5)];
    for(let j=0;j<24;j++){
      const px=x+(r()+r()-1)*s*.074,py=y+(r()+r()-1)*s*.045;
      c.globalAlpha=.15+r()*.55;
      disk(c,px,py,a*(.25+r()),tone);
      if(j%4===0)light(c,px,py,a*6,'#ffdafa83');
    }
  }
  c.globalAlpha=1;
  for(let i=0;i<w*.13;i++){
    const x=r()*w,y=r()*h*.42;
    if(y<h*.12||Math.abs(x/w-.5)>.29){
      disk(c,x,y,.25+r()*.75,'#fff9e3bc');
      if(i%5===0)light(c,x,y,6,'#fff4cd72');
    }
  }
  for(let i=0;i<52;i++)light(c,w*r(),h*(.56+r()*.37),s*(.015+r()*.052),'#bfa0ff43');
  return img;
}
// Three uneven staggered distances keep all 25 flowers reachable on a narrow phone.
const layout=[
  [7,44,4.9,2],[15,58,3.6,1],[26,50,5.7,4],[36,59,3.8,2],[51,54,4.2,1],
  [63,58,4.8,5],[73,49,4.1,2],[86,54,5.6,0],[94,40,4.3,4],
  [5,67,7.2,1],[16,73,5.7,5],[25,62,5.8,0],[35,70,7.6,2],
  [47,63,7.9,3],[56,71,5.3,2],[69,61,7.2,1],[82,69,5.8,4],[96,61,8,2],
  [4,85,11,4],[23,82,6.4,2],[32,87,8.4,1],[46,78,7.5,0],
  [59,86,10,5],[74,76,11.6,3],[91,82,10,2]
];
export function landscape(w,h,dpr){
  const s=Math.min(w,h),r=randomFrom(913),narrow=w/h<.85;
  const field=bank(w,h,Math.min(1.6,dpr));
  const layers=layout.map(([u,v,size,color],id)=>{
    const radius=s*size*.009*(narrow?1.08:1);
    return {x:w*u*.01, y:h*v*.01,phase:r()*tau,radius,shift:(r()-.5)*radius*5.1,
      slope:.48+r()*.51,turn:(r()-.5)*1.78,
      flower:corolla(id,color,Math.max(110,Math.min(520,Math.ceil(2.7*radius*dpr)))),
      sway:0,velocity:0,flash:0};
  });
  const leaves=[leafStudy('#223b54',2),leafStudy('#102439',2)];
  return {layers,field,w,h,s,leaves,wing:wingStudy(),butterfly:null};
}
// Safari can otherwise retain large backing stores until the next GC.
export function release(art){
  if(!art)return;
  for(const el of [art.field,art.wing,...art.leaves,...art.layers.map(x=>x.flower)])el.width=el.height=1;
}
export function drawGarden(c,art,time,selected,wind){
  const {layers,field,w,h,s}=art;
  c.clearRect(0,0,w,h);
  c.drawImage(field,0,0,w,h);
  c.lineCap='round';
  for(const [i,b] of layers.entries()){
    const {radius:r,phase:p}=b;
    const fraction=ease((time-.45*Math.abs(b.x/w-.5)-.18*(1+Math.cos(p))-.02*i)/1.56);
    if(!fraction)continue;
    const bend=Math.sin(time*1.09+p*.36+b.x/w*5)*.058+Math.sin(time*1.71+p)*.025;
    const movement=b.sway+(wind?bend:0);
    const x=b.x+r*movement,y=h+(b.y-h)*fraction+r*movement*movement*.14;
    const foot=b.x+b.shift,dy=h*1.08-y;
    const middle=x-b.shift*.14+r*Math.sin(p)*.44;
    const stalk=Math.max(1,r*.044);
    line(c,foot,h*1.08,middle,y+dy*.37,x,y,stalk,'#18304a');
    line(c,foot-stalk*.25,h*1.08,middle-stalk*.25,y+dy*.37,x-stalk*.32,y,stalk*.26,'#a8cef9a0');
    for(let k=1;k<=3;k++){
      const t=k*.19+.06+.045*Math.sin(k+p),d=1-t;
      leaf(c,art.leaves[Number(i>=9)],d*d*x+2*d*t*middle+t*t*foot,y+dy*(.74*d*t+t*t),r*.008*fraction*(1.42-t*.4+.27*Math.sin(p*2+k)),
        (k%2?-1:1)*(.78+.42*Math.sin(p+k)));
    }
    const open=ease((fraction-.23)/.77);
    if(i===selected||b.flash>.01)light(c,x,y,r*2.15,(i===selected?'#ffda7fa6':'rgba(255,216,104,'+b.flash*.62+')'));
    light(c,x,y,r*1.42,i===selected?'#ffe9b580':'#edceff54');
    c.save();c.translate(x,y);
    c.rotate(b.turn+movement*.53);
    const scale=r*(1+.08*b.flash+(i===selected ? .12 : 0));
    c.scale(.16+.84*open,b.slope*(.29+.71*open));
    c.drawImage(b.flower,-scale,-scale,2*scale,2*scale);c.restore();
    if(i===selected){
      light(c,x,y,r*.82,'#ffc45790');disk(c,x,y,r*.062,'#fff9cf');
      const glint=wind?time:0;
      for(let k=0;k<9;k++){
        const a=tau*k/9+glint*.14,rr=r*(1.04+.16*Math.sin(k*5+glint*1.4));
        const gx=x+Math.cos(a)*rr,gy=y+Math.sin(a)*rr*b.slope;
        light(c,gx,gy,7,'#ffda89bc');disk(c,gx,gy,1.25,'#fff5c9');
      }
    }
  }
  // Floating fireflies, with independent flight paths and slow pulses.
  const t=wind?time:5;
  for(let k=0;k<47;k++){
    const x=w*((k*.61803)%1)+s*.022*Math.sin(t*.53+k);
    const y=h*(.405+.47*((k*.371)%1)) + s*.021*Math.cos(t*.61+k*7);
    const a=.55+.45*Math.sin(t*1.16+k*5);
    c.globalAlpha=a;
    light(c,x,y,7+s*.018*a,'#ffcc5cd9');
    disk(c,x,y,.6+1.15*a,'#fff8bf');
  }
  c.globalAlpha=1;
  if(time>1.45)visit(c,art,layers[selected],time,wind);
  const veil=paint(c.createLinearGradient(0,h*.79,0,h),['#09153300','#08183655','#040d21ed']);
  c.fillStyle=veil;c.fillRect(0,h*.79,w,h*.21);
}

// One copper butterfly carries the reader's gaze between the blooms.
// Paint a wing once. Angular foreshortening and flight share the flower clock.
function wingStudy(){
  const wing=surface(240,280),c=wing.getContext('2d',{willReadFrequently:true});
  c.translate(10,140);c.scale(2,2);
  const rand=randomFrom(531);
  for(const front of [false,true]){
    c.beginPath();c.moveTo(0,2);
    if(front)c.bezierCurveTo(24,-55,80,-74,100,-55);
    else c.bezierCurveTo(25,-11,57,-18,63,15);
    if(front)c.bezierCurveTo(93,-15,59,14,0,8);
    else {
      c.bezierCurveTo(67,31,55,34,52,40);c.bezierCurveTo(48,49,34,39,27,46);
      c.bezierCurveTo(12,52,2,18,0,2);
    }
    c.closePath();
    c.fillStyle=paint(c.createRadialGradient(4,1,1,4,1,front?100:55),
      ['#582424','#dc6720','#ffb842','#ea6217','#382122']);
    c.fill();c.lineWidth=1.3;c.strokeStyle='#ffc36b';c.stroke();
    c.save();c.clip();
    for(let i=0;i<11;i++){
      const angle=(front?-1.07:-.24)+.17*i;
      const x=116*Math.cos(angle),y=116*Math.sin(angle);
      line(c,0,3,x*.49,y*.58-3,x,y,.9,'#42191cbc');
    }
    for(let i=0;i<120;i++)disk(c,rand()*95,rand()*116-66,rand()*.93,'#ffef93bd');
    for(let i=0;i<11;i++){
      const x=front?91-i*4.9:55-i*2.9,y=front?-49+i*5:19+i*2.33;
      disk(c,x,y,rand()*1.94+1.3,'#ffebbb');
    }
    c.restore();
  }
  return wing;
}
function visit(c,art,b,t,wind){
  const {s,w,h}=art;
  const size=Math.min(34,Math.max(17,s*.042));
  const endX=b.x+b.radius*(b.sway+.07),endY=b.y-b.radius*b.slope*.58;
  if(!art.butterfly||art.butterfly.b!==b){
    const prev=art.butterfly;
    art.butterfly={b,fromX:prev?.x??w*.12,fromY:prev?.y??h*.52,start:t};
  }
  const f=art.butterfly;
  const progress=wind?Math.min(1,(t-f.start)/1.22):1;
  const mix=progress*progress*(3-2*progress),flight=Math.sin(Math.PI*progress);
  f.x=f.fromX+(endX-f.fromX)*mix+flight*Math.sin(progress*tau)*s*.025;
  f.y=f.fromY+(endY-f.fromY)*mix-flight*s*.124;
  const pulse=wind?Math.cos(t*4.3+mix*47):0;
  const spread=.58+pulse*(.17+.23*flight);
  c.save();c.translate(f.x,f.y);
  c.rotate(-.43+Math.sign(endX-f.fromX)*flight*1.22);
  c.scale(size/60,size/60);
  light(c,0,0,68,'#ffeaa165');
  for(const side of [-1,1]){
    c.save();c.scale(side*spread*(1+.21*side),.92);
    c.drawImage(art.wing,-5,-70,120,140);c.restore();
    line(c,0,-10,side*2,-21,side*11,-25,1.35,'#371f18');
    disk(c,side*11,-25,1.7,'#f7c474');
  }
  line(c,0,-12,2,5,0,20,5.4,'#311e19');
  line(c,-2,-11,0,2,-2,15,1.2,'#f5b772');
  c.restore();
}
