// A twisted herbarium, projected behind the original photographs. Build in local
// cylindrical coordinates once. The same phase drives the film and the flowers.
function herbarium() {
  let seed=20151215;
  const rand=()=> (seed=Math.imul(48271,seed)>>>0)/4294967296;
  const points=[], tau=Math.PI*2;
  const ink=[[.42,.76,1.0],[.2,.93,.82],[.85,.38,.97],[1,.45,.49],[1,.86,.48],[.43,.38,1]];
  const point=(x,y,z,color,size,alpha)=>points.push(x,y,z,...color,size,alpha);
  const {sin,cos,pow}=Math;
  // Each blossom has its own axis, folded lobes and a trail of pollen.
  for(let j=0;j<48;j++){
    const y=(j/47-.5)*2.6, a=2.6*y+Math.PI*(j%2)+rand()*.55;
    const r=.25+rand()*.39, x=cos(a)*r,z=sin(a)*r;
    const length=.14+rand()*.36, tilt=rand()*tau;
    const color=ink[[0,2,5,2,3,4,1,0,5,3,2,0][Math.floor(j/4)]];
    const petals=5+Math.floor(rand()*6);
    for(let i=0;i<petals;i++){
      const theta=i*tau/petals+rand()*.24, l=length*(.62+rand()*.46);
      const rise=rand()*.6-.23;
      for(let k=0;k<110;k++){
        const t=k%5===0 ? 1 : rand(), edge=rand()*2-1;
        const spread=sin(t*2.2)*edge;
        const u=l*(t-.17*spread*spread);
        const v=l*spread*.47;
        const w=l*(.34*sin(t*3.7)+rise*t+.24*spread*spread+.02*sin(16*edge));
        const X=u*cos(theta)-v*sin(theta), Y=v*cos(theta)+u*sin(theta);
        point(x+X,y+Y*cos(tilt)-w*sin(tilt),z+Y*sin(tilt)+w*cos(tilt),color,
          .8+rand()*2.6,k%5===0?.61:.18+rand()*.28);
      }
    }
    for(let i=0;i<150;i++){
      const l=length*rand(), v=rand()*tau;
      point(x+sin(v)*l,y+cos(v)*l,z+l,ink[4],rand()*2+.6,.36*rand());
    }
  }
  for(let i=0;i<17000;i++){
    const t=rand()*2.5-1.25, a=7.8*t+(i%2)*Math.PI+rand()*.34;
    const r=.32+sin(t*7)*.11+pow(rand(),5)*.5;
    point(sin(a)*r,t,cos(a)*r,i%4===0?ink[4]:ink[0],.58+rand()*2,rand()*.65);
  }
  return new Float32Array(points);
}

const vertex=`
attribute vec3 pos;
attribute vec3 tint;
attribute vec2 grain;
uniform vec4 view;
uniform vec2 spin;
varying vec4 beam;
void main(){
  float phase=spin.x+sin(pos.y*5.+spin.y)*.12;
  vec3 p=pos;
  p.xz=mat2(cos(phase),sin(phase),-sin(phase),cos(phase))*pos.xz;
  float z=p.z*.5+.5;
  float flare=pow(max(0.,sin(pos.x*38.+pos.y*20.+spin.y*1.8)),10.);
  p.x+=.19*sin(pos.y*3.05+spin.y*.47);
  gl_Position=vec4(p.x*(.72+z*.36)*view.x,p.y*view.y,0.,1.);
  float size=grain.x+flare*1.7;
  gl_PointSize=max(1.,view.z*size*(.72+z*.54));
  beam=vec4(tint,grain.y*(.2+z*z*.68+flare*.27)*view.w);
}`;
const fragment=`
precision mediump float;
varying vec4 beam;
void main(){
  vec2 st=gl_PointCoord*2.-1.;
  float falloff=max(0.,1.-dot(st,st));
  gl_FragColor=vec4(beam.rgb,beam.a*falloff*falloff);
}`;

