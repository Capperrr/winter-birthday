/* Living scenes own the room. Story scripts own controls, photos and progress. */
(() => {
  'use strict';
  const shell = document.getElementById('main');
  const cosmos = document.getElementById('winter-cosmos-dialog');
  const cosmosRoot = document.getElementById('cosmos-root');
  const about = document.getElementById('panel-about');
  const journey = document.getElementById('journey-page');
  const portrait = matchMedia('(orientation: portrait)');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  if (!shell || !cosmos || !cosmosRoot) return;

  const asset = path => `assets/winter-v2/${path}.webp`;
  const layered = (folder, tone, focus = '50% 50%') => ({
    tone, focus, fallback: asset(`${folder}/still`),
    planes: [
      ['distance',asset(`${folder}/far`),.15],
      ['room',asset(`${folder}/middle`),.4],
      ['foreground',asset(`${folder}/near`),.8]
    ]
  });
  const illustrated = (name,focus) => ({
    tone:'paper', focus, fallback:'assets/folio/'+name+'-small.webp',
    planes:[['distance','assets/folio/'+name+'.webp',.48]]
  });
  const scenes = {
    about: illustrated('peaks','37% 50%'),
    notes: { tone:'paper', focus:'50% 35%', fallback:'assets/about-botanical.webp', planes:[['distance','assets/about-botanical.webp',.1]] },
    envelope: illustrated('airmail','65% 50%'),
    unlock: layered('unlock','paper'),
    cake: { tone:'midnight', local:true, fallback:'assets/cinematic-cake-empty.webp', planes:[] },
    letter: layered('lake','dusk','23% 48%'),
    afterword: { tone:'paper', focus:'18% 50%', fallback:'assets/home/bay-original.jpeg', planes:[['distance','assets/home/bay-original.jpeg',.13]] },
    finale: layered('childhood','dusk','50% 46%'),
    universe: layered('cosmos','midnight','56% 45%'),
    starlight: { tone:'midnight', local:true, planes:[] },
    'private-letter': {tone:'dusk', local:true, fallback:'assets/letters/twilight.webp', planes:[]},
    gallery: layered('cosmos','midnight','56% 45%'),
    creator: layered('studio','midnight','50% 48%'),
    closing: layered('closing','dusk','50% 47%')
  };
  const stops = ['dazhou','school','chongqing','southampton','together'];
  for (const stop of stops) {
    scenes[`journey-${stop}`] = {
      tone:'paper', travel:true, focus:'38% 50%',
      fallback:`assets/scenes/journey-${stop}-far.webp`,
      planes:[['distance',`assets/scenes/journey-${stop}-far.webp`,.12],
              ['foreground',`assets/scenes/journey-${stop}-near.webp`,.44]]
    };
  }

  function host(parent, cls) {
    const node = document.createElement('div');
    node.className = `film-viewport ${cls}`;
    node.setAttribute('aria-hidden','true');
    parent.prepend(node);
    return node;
  }
  const ground = host(shell,'film-ground');
  const sky = host(cosmosRoot,'film-skybox');
  let active = null, incoming = null, sequence = 0, stage = 'cosmos-intro';
  let sceneKey = '', requested = '', journeyVisible = false, frozen = false;
  let frame = 0, lastFrame = 0, position = [0,0], target = [0,0];
  const retirees = new Map();

  const quiet = () => reduced.matches || shell.dataset.motion === 'off';
  function currentKey() {
    if (cosmos.open) return ({'cosmos-blessings':'starlight','cosmos-gallery':'gallery','cosmos-creator':'creator','cosmos-closing':'closing'})[stage] || 'universe';
    if (shell.dataset.page === 'home') return 'home';
    if (shell.dataset.page === 'private-letter') return 'private-letter';
    if (shell.dataset.page === 'about') {
      if (about.dataset.aboutMode === 'intro') return 'about';
      return journeyVisible ? `journey-${stops[Number(journey.dataset.stop) || 0]}` : 'notes';
    }
    return ['greeting','envelope','untying','opening'].includes(shell.dataset.destination)
      ? 'envelope' : shell.dataset.destination;
  }
  function routeKey(route) {
    if (route === 'about') return 'about';
    if (route === 'journey') return `journey-${stops[Number(journey.dataset.stop) || 0]}`;
    return route === 'destination' ? 'envelope' : route;
  }
  function publish(key, quality, error = '') {
    const owner = cosmos.open ? cosmosRoot : shell;
    owner.dataset.filmScene = key;
    owner.dataset.filmMode = 'living';
    owner.dataset.filmTone = scenes[key]?.tone || 'midnight';
    owner.dataset.filmReady = key;
    owner.dataset.filmQuality = quality;
    if (error) owner.dataset.filmError = error;
    else delete owner.dataset.filmError;
    sceneKey = key;
    document.dispatchEvent(new CustomEvent('winter:scene-ready',{detail:{key,quality}}));
  }
  function retire(node) {
    if (!node?.isConnected || retirees.has(node)) return;
    node.dataset.exposure = 'out';
    const timer = setTimeout(() => {node.remove();retirees.delete(node);},1050);
    retirees.set(node,timer);
  }
  function texture(frame, role, source, pan) {
    const plane = document.createElement('div');
    plane.className = 'film-plane';
    plane.dataset.role = role;
    plane.dataset.pan = String(pan);
    const image = new Image();
    image.className = 'film-texture';
    image.alt = '';
    image.decoding = 'async';
    image.draggable = false;
    image.src = source;
    plane.append(image);
    frame.append(plane);
    return image.decode().then(() => true).catch(() => {plane.remove();return false;});
  }
  // Keep at most one decoded, detached shot. Warming a destination must
  // never publish its palette or cover the page that still owns the controls.
  let prepared=null;
  function compose(key,config) {
    const node=document.createElement('div');
    node.className='film-shot';
    const still=quiet();
    Object.assign(node.dataset,{shot:key,exposure:'loading',travel:String(!!config.travel),quality:still?'still':'layered'});
    node.style.setProperty('--photo-focus',config.focus);
    const print = config.portrait && portrait.matches ? illustrated(config.portrait,config.focus) : config;
    const planes=still?[['distance',print.fallback,0]]:print.planes;
    const ready=Promise.all(planes.map(p=>texture(node,...p)));
    return {node,ready,still,key,fallback:print.fallback};
  }
  function prepare(route) {
    const key=routeKey(route),config=scenes[key];
    prepared=config&&!config.local&&key!==requested ? compose(key,config) : null;
    return prepared?.ready || Promise.resolve();
  }
  function flushPrevious(surface) {
    for(const node of surface.querySelectorAll('.film-shot')) {
      clearTimeout(retirees.get(node));
      retirees.delete(node);
      node.remove();
    }
  }
  async function setScene(key) {
    if (key === requested) return incoming;
    incoming=null;
    requested = key;
    const request = ++sequence;
    const config = scenes[key];
    const surface = cosmos.open ? sky : ground;
    const owner = cosmos.open ? cosmosRoot : shell;
    const light = config?.tone==='paper';
    const changedTone = (owner.dataset.filmTone === 'paper')!==light;
    if (changedTone || quiet()) flushPrevious(surface);
    if (config) owner.dataset.filmTone=config.tone;
    if (key === 'home') {
      retire(active?.node);
      active = null;
      delete shell.dataset.filmReady;
      shell.dataset.filmScene = 'home';
      delete shell.dataset.filmTone;
      sceneKey = key;
      freeze();
      return true;
    }
    if (!config) return false;
    if (config.local) {
      retire(active?.node);
      active = null;
      publish(key,'scene-plane');
      freeze();
      return true;
    }
    const shot = prepared?.key===key && prepared.still===quiet() ? prepared : compose(key,config);
    prepared=null;
    const {node,ready,still}=shot;
    surface.querySelectorAll('[data-exposure="loading"]').forEach(n => n.remove());
    surface.append(node);
    incoming = (async () => {
      const loaded = await ready;
      if (request !== sequence) {node.remove();return false;}
      let quality = still ? 'still' : 'layered';
      let error = loaded.some(ok => !ok) ? 'Optional scene layer unavailable' : '';
      if (!loaded[0]) {
        node.replaceChildren();
        const recovered = await texture(node,'distance',shot.fallback,0);
        if (request !== sequence) {node.remove();return false;}
        if (!recovered) {
          node.remove();
          requested = '';
          const owner = cosmos.open ? cosmosRoot : shell;
          retire(active?.node);
          active = null;
          owner.dataset.filmScene = key;
          owner.dataset.filmTone = config.tone;
          owner.dataset.filmError = `Scene ${key} could not load; original background retained`;
          delete owner.dataset.filmReady;
          return false;
        }
        quality = 'fallback';
        error = 'Layered scene unavailable; full-resolution still loaded';
      }
      const air = document.createElement('div');
      air.className = config.tone === 'paper' ? 'film-window-light' : 'film-air-light';
      node.append(air);
      const shade = document.createElement('div');
      shade.className = 'film-reading-light';
      node.append(shade);
      const previous = active?.node;
      target = [0,0];position = [0,0];
      active = {node,key,planes:[...node.querySelectorAll('.film-plane')]};
      publish(key,quality,error);
      // A tone change must have the right light on the very first frame.
      const expose = () => {
        if (request !== sequence) return;
        node.dataset.exposure = 'in';
        retire(previous);
        for (const stale of surface.querySelectorAll('.film-shot')) {
          if (stale !== node) retire(stale);
        }
        freeze();
      };
      if(changedTone || quiet() || !previous) {
        node.style.transition='none';
        expose();
        requestAnimationFrame(()=>node.style.removeProperty('transition'));
      } else requestAnimationFrame(expose);
      return true;
    })();
    return incoming;
  }

  function project() {
    frame = 0;
    if (!active || frozen || quiet()) return;
    const now = performance.now();
    const dt = Math.min(.04,(now-(lastFrame||now-16))/1000);
    lastFrame = now;
    let unsettled = false;
    position = position.map((value,i) => {
      const delta = target[i]-value;
      if (Math.abs(delta)<.03) return target[i];
      unsettled = true;
      return value + delta*(1-Math.exp(-dt*7));
    });
    for (const plane of active.planes) {
      const pan = Number(plane.dataset.pan);
      plane.style.transform = `translate3d(${(position[0]*pan).toFixed(2)}px,${(position[1]*pan).toFixed(2)}px,0)`;
    }
    if (unsettled) frame = requestAnimationFrame(project);
  }
  function wake() {if (!frame && active && !frozen) {lastFrame = 0;frame=requestAnimationFrame(project);}}
  function freeze() {
    frozen = document.hidden || !!document.body.dataset.ourWorldOpen || quiet() || (cosmos.open
      ? !document.getElementById('cosmos-photo-lightbox')?.hidden || Boolean(document.getElementById('winter-art-export')?.open)
      : shell.dataset.motionPaused === 'true');
    ground.dataset.paused = String(frozen || cosmos.open || shell.dataset.page === 'home');
    sky.dataset.paused = String(frozen || !cosmos.open);
    shell.dataset.filmPaused = String(frozen);
    cosmosRoot.dataset.filmPaused = String(frozen);
    if (frozen) {cancelAnimationFrame(frame);frame=0;}
    else wake();
  }
  function sync() {const ready=setScene(currentKey());freeze();return ready;}
  const scroll = () => {
    if (about.hidden || about.dataset.aboutMode !== 'notes') return;
    const top = about.getBoundingClientRect().top;
    const next = journey.getBoundingClientRect().top < top+about.clientHeight*.46;
    if (journeyVisible === next) return;
    journeyVisible = next;sync();
  };
  about.addEventListener('scroll',scroll,{passive:true});
  journey.addEventListener('winter:journey-stop',() => {if(journeyVisible)sync();});
  document.addEventListener('pointermove',event => {
    if (!active || frozen || event.pointerType !== 'mouse' || event.target.closest('button,a,input,textarea,canvas,.journey-frame,.winter-about-stage')) return;
    target = [(event.clientX/innerWidth-.5)*-18,(event.clientY/innerHeight-.5)*-9];wake();
  },{passive:true});
  document.documentElement.addEventListener('pointerleave',() => {target=[0,0];wake();});
  document.addEventListener('winter:cosmos-stage',event => {stage=event.detail.stage;sync();});
  cosmos.addEventListener('close',sync);
  new MutationObserver(sync).observe(cosmos,{attributes:true,attributeFilter:['open']});
  new MutationObserver(() => {scroll();sync();}).observe(about,{attributes:true,attributeFilter:['data-about-mode']});
  new MutationObserver(sync).observe(shell,{attributes:true,attributeFilter:['data-page','data-destination','data-about-theme']});
  new MutationObserver(freeze).observe(document.body,{attributes:true,attributeFilter:['data-our-world-open']});
  new MutationObserver(freeze).observe(shell,{attributes:true,attributeFilter:['data-motion','data-motion-paused']});
  new MutationObserver(freeze).observe(document.getElementById('cosmos-photo-lightbox'),{attributes:true,attributeFilter:['hidden']});
  portrait.addEventListener('change',() => {
    if (prepared?.key==='private-letter') prepared=null;
    if (currentKey()==='private-letter') {requested='';sync();}
  });
  reduced.addEventListener('change',() => {requested='';sync();});
  document.addEventListener('visibilitychange',freeze);
  window.addEventListener('pagehide',() => {cancelAnimationFrame(frame);frame=0;});
  window.addEventListener('pageshow',sync);
  window.WINTER_SCENES = {prepare, sync, current:() => ({key:sceneKey,requested,paused:frozen})};
  sync();
})();
