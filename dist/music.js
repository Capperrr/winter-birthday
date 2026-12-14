(() => {
  'use strict';
  const button = document.getElementById('winter-music-toggle');
  const panel = document.getElementById('winter-music-panel');
  const close = document.getElementById('winter-music-close');
  const frame = document.getElementById('winter-music-frame');
  const status = document.getElementById('winter-music-status');
  const title = document.getElementById('winter-music-title');
  const byline = document.getElementById('winter-music-byline');
  const officialLink = document.getElementById('winter-music-credit');
  const filePicker = document.getElementById('winter-local-file');
  const fileStatus = document.getElementById('winter-local-file-status');
  const prettyPreview = document.getElementById('winter-pretty-preview');
  const trackButtons = Array.from(document.querySelectorAll('[data-winter-song]'));
  if (!button || !panel || !close || !frame || !status || !title || !officialLink || !filePicker || !fileStatus) return;

  const tracks = {
    score: {title:'For Winter'},
    moon: { title:'moon and back', id:'1640157153' },
    pretty: { title:'pretty', id:'1796262634' },
    her: { title:'her', id:'1764940884' },
    winter: { title:'this is what winter feels like', artist:'JVKE', id:'1724478152' },
    bloom: { title:'Bloom', artist:'The Paper Kites', id:'609187708', duration:'3:30' },
    coastline: { title:'Coastline', artist:'Hollow Coves', id:'1609039044', duration:'3:53' },
    lalune: { title:'La Lune', artist:'Billie Marten', id:'1133221351', duration:'3 min+' },
    wheresmylove: { title:"Where's My Love (Acoustic)", artist:'SYML', id:'1606587580', duration:'3:59' }
  };
  // Only the optional pretty preview uses the remote audio endpoint.
  const scoreURL = new URL('assets/for-winter.mp3',document.baseURI).href;
  const prettyURL = new URL('api/pretty-preview', document.baseURI).href;
  const normalVolume = 0.36;
  let currentSong = 'score';
  let playing = false;
  const localSources = new Map();
  const audio = new Audio();
  audio.preload = 'metadata';
  audio.loop = true;
  audio.crossOrigin = 'anonymous';
  audio.setAttribute('playsinline', '');
  audio.volume = normalVolume;
  let disposed = false;
  let musicContext, gain;
  let voicePlaying = false;
  let volumeFrame = 0;

  function prepareMixer() {
    const Context = window.AudioContext || window.webkitAudioContext;
    if (!musicContext && Context) {
      try {
        musicContext = new Context();
        gain = musicContext.createGain();
        gain.gain.value = voicePlaying ? 0 : normalVolume;
        musicContext.createMediaElementSource(audio).connect(gain);
        gain.connect(musicContext.destination);
        cancelAnimationFrame(volumeFrame);
        audio.volume = 1;
      } catch (_) { gain = null; }
    }
    if (gain && musicContext.state === 'suspended') void musicContext.resume().catch(() => {});
  }

  function fadeMusic(muted) {
    const end = muted ? 0 : normalVolume;
    const duration = muted ? .52 : 1.15;
    if (gain) {
      const { currentTime } = musicContext;
      const level = gain.gain;
      if (typeof level.cancelAndHoldAtTime === 'function') level.cancelAndHoldAtTime(currentTime);
      else {
        const value = level.value;
        level.cancelScheduledValues(currentTime);
        level.setValueAtTime(value, currentTime);
      }
      level.linearRampToValueAtTime(end, currentTime + duration);
      return;
    }
    cancelAnimationFrame(volumeFrame);
    const start = performance.now();
    const from = audio.volume;
    function fade(now) {
      // A RAF timestamp can precede a fade started later in that same frame.
      const progress = Math.max(0, Math.min(1, (now - start) / (duration * 1000)));
      audio.volume = Math.max(0, Math.min(1, from + (end - from) * progress));
      if (progress < 1) volumeFrame = requestAnimationFrame(fade);
    }
    volumeFrame = requestAnimationFrame(fade);
  }

  // Only a deliberate song selection loads an embedded player.
  const list = document.getElementById('winter-music-list');
  const info = document.getElementById('winter-music-info');
  function directURL(){
    return localSources.get(currentSong) || (currentSong === 'score' ? scoreURL : currentSong === 'pretty' ? prettyURL : '');
  }
  function sync(){
    const action = playing ? '暂停背景音乐' : directURL() ? '播放背景音乐' : '打开歌单';
    button.dataset.playing = String(playing);
    button.setAttribute('aria-pressed', String(playing));
    button.setAttribute('aria-label', action);
    button.title = action;
    prettyPreview.setAttribute('aria-pressed',String(playing && audio.src === prettyURL));
    prettyPreview.textContent = playing && audio.src === prettyURL ? '暂停《pretty》试听' : '播放《pretty》官方试听';
  }
  function embed(){
    if (panel.hidden || voicePlaying || directURL()) return;
    const url = 'https://embed.music.apple.com/us/song/' + tracks[currentSong].id;
    if (frame.getAttribute('src') !== url) frame.src = url;
  }
  function setPanel(open,focus=false){
    panel.hidden = !open;
    list.setAttribute('aria-expanded',String(open));
    list.setAttribute('aria-label',open?'收起歌单':'打开歌单');
    if(open) embed();
    else if(focus)list.focus({preventScroll:true});
  }
  function refresh(){
    const track = tracks[currentSong];
    const original = currentSong === 'score';
    const file = localSources.has(currentSong);
    title.textContent = track.title;
    byline.textContent = file?'本机音频':original?'钢琴曲 · 2:43':(track.artist||'JVKE');
    trackButtons.forEach(el=>el.setAttribute('aria-pressed',String(el.dataset.winterSong===currentSong)));
    officialLink.hidden = original;
    if(!original){
      officialLink.href = 'https://music.apple.com/us/song/' + track.id;
      officialLink.textContent = '在 Apple Music 打开《' + track.title + '》';
    }
    frame.hidden = Boolean(directURL());
    frame.title = 'Apple Music · ' + track.title;
    prettyPreview.hidden = currentSong!=='pretty'||file;
    fileStatus.textContent = file?'仅在这台设备上播放。':'仅在这台设备上播放，不会上传。';
    info.textContent = file?'点右上角的音乐键播放或暂停。':original?'写给你，和你的第 25 个冬天。':currentSong==='pretty'?'官方试听 · 30 秒':'Apple Music 试听，完整播放可能需要订阅。';
    filePicker.value = '';
    sync();
  }
  let automatic = true, serial = 0;
  function start(src,gesture){
    if(!src||disposed)return;
    const ticket=++serial;
    if(audio.src!==src||audio.error)audio.src=src;
    if(gesture)prepareMixer();
    // Keep play() synchronous with the tap, including inside the Home iframe.
    audio.play().then(()=>{
      if(ticket===serial)automatic=false;
    }).catch(error=>{
      if(ticket!==serial||disposed||error.name==='AbortError')return;
      sync();
      if(gesture && !automatic)status.textContent='音乐未能开始，请再点一次音乐键。';
    });
  }
  function stop(){
    ++serial;
    audio.pause();
    playing=false;
    sync();
  }
  function toggle(){
    automatic=false;
    if(!directURL()){setPanel(panel.hidden);return;}
    if(!audio.paused)stop();
    else start(directURL(),true);
  }
  function select(id){
    if(!Object.hasOwn(tracks,id)||disposed)return;
    automatic=false;
    stop();
    frame.removeAttribute('src');
    currentSong=id;
    refresh();
    if(directURL())start(directURL(),true);
    else embed();
  }
  audio.addEventListener('playing',()=>{playing=true;sync();status.textContent='正在播放 '+tracks[currentSong].title});
  audio.addEventListener('pause',()=>{playing=false;sync()});
  audio.addEventListener('error',()=>{playing=false;sync();status.textContent='音乐尚未载入，可以轻点音乐键重试。'});
  document.addEventListener('winter:voice-playing',event=>{
    if(voicePlaying===event.detail)return;
    voicePlaying=event.detail;
    fadeMusic(voicePlaying);
    if(voicePlaying)frame.removeAttribute('src');
    else embed();
  });
  button.addEventListener('click',toggle);
  list.addEventListener('click',()=>setPanel(panel.hidden));
  close.addEventListener('click',()=>setPanel(false,true));
  prettyPreview.addEventListener('click',toggle);
  trackButtons.forEach(el=>el.addEventListener('click',()=>select(el.dataset.winterSong)));
  filePicker.addEventListener('change',()=>{
    const file=filePicker.files?.[0];
    if(!file||disposed)return;
    if(!file.type.startsWith('audio/')&&!/\.(mp3|m4a|wav|aac|ogg)$/i.test(file.name)){
      fileStatus.textContent='请选取一个音频文件。';return;
    }
    const old=localSources.get(currentSong);
    localSources.set(currentSong,URL.createObjectURL(file));
    select(currentSong);
    if(old)URL.revokeObjectURL(old);
  });
  document.addEventListener('keydown',e=>{
    if(e.key==='Escape'&&!panel.hidden)setPanel(false,true);
  });
  function activate(e){
    if(!e.isTrusted||disposed||document.hidden)return;
    if(e.target.closest?.('#winter-music-toggle,#winter-music-list,#winter-music-panel'))return;
    if(!panel.hidden)setPanel(false);
    // Some mobile browsers ignore HTMLMediaElement.volume. Route an already
    // playing score through the gain node before the voice button's click.
    if(e.target.closest?.('#winter-voice-tap,#sound')){
      if(!audio.paused)prepareMixer();
      return;
    }
    if(!automatic||voicePlaying)return;
    if(e.type==='keydown' && !['Enter',' '].includes(e.key))return;
    if(audio.paused)start(scoreURL,true);
  }
  function listen(doc){
    if(!doc)return;
    for(const event of ['pointerup','touchend','click','keydown']){
      doc.addEventListener(event,activate,{capture:true,passive:true});
    }
  }
  window.addEventListener('pagehide',event=>{
    if(event.persisted)return;
    disposed=true;
    stop();
    cancelAnimationFrame(volumeFrame);
    if(musicContext&&musicContext.state!=='closed')void musicContext.close().catch(()=>{});
    localSources.forEach(url=>URL.revokeObjectURL(url));
    localSources.clear();
  });
  refresh();
  listen(document);
  const home=document.getElementById('night-bloom-frame');
  const connectHome=()=>listen(home?.contentDocument);
  home?.addEventListener('load',connectHome);
  connectHome();
  function autoplay(){
    if(automatic&&!document.hidden&&!voicePlaying&&audio.paused)start(scoreURL,false);
  }
  document.addEventListener('visibilitychange',autoplay);
  autoplay();
})();
