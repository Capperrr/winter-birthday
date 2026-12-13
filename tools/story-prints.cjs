// Original plate illustrations. Run with Node + Playwright from the repo root.
// Only the flattened local WebPs ship. No generative service, WebGL or
// per-frame recreation of the landscape on a phone.
const {chromium}=require('playwright');
const fs=require('node:fs');
const dir='dist/assets/folio/';
async function draw(name){
 const canvas=document.createElement('canvas');
 const W=1600,H=1100;
 canvas.width=2560;canvas.height=1760;
 const c=canvas.getContext('2d',{willReadFrequently:true});
 c.scale(1.6,1.6);
 let seed=60291;
 const random=()=>((seed=(1664525*seed+1013904223)>>>0)/4294967296);
 const rand=(a,b)=>a+(b-a)*random(),pick=a=>a[Math.floor(random()*a.length)];
 const ribbon=(x,y,X,Y,colors)=>{
  let g=c.createLinearGradient(x,y,X,Y);
  colors.forEach((c,i)=>g.addColorStop(i/(colors.length-1),c));return g;
 };
 function haze(x,y,size,color){
  let g=c.createRadialGradient(x,y,0,x,y,size);
  g.addColorStop(0,color);g.addColorStop(1,color.slice(0,7)+'00');return g;
 }
 function poly(a,color,stroke,width=1,close=true){
  c.beginPath();a.forEach(([x,y])=>c.lineTo(x,y));if(close)c.closePath();
  if(color){c.fillStyle=color;c.fill()}if(stroke){c.strokeStyle=stroke;c.lineWidth=width;c.stroke()}
 }
 function line(a,col,w){poly(a,null,col,w,false)}
 function oval(x,y,w,h,angle,color){
  c.fillStyle=color;c.beginPath();c.ellipse(x,y,w,h,angle,0,Math.PI*2);c.fill()
 }
 function box(color,x=0,y=0,w=W,h=H){c.fillStyle=color;c.fillRect(x,y,w,h)}
 const n=Array.from({length:8192},()=>random()-.5);
 const noise=x=>{let k=Math.floor(x),m=x-k;return n[k&8191]*(1-m)+n[(k+1)&8191]*m};
 function ridge(points,roughness){
  let a=[],segment=1,seed=rand(100,800);
  for(let x=0;x<=W;x++){
   if(x>points[segment][0])segment++;
   const [a0,b0]=points[segment-1],[a1,b1]=points[segment];
   let y=b0+(b1-b0)*(x-a0)/(a1-a0);
   for(let s=64;s>=1;s/=2)y+=noise(x/s+s*137+seed)*Math.pow(s,.8)*roughness;
   a.push(y)
  }
  return a;
 }
 function shape(r,col){
  poly([...r.map((y,x)=>[x,y]),[W,H],[0,H]],col)
 }
 function pine(x,y,h,col){
  const r=h*rand(.095,.2),tilt=rand(-.065,.065)*h;
  let a=[];
  for(let side of [1,-1]){
   for(let i=0;i<=16;i++){
    let s=side===1?i/16:1-i/16;
    a.push([x+tilt*(1-s)+side*(rand(.18,.75)+.4)*r*Math.pow(s,.72),y-h+s*h]);
    a.push([x+tilt*(1-s)+side*r*rand(.18,.7)*s,y-h+(s-.06*side)*h])
   }
  }
  poly(a,col)
 }
 function hill(points,roughness,col,tree=0){
  let r=ridge(points,roughness);
  shape(r,col);
  if(tree)for(let x=0;x<W;x+=.6+rand(0,tree*.1))pine(x,r[x|0]+2,rand(.2,1.2)*tree,col);
  return r
 }
 function rock(points,colors,rough=1.5){
  const r=ridge(points,rough);
  shape(r,ribbon(0,315,0,790,[colors[0],colors[1]]));
  c.save();c.clip();
  // Facets follow the fall line. Snow breaks around exposed faces.
  for(let layer=0;layer<2;layer++){
   for(let i=0;i<740;i++){
    let x=rand(1,W-2)|0,y=r[x]+(layer?rand(-20,30):rand(0,100)),
     len=rand(18,210),slope=(r[Math.min(W,x+21)]-r[Math.max(0,x-21)])/40,
     dx=len*(-slope*.32-.41+rand(-.18,.18)), w=rand(4,38);
    c.globalAlpha=layer?rand(.27,.84):rand(.12,.6);
    let ink=layer?(slope>-.14?colors[4]:colors[3]):(slope>0?colors[2]:colors[0]);
    if(layer&&y>560+rand(-68,32))continue;
    let p=[];
    for(let j=0;j<=20;j++)p.push([x+j*dx/20+rand(-4,4),y+j*len/20+rand(-4,4)]);
    for(let j=20;j>=0;j--)p.push([x+j*dx/20+rand(.12,.98)*w*(1-j/20),y+j*len/20+rand(-7,5)]);
    poly(p,ink);
   }
  }
  c.restore();
 }
 function cloud(x,y,w,h,ink){
   c.save();c.translate(x,y);c.scale(w,h);
   for(let j=0;j<175;j++){
    const k=rand(-1,1),profile=(1-Math.abs(k))*(.72+Math.sin(12*k)*.18+.21*Math.sin(5*k));
    c.globalAlpha=rand(.17,.5);
    oval(k,-profile*rand(0,1),rand(.02,.31),rand(.015,.085)+profile*rand(.02,.28),-.02,ink)
   }
   for(let j=0;j<30;j++)oval(rand(-1.5,1.5),rand(-.09,.12),rand(.15,.58),rand(.002,.023),-.01,ink);
   c.restore()
 }
 function alpine(evening){
  const e=evening;
  box(ribbon(0,0,0,810,e?['#82afb7','#f3d6a9','#ffb173','#fd8555']:['#a0d1d1','#f6e8c9','#fff2cc','#c5dcce']));
  const sx=e?1125:360,sy=e?482:393;
  box(haze(sx,sy,480,'#ffe6a8e0'));oval(sx,sy,e?214:106,e?214:106,0,'#fff4cf');
  for(let j=0;j<30;j++){
   let x=rand(0,W),y=rand(224,660);
   if(x>400&&x<1200&&y<370)continue;
   cloud(x,y,rand(70,305),rand(8,70),'#fff4da')
  }
  if(!e){
   rock([[0,416],[180,532],[300,496],[490,543],[814,680],[1100,510],[1230,537],[1420,415],[W,528]],['#86acb2','#dce0c9','#cbd5cd','#bed4d5','#fff6dd'],2);
   rock([[0,508],[86,405],[134,455],[186,415],[340,586],[410,526],[575,642],[825,755],[1212,531],[1262,559],[1406,383],[1551,530],[W,489]],['#467488','#9ec2c1','#c4d6c9','#8badc0','#fff5de'],1.8);
   box(ribbon(0,480,0,768,['#fff7d000','#fff1d091']),0,480,W,290);
  }
  let hills=e?['#d58862','#bd7862','#9f6965','#795d62','#3d5058']:['#719a9a','#568380','#386864','#235854','#204d4b'];
  for(let j=0;j<5;j++){
   let h=650+j*44+(e?10:0),shapePoints=[];
   for(let x=0;x<=W;x+=160)shapePoints.push([x,h-150*Math.pow(Math.abs(x-920)/920,2)+rand(-65,65)+(j%2===1?x/W-.5:.5-x/W)*126]);
   hill(shapePoints,j<3?1.55:.65,ribbon(0,h-95,0,h+96,[hills[j],e?'#efae7d':'#a7c3aa']),j>1?j*4:0);
   if(e)cloud(rand(350,1250),h+12,rand(280,750),rand(22,52),'#ffc79099');
  }
  let base=e?846:799;
  box(ribbon(0,base,0,H,e?['#ffbf7c','#c18568','#775e61']:['#c8d9bd','#5fa7a2','#2c7679']),0,base,W,H-base);
  for(let j=0;j<4400;j++){
   let x=rand(0,W),y=rand(base,H),near=(y-base)/(H-base);
   c.globalAlpha=rand(.08,.6);
   oval(x,y,rand(1,18)*(1+near),.35+near*random(),0,Math.abs(x-sx)<rand(27,135)?'#fff3c0':pick(['#345760','#fff4d4','#dfd3b2']));
  }
  c.globalAlpha=1;
  for(let j=0;j<3;j++){
   let y=base+j*60;
   let r=ridge([[0,y-145],[175,y-93],[290,y-61],[520-j*60,y],[680-j*65,y+30],[875,y+370],[1030+j*95,y+30],[1220+j*70,y-3],[1480,y-64],[W,y-191]],.5);
   let ink=(e?['#705a56','#3a4649','#243941']:['#356c66','#205953','#163f3e'])[j];
   let yshore=y+21;
   for(let x=0;x<W;x++){
    if(r[x]>yshore)continue;
    box(ink,x,r[x],1.2,yshore-r[x]+Math.max(0,(yshore-r[x])*.054)+random()*2);
    if(random()>.5)pine(x,r[x]+1,Math.min((yshore-r[x])*1.1,rand(3,20+j*24)),ink);
   }
  }
  let near=hill([[0,773],[300,1000],[630,1087],[880,1060],[1130,1036],[1370,950],[1600,742]],.5,e?'#1a3034':'#103a39',25);
  for(let j=0;j<155;j++){
    const x=(j%2?rand(0,310):rand(1300,W))|0;
    pine(x,near[x]+28,Math.pow(Math.abs(x-800)/800,6)*rand(55,293),e?'#1a3034':'#103a39')
  }
  if(!e){
   for(let j=0;j<3800;j++){
    let x=rand(0,W)|0,y=rand(near[x]+4,H),h=rand(10,52);
    if(y<near[x])continue;
    const ink=pick(['#96a059','#76894b','#9a9929','#4d793e','#316558']);
    poly([[x-2,y],[x+h*.3,y-h],[x+1,y]],ink);
    if(j%4===0)oval(x+h*.3,y-h,rand(1,5),rand(1,3),-.35,pick(['#f2aa36','#ffd27a','#faf0ce','#b65532']))
   }
  }
  box(ribbon(0,836,0,H,['#0a262900','#081e25bd','#071f26ef']),0,836,W,H-836)
 }
 function grain(amount){
   const img=c.getImageData(0,0,canvas.width,canvas.height),d=img.data;
   for(let i=0;i<d.length;i+=4){
     if(!d[i+3])continue;
     const x=(i>>2)%canvas.width,y=(i>>2)/canvas.width|0;
     let shade=(random()+random()-1+.45*noise(x*.54+y*97)+.27*noise(x*.06+y*.23)+.32*noise(y*3+x*.066))*amount;
     for(let k=i;k<i+3;k++)d[k]+=shade;
   }
   c.putImageData(img,0,0)
 }
 // Pressed plants. Each stalk branches into paired leaves with individually cut
 // veins. Paint on its own sheet so all the shadows fall in one direction.
 function writingDesk() {
  box(ribbon(250,0,1250,H,['#24392f','#43675b','#31544b','#152f30']));
  box(haze(1070,270,920,'#a9bd7455'));
  for(let x=0;x<1600;x+=2)box('#281d0c22',x,0,.6,H);
  for(let y=0;y<1100;y+=1.5)box('#e9dba516',0,y,W,.5);
  // Shutter and the shadow of branches above the desk.
  c.save();c.filter='blur(46px)';
  for(let i=-1;i<3;i++){
   let x=90+i*1050;poly([[x-315,0],[x-124,0],[x+661,1110],[x+465,1110]],'#07161455')
  }
  for(let j=0;j<130;j++){
    const x=rand(0,W);
    oval(x,x<600?rand(-220,570):rand(760,1400),rand(43,179),rand(14,59),rand(-2,1),'#04181735')
  }
  c.restore();
  const paper=document.createElement('canvas');paper.width=canvas.width;paper.height=canvas.height;
  paper.getContext('2d').drawImage(canvas,0,0);
  c.clearRect(0,0,W,H);
  const cols=[['#1c4036','#678158','#d1c784'],['#314838','#95a767','#e9c878'],['#12392d','#56866e','#ceddb2'],['#254339','#98ad92','#a9cc99'],['#4c5122','#af9b43','#ffe78e']];
  function leaf(len,w,colors){
    let bend=rand(-.7,.7);
    const right=new Path2D();
    right.moveTo(0,0);right.bezierCurveTo(w*1.45,len*-.27,w,len*-.8,w*bend,-len);
    right.bezierCurveTo(-w*.89,len*-.88,-w*1.54,len*-.14,0,0);
    c.fillStyle=ribbon(-w,0,w*.8,-len*.33,colors);c.fill(right);
    c.save();c.clip(right);
    poly([[0,0],[w*bend,-len],[w*2,-len*.9],[w*2,0]],'#14291638');
    for(let i=1;i<23;i++){
      const t=i/23;
      const mid=t*w*bend;
      for(let side of [-1,1]){
        line([[mid,-t*len],[mid+w*.56*side,-(t+.09)*len],[mid+w*side,-(t+.23)*len]],'#f7e28a47',rand(.3,1))
      }
    }
    line([[0,0],[w*bend,-len]],'#fee4a987',1.4);
    c.restore()
  }
  function bloom(r,mode){
   const palette=[['#753014','#d74019','#ff6731','#f69c50'],['#995632','#ecc39d','#fff5d9','#faf1cb'],['#99451c','#f4a137','#ffd873','#ffca51'],['#71362f','#e98e6a','#ffb397','#ffdfcb']][mode];
   c.save();c.rotate(rand(0,6.28));c.scale(1,rand(.58,.96));
   let count=mode===1?15:8;
   for(let j=0;j<count;j++){
    const rr=r*rand(.87,1.22);
    const w=rr*rand(.9,1.35)*(mode===1?.19:.47);
    c.save();c.rotate((j*2*Math.PI/count)+rand(-.12,.12));
    const head=new Path2D();
    head.moveTo(0,0);head.bezierCurveTo(-w*1.2,-rr*.58,-w,-rr,-w*.73,-rr);
    for(let k=-10;k<=10;k++)head.lineTo(k*w*.078,-rr*(rand(.93,1.03)-Math.pow(k/10,2)*.07));
    head.bezierCurveTo(w*1.28,-rr*.8,w*.64,-rr*.26,0,0);
    c.fillStyle=ribbon(0,0,w*.1,-rr,palette);c.fill(head);
    c.clip(head);
    for(let i=-20;i<21;i++){
     c.beginPath();c.moveTo(0,0);c.quadraticCurveTo(w*(i/19+.13),-rr*.72,w*i/23,-rr*1.04);
     c.strokeStyle=pick(['#492c2313','#ffedd939','#52180f32']);c.lineWidth=rand(.4,1.7);c.stroke()
    }
    c.restore()
   }
   oval(0,0,r*.26,r*.26,0,'#602e15');
   for(let i=0;i<123;i++){
    let a=rand(0,6.28),d=r*Math.sqrt(random())*.31;
    const x=d*Math.sin(a),y=d*Math.cos(a);
    oval(x,y,r*.032,r*.022,-a,mode===0?pick(['#291a12','#562d0c','#c48f31']):pick(['#873e07','#cf7921','#eeb237','#ffb126']));
   }
   c.restore()
  }
  function sprig(x,y,angle,len,w,n,colors,flowers){
    const bend=rand(-.2,.2);
    if(name==='writing-tall'){
      const left=x<800;
      x=left?512+x*.36:1090+(x-1600)*.42;
      len*=left?.65:.7;
      w*=.79;
      y=left?1120+(y-1120)*.64:y-155;
    }
    c.save();c.translate(x,y);c.rotate(angle);
    c.lineWidth=rand(2,4);c.strokeStyle=colors[1];
    c.beginPath();c.moveTo(0,0);c.quadraticCurveTo(bend*len, -len*.5,0,-len);c.stroke();
    for(let k=1;k<=n;k++){
      const t=k/(n+1);
      c.save();
      c.translate(2*t*(1-t)*len*bend,-t*len);
      c.rotate((k%2?1:-1)*rand(.43,1.06)+2*bend*(1-t*2));
      if(flowers==='lavender'){
        line([[0,0],[0,-w*2]],colors[1],1);
        for(let j=0;j<16;j++)oval(rand(-8,8),-w*1.65-rand(-18,23),4,7,rand(-1,1),pick(['#8378a0','#b8accb','#cec2df','#5c527f']));
      }else if(flowers==='lace'){
        let height=w*2.5;
        for(let j=0;j<12;j++){
          const u=rand(-w,w),v=-height+rand(-w*.3,w*.3);
          line([[0,0],[u,v]],colors[2],.76);
          for(let q=0;q<6;q++)oval(u+rand(-5,5),v+rand(-6,6),rand(1.2,4),rand(2,4),0,pick(['#f8e7ac','#f4f3e1','#dcce94']));
        }
      }else leaf(w*rand(3.4,5)*(1-.38*t),w*rand(.55,1.2)*(1-.37*t),colors);
      c.restore()
    }
    c.translate(0,-len);
    if(typeof flowers==='number')bloom(w*rand(1.7,2.25),flowers);
    else if(!flowers)leaf(w*2.6,w*.68,colors);
    c.restore()
  }
  for(let j=0;j<8;j++)sprig(rand(1160,1730),-74,rand(2.52,3.94),rand(170,540),rand(24,52),rand(5,10)|0,pick(cols));
  sprig(1680,381,-1.13,428,28,12,cols[3],'lace');
  sprig(1562,-80,3.72,415,31,10,cols[1],1);
  sprig(1647,0,3.52,518,45,8,cols[1],0);
  for(let j=0;j<15;j++)sprig(-50,rand(800,1280),rand(.08,1.31),rand(244,799),rand(20,47),rand(8,12)|0,pick(cols));
  sprig(-20,1005,.49,697,22,15,cols[1],'lace');
  sprig(95,1104,.17,505,30,11,cols[2],'lavender');
  sprig(90,1213,.74,535,39,7,cols[1],1);
  sprig(87,1148,.16,434,48,6,cols[2],0);
  sprig(76,1111,.59,641,28,7,cols[0],1);
  sprig(-62,1108,.65,488,34,7,cols[1],2);
  sprig(-5,748,.19,272,39,5,cols[2],1);
  sprig(76,1111,.9,560,20,11,cols[3],'lace');
  sprig(91,1165,1.0,602,27,7,cols[2],0);
  // Lacquer fountain pen and a split engraved gold nib.
  c.save();
  if(name==='writing-tall'){c.translate(894,839);c.rotate(-.84);c.scale(.64,.64)}
  else{c.translate(1192,676);c.rotate(-.76)}
  const brass=ribbon(-20,0,20,0,['#42210d','#c79648','#fff9d3','#8f5022','#eabe65','#553116']);
  const lacquer=ribbon(-20,0,20,0,['#100f13','#353528','#989e87','#353a35','#191e21','#0a1010']);
  poly([[0,-82],[16,-38],[10,1],[-10,1],[-16,-38]],brass,'#3a2313');
  line([[0,-82],[0,-36]],'#5a3824',1);oval(0,-36,2,2,0,'#342511');
  line([[-10,-32],[-6,-15],[0,-10],[6,-15],[10,-32]],'#533011',1);
  c.beginPath();c.roundRect(-19,45,38,430,18);c.fillStyle=lacquer;c.fill();
  box(lacquer,-14,0,28,80);
  for(let [width,y,h] of [[17,0,5],[20,63,9],[20,79,3],[20,320,15],[20,342,4],[20,453,12]])box(brass,-width,y,width*2,h);
  box(brass,1,363,5,91);oval(3,363,3.9,7,0,brass);
  c.restore();
  const cuttings=document.createElement('canvas');cuttings.width=paper.width;cuttings.height=paper.height;
  cuttings.getContext('2d').drawImage(canvas,0,0);
  c.drawImage(paper,0,0,W,H);
  c.shadowBlur=16;c.shadowColor='#070c0ac9';c.shadowOffsetX=12;c.shadowOffsetY=24;
  c.drawImage(cuttings,0,0,W,H);
 }
 if(name.startsWith('writing')) writingDesk();
 else alpine(name==='airmail');
 grain(10);
 let full=canvas;
 if(name.endsWith('-tall')){
  full=document.createElement('canvas');full.width=1420;full.height=1760;
  full.getContext('2d').drawImage(canvas,-570,0)
 }
 const proof=document.createElement('canvas');
 proof.width=full===canvas?1440:1079;proof.height=full===canvas?990:1337;
 proof.getContext('2d').drawImage(full,0,0,proof.width,proof.height);
 return [full.toDataURL('image/webp',.9),proof.toDataURL('image/webp',.88)].map(v=>v.split(',')[1]);
}
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM||'/usr/bin/chromium',args:['--no-sandbox']});
 try{
  const page=await browser.newPage();
  for(let name of (process.argv.length>2?process.argv.slice(2):['peaks','airmail','writing','writing-tall'])){
   const data=await page.evaluate(draw,name);
   data.forEach((image,i)=>fs.writeFileSync(dir+name+(i?'-small':'')+'.webp',Buffer.from(image,'base64')))
  }
 }finally{await browser.close()}
})()
