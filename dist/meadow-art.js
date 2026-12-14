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
  glow.addColorStop(0,color);glow.addColorStop(1,'rgba(255,171,49,0)');
  ctx.fillStyle=glow;ctx.fillRect(x-r,y-r,r*2,r*2);
}
function line(c,x0,y0,qx,qy,x,y,weight,color){
  c.beginPath();c.moveTo(x0,y0);c.quadraticCurveTo(qx,qy,x,y);
  c.lineWidth=weight;c.strokeStyle=color;c.stroke();
}
// Flower heads, seed pods and tips of grasses in the 1536 x 1024 valley.
// Reframe in image coordinates so every light lands in the plants, even on a phone.
const stems=[
 [410,431],[744,775],[1144,550],[496,631],[395,767],[360,651],[528,824],
 [69,545],[169,588],[292,411],[116,488],[208,516],[241,675],[123,681],[199,743],
 [322,514],[381,563],[462,510],[589,495],[554,556],[626,642],[652,574],[572,592],
 [551,717],[589,761],[638,733],[692,598],[689,678],[786,685],[816,616],[867,645],
 [873,713],[933,606],[965,658],[1024,701],[1064,699],[1128,650],[1204,692],
 [1283,622],[1274,510],[1381,590],[1410,648],[1481,538],[1489,690],[1331,751],
 [1279,741],[1185,790],[1093,826],[1003,791],[956,728],[864,817],[779,853],
 [705,864],[655,813],[614,874],[501,905],[460,844],[337,818],[303,714],[277,635],
 [358,705],[429,592],[514,561],[684,741],[741,629],[751,697],[822,749],[466,724],
 [1346,550],[1254,683],[993,557],[1090,623],[867,571],[1194,504],[953,849],
 [101,606],[189,635],[237,558],[80,782],[244,804],[538,664],[598,688],[701,519],
 [807,535],[732,562],[942,532],[1040,560],[1326,665],[1455,734],[1060,753]
];
export function framing(w,h,focus){
  const scale=Math.max(w/1536,h/1024);
  return {scale,left:(w-1536*scale)*focus,top:(h-1024*scale)*.55};
}
export function landscape(w,h,focus=.30){
  const {scale,left,top}=framing(w,h,focus);
  const s=Math.min(w,h),r=randomFrom(913);
  const points=stems.map(([x,y],id)=>({x:left+x*scale,y:top+y*scale,id}))
    .filter(b=>b.x>22&&b.x<w-22&&b.y>h*.36&&b.y<h-28&&
      (Math.abs(b.x-w/2)>138||b.y<h-Math.min(88,h*.16)));
  // Extreme aspect ratios: give fireflies room to float above the stems.
  if(points.length<35)for(let i=0;i<160;i++)points.push({x:26+r()*(w-52),y:h*(.44+r()*.31),id:100+i});
  const picked=[];
  while(picked.length<25){
    let best=-1,score=-1;
    points.forEach((p,i)=>{
      let d=picked.length?Infinity:1;
      for(const q of picked)d=Math.min(d,Math.hypot(p.x-q.x,p.y-q.y));
      d*=p.id<7?1.4:p.id>99?.62:1;
      if(d>score){best=i;score=d;}
    });
    picked.push(points.splice(best,1)[0]);
  }
  // The first line is always lit from one of the larger cosmos.
  const hero=picked.shift();
  picked.sort((a,b)=>a.x-b.x);
  picked.splice(13,0,hero);
  const layers=picked.map(({x,y,id})=>({x,y,phase:r()*tau,radius:Math.max(23,Math.min(54,s*(id<7?.066:.038))),
    sway:0,velocity:0,flash:0}));
  const pollen=Array.from({length:42},()=>({x:r()*w,y:h*(.35+r()*.62),p:r()*tau,z:r()}));
  return {layers,w,h,s,pollen,wing:wingStudy(),butterfly:null};
}
export function release(art){
  if(art)art.wing.width=art.wing.height=1;
}
export function drawGarden(c,art,time,selected,wind){
  const {layers,w,h,s}=art, t=wind?time:6;
  c.clearRect(0,0,w,h);
  const unit=Math.max(.82,s/660);
  c.save();
  c.globalCompositeOperation='lighter';
  for(const {x,y,p,z} of art.pollen){
    const fx=x+s*(.014+.019*z)*Math.sin(.32*t+p);
    const fy=y+s*.036*Math.cos(.25*t+p*4);
    c.globalAlpha=(.2+.62*z)*(.54+.46*Math.sin(t*.84+p*3));
    disk(c,fx,fy,(.25+z*.84)*unit,'#fff0bb');
    if(z>.74)light(c,fx,fy,9*unit,'#ffe69d64');
  }
  layers.forEach((b,i)=>{
    const {phase:p,radius:r}=b,hot=i===selected;
    const x=b.x+Math.sin(.69*t+p)*r*.13+b.sway*r*.56;
    const y=b.y+Math.cos(.88*t+p*4)*r*.11;
    const pulse=.5+.5*Math.sin(t*(1+p*.1)+p);
    c.globalAlpha=ease((t-.24*p)*1.6)*(hot?1:.58+pulse*.42);
    light(c,x,y,r*(hot?1.52:.51+.34*pulse+b.flash),'#ffb4334a');
    light(c,x,y,(hot?14:6+3*pulse)*unit,'#ffc95cb0');
    disk(c,x,y,unit*(hot?2.1:1.14+.48*pulse),'#fffada');
    if(hot||b.flash>.04){
      for(let j=0;j<10;j++){
        const a=p+j*2.4+t*.32;
        const d=r*(.28+.075*j)*(1+.7*(1-b.flash));
        c.globalAlpha=(hot?.8:b.flash)*(.51+.49*Math.sin(t*2+j));
        disk(c,x+Math.sin(a)*d,y+Math.cos(a)*d*.74,unit*.92,'#ffe9a1');
      }
    }
  });
  c.restore();
  if(t>.5)visit(c,art,layers[selected],t,wind);
}