// Thin iridescent film travelling up the central axis. The folded edge has a
// different pitch from the face, so its highlight narrows as it turns away.
const ribbonVertex=`
attribute vec3 pos;
attribute vec3 tint;
attribute vec2 grain;
uniform vec4 view;
uniform vec2 spin;
varying vec4 beam;
void main(){
  float y=pos.x, v=pos.y;
  float angle=y*8.9+pos.z+spin.x+sin(y*3.8+spin.y*.5)*.62;
  float radius=.34+sin(y*6.2+spin.y*.5)*.11+.086*sin(3.14*v);
  float fold=sin(y*14.+spin.x+pos.z);
  float t=angle+v*(.32+.52*fold);
  float z=sin(t)*.5+.5;
  float x=radius*cos(t)+.19*sin(y*3.05+spin.y*.47);
  gl_Position=vec4(x*view.x,(y+(v-.5)*.13*fold)*view.y,0.,1.);
  float streak=.76*pow(abs(v*2.-1.),18.)+.35*pow(max(0.,cos(v*22.+t)),6.);
  vec3 ink=mix(tint,vec3(.96,.92,.89),streak*.78);
  beam=vec4(ink,grain.x*(.09+streak)*(.34+.66*z));
}`;
const ribbonFragment=`
precision mediump float;
varying vec4 beam;
void main(){gl_FragColor=beam;}`;
function film(){
  const data=[], N=128, M=12;
  const palette=[[.36,.84,1],[.66,.32,1],[1,.36,.58],[.26,.83,.86]];
  for(let r=0;r<palette.length;r++){
    for(let j=0;j<M;j++){
      for(let k=0;k<=N;k++){
        for(const col of [j,j+1]){
          // Degenerate end vertices allow a single draw call for all four strips.
          if(k===0 && col===j && data.length)data.push(...data.slice(-8));
          data.push(k/N*2.45-1.225,col/M,r*1.59,...palette[r],r%2?.67:.86,0);
          if(k===0 && col===j && data.length>8)data.push(...data.slice(-8));
        }
      }
    }
  }
  return new Float32Array(data);
}

export function illuminate(canvas) {
  const points=herbarium();
  const gl=canvas.getContext('webgl',{alpha:true,antialias:false,depth:false,preserveDrawingBuffer:false});
  if(!gl){
    // A single, non-animated projection if the browser has no available GPU context.
    const c=canvas.getContext('2d');
    if(!c) return null;
    canvas.width=1000;canvas.height=1350;
    c.globalCompositeOperation='lighter';
    for(let i=0;i<points.length;i+=8){
      c.fillStyle='rgba('+Array.from(points.subarray(i+3,i+6),v=>Math.round(v*255)).join(',')+','+points[i+7]*.52+')';
      c.fillRect(500+points[i]*460,675+points[i+1]*600,points[i+6],points[i+6]);
    }
    return null;
  }
  function layer(vert,frag,data){
    const program=gl.createProgram();
    for(const [source,type] of [[vert,gl.VERTEX_SHADER],[frag,gl.FRAGMENT_SHADER]]){
      const shader=gl.createShader(type);
      gl.shaderSource(shader,source);gl.compileShader(shader);
      gl.attachShader(program,shader);gl.deleteShader(shader);
    }
    gl.linkProgram(program);
    if(!gl.getProgramParameter(program,gl.LINK_STATUS)) {
      gl.deleteProgram(program);
      return null;
    }

    const buffer=gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER,buffer);gl.bufferData(gl.ARRAY_BUFFER,data,gl.STATIC_DRAW);
    const view=gl.getUniformLocation(program,'view'),spin=gl.getUniformLocation(program,'spin');
    const attrs=[['pos',3,0],['tint',3,3],['grain',2,6]].map(([name,len,start])=>
      [gl.getAttribLocation(program,name),len,start]);
    return {
      bind(angle,time,projection){
        gl.useProgram(program);
        gl.bindBuffer(gl.ARRAY_BUFFER,buffer);
        for(const [index,len,start] of attrs){
          gl.enableVertexAttribArray(index);gl.vertexAttribPointer(index,len,gl.FLOAT,false,32,start*4);
        }
        gl.uniform4fv(view,projection);
        gl.uniform2f(spin,angle*.93+time*.095,time);
      },
      release(){gl.deleteBuffer(buffer);gl.deleteProgram(program);}
    };
  }
  const bands=film();
  const silk=layer(ribbonVertex,ribbonFragment,bands);
  const dust=layer(vertex,fragment,points);
  if(!dust && !silk)return null;
  gl.enable(gl.BLEND);gl.blendFuncSeparate(gl.SRC_ALPHA,gl.ONE,gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
  let projection;
  return {
    resize(){
      const w=canvas.clientWidth,h=canvas.clientHeight;
      const ratio=Math.min(devicePixelRatio||1,2,1850/Math.max(w,h,1));
      canvas.width=Math.max(1,Math.round(w*ratio));canvas.height=Math.max(1,Math.round(h*ratio));
      gl.viewport(0,0,canvas.width,canvas.height);
      projection=new Float32Array([Math.min(1.27,h/Math.max(w,1)*1.03),.93,ratio*Math.min(1.85,w/480),1.38]);
    },
    draw(turn,time){
      gl.clear(gl.COLOR_BUFFER_BIT);
      if(silk){
        silk.bind(turn,time,projection);
        gl.drawArrays(gl.TRIANGLE_STRIP,0,bands.length/8);
      }
      if(dust){
        dust.bind(turn,time,projection);
        gl.drawArrays(gl.POINTS,0,points.length/8);
      }
    },
    dispose(){
      dust?.release();silk?.release();
      canvas.width=canvas.height=1;
    }
  };
}
