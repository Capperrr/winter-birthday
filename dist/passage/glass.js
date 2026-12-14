import * as T from '../assets/vendor/three/three.module.min.js';
export function optics(host,context){
  const renderer = new T.WebGLRenderer({canvas:context.canvas,context,alpha:true,antialias:true,powerPreference:'low-power',premultipliedAlpha:true});
  renderer.setClearColor(0,0);
  const scene = new T.Scene(),camera = new T.PerspectiveCamera(42,1,.03,80);
  camera.position.z=8;
  const worldH=16*Math.tan(21*Math.PI/180);
  const add=(object,parent=scene)=>{parent.add(object);return object};
  const glass=add(new T.Group()),cascade=add(new T.Group()),field=add(new T.Group());
  let seed=12152001; const rnd=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  const photo=new T.TextureLoader().load('grove.webp');
  photo.wrapS=T.MirroredRepeatWrapping;
  photo.wrapT=T.MirroredRepeatWrapping;
  const shared={uEnv:{value:photo},time:{value:0},reveal:{value:0},opening:{value:0},dim:{value:1}};
  const material=(opacity,cool,side=T.FrontSide)=>new T.ShaderMaterial({
    uniforms:{...shared,opacity:{value:opacity},cool:{value:cool}},side,transparent:true,depthWrite:true,
    vertexShader:`
      varying vec3 vN,vV,vP;
      void main(){
       vec4 pos=vec4(position,1.);
       vec3 norm=normal;
       #ifdef USE_INSTANCING
       pos=instanceMatrix*pos;
       norm=normalize(mat3(instanceMatrix)*norm);
       #endif
       vec4 p=modelViewMatrix*pos;
       vN=normalize(normalMatrix*norm); vV=-p.xyz; vP=position;
       gl_Position=projectionMatrix*p;
      }`,
    fragmentShader:`
      varying vec3 vN,vV,vP;
      uniform sampler2D uEnv; uniform float time,reveal,opening,opacity,cool,dim;
      float ss(float x,float width){return exp(-abs(x)*width);}
      vec3 pearl(vec3 r,float n){
        float theta=atan(r.x,r.z);
        float a=r.y+.26*r.x+.04*sin(5.*theta+time*.45);
        float b=r.x-.25*r.z;
        vec3 color=vec3(.018,.026,.048);
        color+=vec3(.48,.45,.59)*smoothstep(.23,.54,a)*(1.-smoothstep(.61,.89,a));
        color+=vec3(1.,.88,.62)*ss(a-.61,16.);
        color+=vec3(.73,1.,.94)*ss(b+.62,14.);
        color+=vec3(1.,.64,.46)*ss(b-.27,58.);
        color+=vec3(1.,.97,.82)*ss(a+.62,65.)*1.8;
        color+=vec3(.36,.23,.64)*ss(a+.22,6.);
        color+=vec3(.77,.94,1.)*ss(r.x+r.y*.46-.91,85.);
        color+=vec3(.66,.31,.22)*ss(r.x-.59,8.)*max(0.,-r.z);
        vec2 uv=vec2(theta*.3183+.5,.5+r.y*.58);
        color+=texture2D(uEnv,uv).rgb*vec3(.41,.44,.51);
        return color;
      }
      void main(){
        vec3 N=normalize(vN),V=normalize(vV);
        if(dot(N,V)<0.)N=-N;
        float n=max(0.,dot(V,N)),f=pow(1.-n,2.);
        vec3 r=reflect(-V,N);
        vec3 refr=refract(-V,N,.68);
        vec3 base=pearl(r,n);
        vec3 inside=pearl(refr*vec3(-1.,1.,-1.),n);
        vec3 spec=.57+.43*cos(vec3(.0,2.25,4.45)+n*11.+vP.y*2.+r.z*3.+.2*time);
        vec3 c=base*(.48+f*1.1)+inside*.34;
        c+=spec*(.09+.32*f+.18*cool);
        c+=vec3(.90,.81,.59)*pow(1.-n,6.)*.93;
        c*=mix(vec3(1.08,.99,.85),vec3(.87,.95,1.2),cool);
        c+=vec3(.08,.025,.04)*sin(2.*vP.y+time*.32);
        float a=opacity*(.59+f*.39+.22*min(1.,length(base)));
        gl_FragColor=vec4(c*dim,a);
      }`
  });
  const clear=material(1,.26), quartz=material(.93,.82,T.DoubleSide),frost=material(.82,.45,T.DoubleSide);
  function cutRing(radius,outer,depth){
    const shape=new T.Shape();
    shape.absarc(0,0,outer,0,2*Math.PI,false);
    const hole=new T.Path();hole.absarc(0,0,radius,0,2*Math.PI,true);shape.holes.push(hole);
    const geometry=new T.ExtrudeGeometry(shape,{depth,bevelSize:.024,bevelThickness:.027,bevelSegments:4,curveSegments:112});
    geometry.center();return geometry
  }
  const rim=add(new T.Mesh(cutRing(1.38,1.485,.14),clear),glass);
  const glint=add(new T.Mesh(new T.TorusGeometry(1.335,.011,8,176),quartz),glass);
  const emblem=add(new T.Group(),glass);
  const path=new T.Shape(),points=[[-.98,.52],[-.71,.52],[-.41,-.29],[-.16,.35],[.024,.35],[.31,-.29],[.62,.52],[.92,.52],[.50,-.55],[.23,-.55],[-.068,.076],[-.32,-.55],[-.56,-.55]];
  points.forEach(([x,y],i)=>i?path.lineTo(x,y):path.moveTo(x,y));path.closePath();
  const Wgeom=new T.ExtrudeGeometry(path,{depth:.21,bevelThickness:.052,bevelSize:.047,bevelSegments:3});Wgeom.center();
  add(new T.Mesh(Wgeom,clear),emblem);
  const shards=new T.IcosahedronGeometry(1,0);
  // Faceted helices, with a cut edge on each turn.
  function spiral(offset,scale,width,turn,material){
    const vs=[],idx=[],uv=[];
    for(let i=0;i<=246;i++){
      let y=i/246*9-4.5,a=turn*y+offset+.35*Math.sin(y*2.2);
      let r=scale*(.88+.18*Math.cos(y*3.3)+.08*Math.sin(6*y+offset));
      for(let j=0;j<5;j++){
        const b=j*Math.PI*.5+.46+y;
        const radius=r+width*Math.cos(b)*(.88+.25*Math.sin(y*4.5));
        vs.push(radius*Math.cos(a),y+width*.55*Math.sin(b),radius*Math.sin(a));
        uv.push(j/4,i/246);
        if(i&&j){let n=i*5+j;idx.push(n-6,n-5,n,n-6,n,n-1)}
      }
    }
    let g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(vs,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(idx);g.computeVertexNormals();
    return add(new T.Mesh(g,material),cascade);
  }
  spiral(1,.46,.18,3.7,quartz);spiral(3.5,.37,.15,3.75,clear);spiral(0,.62,.052,3.62,frost);spiral(4,.73,.024,3.39,frost);
  const chips=add(new T.InstancedMesh(shards,quartz,270),cascade),dummy=new T.Object3D();
  for(let i=0;i<270;i++){
    const y=8*rnd()-4,a=4.5*y+5*rnd(),r=.16+Math.pow(rnd(),2)*.96,sz=.023+rnd()**3*.14;
    dummy.position.set(r*Math.sin(a),y,r*Math.cos(a));dummy.rotation.set(rnd()*2,a,rnd()*1.3-.65);
    dummy.scale.set(sz*1.7,sz*.65,sz);dummy.updateMatrix();chips.setMatrixAt(i,dummy.matrix);
  }
  const count=innerWidth<650?13800:24800;
  const pos=[],col=[],info=[],palette=['#ffd999','#a1e8ff','#efe9ba','#e88098','#6da8f7','#d885e6','#8cf0b1','#ffb57b','#c0ccff'].map(c=>new T.Color(c));
  for(let i=0;i<count;i++){
    let y=rnd()*8-4,a=rnd()*6.283,rad,nd=rnd(),k=i/count;
    let bright=rnd()**3,size=1+bright*2.1,tint;
    if(k<.18){
      rad=(.35+nd**1.4*6.0);tint=palette[Math.floor(rnd()*3)];
      if(i%72===0)size=7+rnd()*9;
    }else{
      const band=Math.floor(rnd()*5);
      y=rnd()*9-4.5;
      a=y*1.59+band*1.257+Math.sin(y*3+band)*.4;
      let drift=(.04+.56*Math.pow(.5+.5*Math.sin(2.63*y+band*4),2))*Math.pow(rnd(),.55);
      const wiggle=nd*6.28;
      rad=.93+.47*Math.sin(3*y+band*2.1)+drift*Math.sin(wiggle)+Math.sin(12*y+band)*.055;
      a+=drift*Math.cos(wiggle);
      tint=palette[3+((band+Math.floor(y+5))%6)];
    }
    pos.push(rad*Math.cos(a),y,rad*Math.sin(a));
    col.push(tint.r,tint.g,tint.b);info.push(size,rnd()*6.28,k);
  }
  const g=new T.BufferGeometry();
  for(const [name,v] of Object.entries({position:pos,tint:col,info}))g.setAttribute(name,new T.Float32BufferAttribute(v,3));
  const sparks=add(new T.Points(g,new T.ShaderMaterial({
   uniforms:{...shared,dpr:{value:1}},transparent:true,blending:T.AdditiveBlending,depthWrite:false,
   vertexShader:`
    uniform float time,reveal,dpr,opening;attribute vec3 tint,info;varying vec3 col;varying float alpha;
    void main(){
      float f=step(.18,info.z),s=time*(.16+info.y*.009);
      vec3 p=position;float a=sin(p.y*2.+s)*.23+time*(.045+.06*f)+reveal*1.8;
      p.xz=mat2(cos(a),sin(a),-sin(a),cos(a))*p.xz;
      p.y+=.09*sin(info.y+time*.33);
      p.x+=.066*sin(p.y*5.+p.z*2.+time*.39+info.y*.32);
      p.z+=.10*cos(info.y+s);
      p.xz*=mix(.40+opening*1.45,1.,mix(1.,reveal,f));
      vec4 view=modelViewMatrix*vec4(p,1.);
      gl_Position=projectionMatrix*view;
      gl_PointSize=clamp(dpr*(info.x+.5)*8./(-view.z),1.,dpr*18.);
      col=mix(vec3(1.,.78,.38),tint,mix(.2,1.,reveal));
      float flick=.59+.41*sin(info.y*3.+time*.94);
      alpha=(.31+.72*flick)*mix(1.,max(reveal,.23*(1.-opening)),f);
      alpha*=mix(1.1,.15,step(6.,info.x));
    }`,
   fragmentShader:`
     varying vec3 col;varying float alpha;
     void main(){float r=distance(gl_PointCoord,vec2(.5))*2.;if(r>1.)discard;gl_FragColor=vec4(col,(pow(1.-r,1.45)+.22*(1.-r))*alpha);}
   `
  })),field);
  function resize(){
    let w=innerWidth,h=innerHeight,pr=Math.min(devicePixelRatio||1,1.7,Math.sqrt(2050000/(w*h)));
    renderer.setPixelRatio(pr);renderer.setSize(w,h,false);
    camera.aspect=w/h;camera.updateProjectionMatrix();
    sparks.material.uniforms.dpr.value=Math.max(1,pr);
  }
  resize();addEventListener('resize',resize);
  renderer.render(scene,camera);host.replaceChildren(renderer.domElement);
  renderer.domElement.addEventListener('webglcontextlost',e=>{e.preventDefault();host.dispatchEvent(new Event('fallback'))});
  return ({clock,t,fade,album,x,y,turn})=>{
    const ratio=camera.aspect,vertical=ratio<=1,port=Math.min(1,ratio/.92);
    shared.time.value=clock;shared.reveal.value=album;shared.opening.value=fade;
    glass.visible=album<.995 && fade>.01;
    const centre=vertical?.069*worldH*ratio:.04*worldH*ratio;
    glass.position.set(centre*(1-album)+x*.06,(vertical?-.22:.035)*(1-album)+.07*Math.sin(clock*1.35)-album*.33,0);
    let sz=(vertical?.88*port:Math.min(1.12,ratio*.68))*(1-.72*album)*(.16+.84*fade);
    glass.scale.setScalar(sz);
    glass.rotation.set(.16+.17*Math.sin(clock*.85)-y*.14,-.52-(1-fade)*1.29+.41*Math.sin((clock-3.51)*2.45)+x*.25+album*3.6,.055-.14*Math.sin(clock*.73)+album*.93);
    glint.rotation.y=.18*Math.cos(clock);
    emblem.rotation.set(.17*Math.cos(clock*1.5),-.06+Math.cos(clock*1.44)*.25+album*4,.08);
    cascade.visible=album>.004;
    cascade.scale.set((.3+.85*album)*port,album*1.27,(.3+.85*album)*port);
    cascade.rotation.set(.04+y*.04,clock*.22+3*album+turn*1.08,.1*Math.sin(clock*.36)+.08);
    cascade.position.x=x*.075;
    field.rotation.y=turn*.45;field.position.set(x*.16,y*.1,-.4);
    field.scale.x=field.scale.z=1+.55*album;
    renderer.render(scene,camera);
  };
}