// A pale butterfly flies from the previous light and settles on the next one.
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
      ['#7d4823','#ffd78a','#fff8d6','#f9e4ad','#ae8251']);
    c.fill();c.lineWidth=1.3;c.strokeStyle='#ffc36b';c.stroke();
    c.save();c.clip();
    for(let i=0;i<11;i++){
      const angle=(front?-1.07:-.24)+.17*i;
      const x=116*Math.cos(angle),y=116*Math.sin(angle);
      line(c,0,3,x*.49,y*.58-3,x,y,.9,'#88562685');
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
  const size=Math.min(26,Math.max(15,s*.033));
  const endX=b.x+b.radius*.22+Math.sin(t*1.74)*3,endY=b.y-b.radius*.43+Math.cos(t*2.3)*3;
  if(!art.butterfly||art.butterfly.b!==b){
    const prev=art.butterfly;
    art.butterfly={b,fromX:prev?.x??w*.37,fromY:prev?.y??h*.61,start:t};
  }
  const f=art.butterfly;
  const progress=wind?Math.min(1,(t-f.start)/1.22):1;
  const mix=progress*progress*(3-2*progress),flight=Math.sin(Math.PI*progress);
  f.x=f.fromX+(endX-f.fromX)*mix+flight*Math.sin(progress*tau)*s*.025;
  f.y=f.fromY+(endY-f.fromY)*mix-flight*s*.124;
  const pulse=wind?Math.cos(t*5.8+mix*42):0;
  const spread=.58+pulse*(.17+.23*flight);
  c.save();c.translate(f.x,f.y);
  c.rotate(-.43+Math.sign(endX-f.fromX)*flight*.92+.12*Math.cos(t*1.36));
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
