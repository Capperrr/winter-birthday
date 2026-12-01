/* The atlas's original spherical projection, texture and raking light, rendered on the GPU. */
export async function createGlobeRenderer(canvas, source) {
  const image = new Image();
  image.decoding = "async";
  image.src = source;
  await image.decode();
  const gl = canvas.getContext("webgl", {
    alpha: true,
    antialias: true,
    powerPreference: "low-power",
    preserveDrawingBuffer: false,
  });
  let frameCount = 0;
  let disposed = false;
  let lost = false;
  let draw;
  let release = () => {};
  const sphereRadius = 0.405;
  const quality = { engine: gl ? "webgl" : "canvas", dpr: 1, pixels: [0, 0] };

  function resize() {
    const rect = canvas.getBoundingClientRect();
    if (!rect.width) return;
    const ratio = Math.min(devicePixelRatio || 1, 2, 1800 / rect.width);
    const size = Math.max(2, Math.round(rect.width * ratio));
    if (canvas.width !== size) canvas.width = canvas.height = size;
    quality.dpr = ratio;
    quality.pixels = [size, size];
    gl?.viewport(0, 0, size, size);
  }
  function initGPU() {
    const vertex = `attribute vec2 aPosition; varying vec2 vUv;
      void main(){ vUv=aPosition*.5+.5; gl_Position=vec4(aPosition,0.,1.); }`;
    const fragment = `precision highp float;
      varying vec2 vUv; uniform sampler2D uMap; uniform vec3 uCamera; uniform float uSize;
      void main(){
        vec2 p=(vUv-.5)/(.405*uCamera.z); float r2=dot(p,p);
        if(r2>=1.){gl_FragColor=vec4(0.);return;}
        float z=sqrt(1.-r2),cl=cos(uCamera.y),sl=sin(uCamera.y);
        float lat=asin(clamp(p.y*cl+z*sl,-1.,1.));
        float lon=uCamera.x+atan(p.x,z*cl-p.y*sl);
        vec2 uv=vec2(fract(.5+lon/6.28318530718),.5-lat/3.14159265359);
        vec3 rgb=texture2D(uMap,uv).rgb;
        float light=.48+.70*max(0.,dot(vec3(-.38,.44,.81),vec3(p,z)));
        float rim=pow(1.-z,3.)*13./255.;
        float edge=smoothstep(0.,2.5/uSize,1.-r2);
        gl_FragColor=vec4(clamp(rgb*light+rim*vec3(.55,.95,1.8),0.,1.),edge);
      }`;
    function shader(type, source) {
      const item = gl.createShader(type);
      gl.shaderSource(item, source);
      gl.compileShader(item);
      if (!gl.getShaderParameter(item, gl.COMPILE_STATUS))
        throw new Error(gl.getShaderInfoLog(item));
      return item;
    }
    const vs = shader(gl.VERTEX_SHADER, vertex),
      fs = shader(gl.FRAGMENT_SHADER, fragment);
    const program = gl.createProgram();
    gl.attachShader(program, vs);
    gl.attachShader(program, fs);
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS))
      throw new Error(gl.getProgramInfoLog(program));
    const buffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(
      gl.ARRAY_BUFFER,
      new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]),
      gl.STATIC_DRAW,
    );
    const texture = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image);
    const a = gl.getAttribLocation(program, "aPosition");
    const camera = gl.getUniformLocation(program, "uCamera"),
      size = gl.getUniformLocation(program, "uSize");
    draw = ({ lon, lat, zoom }) => {
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.useProgram(program);
      gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
      gl.enableVertexAttribArray(a);
      gl.vertexAttribPointer(a, 2, gl.FLOAT, false, 0, 0);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, texture);
      gl.uniform3f(camera, lon, lat, zoom);
      gl.uniform1f(size, canvas.width);
      gl.drawArrays(gl.TRIANGLES, 0, 6);
    };
    release = () => {
      gl.deleteBuffer(buffer);
      gl.deleteTexture(texture);
      gl.deleteProgram(program);
      gl.deleteShader(vs);
      gl.deleteShader(fs);
    };
  }
  function initCPU() {
    const context = canvas.getContext("2d");
    if (!context) throw new Error("The globe renderer is unavailable");
    const pixels = document.createElement("canvas");
    pixels.width = image.width;
    pixels.height = image.height;
    const sample = pixels.getContext("2d", { willReadFrequently: true });
    sample.drawImage(image, 0, 0);
    const texture = sample.getImageData(0, 0, image.width, image.height).data;
    const off = document.createElement("canvas");
    off.width = off.height = 320;
    const ox = off.getContext("2d");
    const S = off.width;
    const frame = ox.createImageData(S, S);
    draw = ({ lon, lat, zoom }) => {
      const d = frame.data,
        cl = Math.cos(lat),
        sl = Math.sin(lat),
        r = sphereRadius * zoom * S;
      d.fill(0);
      for (let y = 0; y < S; y++)
        for (let x = 0; x < S; x++) {
          const a = (x - S / 2) / r,
            b = (S / 2 - y) / r,
            r2 = a * a + b * b;
          if (r2 >= 1) continue;
          const z = Math.sqrt(1 - r2),
            phi = Math.asin(Math.max(-1, Math.min(1, b * cl + z * sl)));
          const lambda = lon + Math.atan2(a, z * cl - b * sl),
            u = (((0.5 + lambda / (2 * Math.PI)) % 1) + 1) % 1,
            v = 0.5 - phi / Math.PI;
          const ti =
            (Math.min(
              image.height - 1,
              Math.max(0, Math.floor(v * image.height)),
            ) *
              image.width +
              Math.floor(u * image.width)) *
            4;
          const di = (y * S + x) * 4,
            rim = Math.pow(1 - z, 3) * 13,
            light = 0.48 + 0.7 * Math.max(0, -0.38 * a + 0.44 * b + 0.81 * z);
          d[di] = texture[ti] * light + rim * 0.55;
          d[di + 1] = texture[ti + 1] * light + rim * 0.95;
          d[di + 2] = texture[ti + 2] * light + rim * 1.8;
          d[di + 3] = 255;
        }
      ox.putImageData(frame, 0, 0);
      context.clearRect(0, 0, canvas.width, canvas.height);
      context.drawImage(off, 0, 0, canvas.width, canvas.height);
    };
  }
  if (gl) initGPU();
  else initCPU();
  const onLost = (event) => {
    event.preventDefault();
    lost = true;
    canvas.dataset.renderer = "recovering";
  };
  const onRestore = () => {
    if (disposed) return;
    lost = false;
    initGPU();
    canvas.dataset.renderer = quality.engine;
    canvas.dispatchEvent(new Event("atlas-render-ready"));
  };
  canvas.addEventListener("webglcontextlost", onLost);
  canvas.addEventListener("webglcontextrestored", onRestore);
  canvas.dataset.renderer = quality.engine;
  resize();
  return {
    resize,
    render(state) {
      if (disposed || lost) return;
      draw(state);
      frameCount++;
    },
    diagnostics() {
      return {
        ...quality,
        frames: frameCount,
        lost,
        texture: [image.width, image.height],
      };
    },
    dispose() {
      disposed = true;
      release();
      canvas.removeEventListener("webglcontextlost", onLost);
      canvas.removeEventListener("webglcontextrestored", onRestore);
    },
  };
}
