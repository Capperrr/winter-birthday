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
    first:{title:'绝对占有 相对自由', artist:'陈粒',url:'api/letter-first', page:'https://music.douyin.com/qishui/share/track?track_id=7553552672251971585'},
    second:{title:'倘若你爱一人',artist:'粒粒',url:'api/letter-second',page:'https://music.douyin.com/qishui/share/track?track_id=7703813057077086260'},
    score:{title:'For Winter',artist:'钢琴曲 · 2:43',url:'assets/for-winter.mp3'},
    moon: { title:'moon and back', id:'1640157153' },
    pretty: {title:'pretty', id:'1796262634', url:'api/pretty-preview'},
    her: { title:'her', id:'1764940884' },
    winter: { title:'this is what winter feels like', artist:'JVKE', id:'1724478152' },
    bloom: { title:'Bloom', artist:'The Paper Kites', id:'609187708', duration:'3:30' },
    coastline: { title:'Coastline', artist:'Hollow Coves', id:'1609039044', duration:'3:53' },
    lalune: { title:'La Lune', artist:'Billie Marten', id:'1133221351', duration:'3 min+' },
    wheresmylove: { title:"Where's My Love (Acoustic)", artist:'SYML', id:'1606587580', duration:'3:59' }
  };
  const shell = document.getElementById('main');
  const list = document.getElementById('winter-music-list');
  const reset = document.getElementById('winter-local-reset');
  const label = button.querySelector('.action-label');
  const audio = new Audio();
  audio.id = 'winter-letter-song';
  audio.controls = true;
  audio.preload = navigator.connection?.saveData ? 'none' : 'auto';
  audio.setAttribute('playsinline','');
  audio.setAttribute('aria-label','歌曲播放器');
  audio.crossOrigin = 'anonymous';
  document.getElementById('winter-transport').append(audio);

  let current='first', serial=0, retryTimer=0, retries=0;
  let wanted=false, blocked=false, pending=false, ownsLetter=false;
  let phase='idle', voicePlaying=false, fadeFrame=0, lastTime=0;
  const level=.36;
  audio.volume=level;
  const nativeVolume = Math.abs(audio.volume-level)<.01;
  const letterActive=()=>shell.dataset.route==='private-letter' && !document.body.dataset.ourWorldOpen;
  const letterStart=()=>tracks.local?'local':'first';

  // Use the native player for redirects, AirPlay and local files. iOS reserves
  // volume for its hardware controls, but supports muting while Gwen speaks.
  function duck(quiet) {
    cancelAnimationFrame(fadeFrame);
    if(!nativeVolume){audio.muted=quiet;return;}
    const start=performance.now(), from=audio.volume, to=quiet?0:level;
    function fade(now){
      const t=Math.min(1,Math.max(0,(now-start)/(quiet?480:900)));
      audio.volume=Math.max(0,Math.min(1,from+(to-from)*t));
      if(t<1)fadeFrame=requestAnimationFrame(fade);
    }
    fadeFrame=requestAnimationFrame(fade);
  }
  function update(next,text) {
    phase=next;
    const playing=next==='playing', busy=next==='loading';
    button.dataset.playing=String(playing);
    button.setAttribute('aria-pressed',String(playing));
    button.setAttribute('aria-busy',String(busy));
    button.title=playing?'暂停音乐':busy?'取消载入':tracks[current].url?'播放音乐':'打开歌单';
    button.setAttribute('aria-label',button.title+' · '+tracks[current].title);
    label.textContent=playing?'暂停':busy?'载入中':next==='failed'?'重试':next==='blocked'?'播放':'音乐';
    if(text!==undefined)status.textContent=text;
    trackButtons.forEach(el=>{
      el.setAttribute('aria-pressed',String(el.dataset.winterSong===current));
      el.toggleAttribute('data-sounding',playing && el.dataset.winterSong===current);
    });
    prettyPreview.setAttribute('aria-pressed',String(playing && current==='pretty'));
    prettyPreview.textContent=playing?'暂停《pretty》试听':'播放《pretty》官方试听';
  }
  function showPlayer(){
    const track=tracks[current];
    title.textContent=track.title;
    byline.textContent=track.artist||'JVKE';
    audio.hidden=!track.url;
    prettyPreview.hidden=current!=='pretty';
    frame.hidden=Boolean(track.url);
    officialLink.hidden=!(track.page||track.id);
    if(track.page||track.id){
      officialLink.href=track.page || 'https://music.apple.com/us/song/'+track.id;
      officialLink.textContent=(track.page?'汽水音乐':'Apple Music')+' · '+track.title+' ↗';
    }
    if(!track.url && !panel.hidden && !voicePlaying){
      frame.title=byline.textContent+' · '+track.title;
      frame.src='https://embed.music.apple.com/us/song/'+track.id;
    }
    if(track.url)audio.setAttribute('aria-label','播放《'+track.title+'》');
  }
  function setPanel(open,focus=false){
    panel.hidden=!open;
    list.setAttribute('aria-expanded',String(open));
    list.setAttribute('aria-label',open?'收起歌单':'打开歌单');
    if(open){
      if(!tracks[current].url && !frame.hasAttribute('src'))showPlayer();
      panel.scrollTop=0;
    }else if(focus)list.focus({preventScroll:true});
  }
  function stop(){
    serial++;
    wanted=blocked=false;
    clearTimeout(retryTimer);
    audio.pause();
    frame.removeAttribute('src');
    update('idle','已暂停');
  }
  function load(id,force=false){
    const changed=current!==id;
    current=id;
    const track=tracks[id];
    if(changed)frame.removeAttribute('src');
    if(track.url && (changed||!audio.src||force||audio.error)){
      audio.src=track.url;
    }
    showPlayer();
  }
  function fail(ticket,error){
    if(ticket!==serial||!wanted||error?.name==='AbortError')return;
    if(error?.name==='NotAllowedError'){
      blocked=true;wanted=false;
      update('blocked','轻点右上角播放，或用这里的播放键。');
      return;
    }
    if(tracks[current].page && retries++===0){
      const resume=lastTime;
      clearTimeout(retryTimer);
      retryTimer=setTimeout(()=>{
        if(ticket!==serial || !wanted)return;
        load(current,true);
        if(resume>.5)audio.currentTime=resume;
        play();
      },850);
      return;
    }
    wanted=false;
    update('failed',tracks[current].page?'暂时连不上汽水音乐，轻点重试或用下方链接收听。':'暂时无法播放，请点重试。');
  }
  function play(){
    const ticket=++serial;
    wanted=true;blocked=false;
    clearTimeout(retryTimer);
    if(audio.error)load(current,true);
    update('loading','正在载入《'+tracks[current].title+'》…');
    // The call must stay inside the native click, before the chapter animation.
    try{audio.play()?.catch(error=>fail(ticket,error));}
    catch(error){fail(ticket,error);}
  }
  function choose(id,autostart=true){
    if(!Object.hasOwn(tracks,id))return;
    stop();
    retries=0;lastTime=0;
    load(id);
    const track=tracks[id];
    if(!track.url){update('idle','在下方播放器中试听。');return;}
    if(audio.readyState>0)audio.currentTime=0;
    if(autostart)play();
    else update('idle','点进 Letter 时，按顺序为你播放。');
  }
  function toggle(){
    if(!tracks[current].url){setPanel(panel.hidden);return;}
    if(wanted||!audio.paused){stop();return;}
    retries=0;
    play();
  }
  audio.addEventListener('play',()=>{wanted=true;blocked=false;});
  audio.addEventListener('playing',()=>{
    if(audio.paused)return;
    clearTimeout(retryTimer);
    wanted=true;blocked=false;
    update('playing',voicePlaying?'正在播放 Gwen 的录音。':'正在播放 · '+tracks[current].title);
  });
  audio.addEventListener('pause',()=>{
    if(!audio.paused||audio.ended||audio.error||phase==='loading')return;
    serial++;wanted=false;
    update('idle','已暂停');
  });
  audio.addEventListener('error',()=>{
    if(wanted && phase==='playing')fail(serial,audio.error);
  });
  audio.addEventListener('timeupdate',()=>{
    if(audio.currentTime>0 && !audio.error)lastTime=audio.currentTime;
  });
  audio.addEventListener('ended',()=>{
    if(!audio.ended)return;
    if(current==='first'){choose('second');return;}
    wanted=false;
    update('idle','播放完毕');
  });
  document.addEventListener('winter:voice-playing',e=>{
    if(voicePlaying===e.detail)return;
    voicePlaying=e.detail;
    duck(voicePlaying);
    if(voicePlaying)frame.removeAttribute('src');
    else if(!tracks[current].url)showPlayer();
    if(phase==='playing')status.textContent=voicePlaying?'正在播放 Gwen 的录音。':'正在播放 · '+tracks[current].title;
  });
  button.addEventListener('click',toggle);
  list.addEventListener('click',()=>setPanel(panel.hidden));
  close.addEventListener('click',()=>setPanel(false,true));
  prettyPreview.addEventListener('click',toggle);
  trackButtons.forEach(el=>el.addEventListener('click',()=>{
    const id=el.dataset.winterSong;
    if(id===current&&tracks[id].url)toggle();
    else choose(id);
  }));
  filePicker.addEventListener('change',()=>{
    const file=filePicker.files?.[0];
    if(!file)return;
    filePicker.value='';
    if(!file.type.startsWith('audio/')&&!/\.(mp3|m4a|wav|aac|ogg)$/i.test(file.name)){
      fileStatus.textContent='请选择音频文件。';return;
    }
    const previous=tracks.local?.url;
    tracks.local={title:file.name,artist:'本机音频',url:URL.createObjectURL(file)};
    fileStatus.textContent='本次在这台设备打开 Letter 会播放这首歌。';
    reset.hidden=false;
    choose('local');
    if(previous)URL.revokeObjectURL(previous);
  });
  reset.addEventListener('click',()=>{
    const url=tracks.local?.url;
    delete tracks.local;
    choose('first',letterActive());
    if(url)URL.revokeObjectURL(url);
    reset.hidden=true;fileStatus.textContent='只在本机播放，不会上传。';
  });
  document.addEventListener('keydown',e=>{
    if(e.key==='Escape'&&!panel.hidden)setPanel(false,true);
  });
  // Opening the atlas covers the previous chapter without changing data-route.
  // Listen to both navigations and actual page state, including Back and hashes.
  let visible=letterActive();
  function enter(){
    ownsLetter=true;
    choose(letterStart());
  }
  function leave(){
    pending=false;
    if(ownsLetter){stop();ownsLetter=false;}
  }
  function syncRoute(){
    const now=letterActive();
    if(now===visible)return;
    visible=now;
    if(now){
      if(!pending)enter();
      pending=false;
    }else leave();
  }
  document.addEventListener('click',e=>{
    const path=e.composedPath();
    if(path.includes(panel)||path.includes(button)||path.includes(list))return;
    if(!panel.hidden)setPanel(false);
    const target=e.target.closest?.('#page-tabs [data-page],[data-world-route],a[href="#private-letter"]');
    if(target){
      const next=target.dataset.worldRoute||target.dataset.page||target.hash?.slice(1);
      if(next==='private-letter'){
        if(!visible && !pending){pending=true;enter();}
        else if(blocked)play();
      }else if(pending||visible)leave();
      return;
    }
    if(visible && blocked && path.includes(document.getElementById('panel-private-letter')))play();
  },true);
  new MutationObserver(syncRoute).observe(shell,{attributes:true,attributeFilter:['data-route']});
  new MutationObserver(syncRoute).observe(document.body,{attributes:true,attributeFilter:['data-our-world-open']});
  window.addEventListener('pagehide',e=>{
    if(e.persisted)return;
    stop();cancelAnimationFrame(fadeFrame);
    if(tracks.local)URL.revokeObjectURL(tracks.local.url);
  });
  if(visible)enter();
  else{
    showPlayer();
    update('idle');
    // Let the browser buffer the first track. Only Letter or a playback control starts it.
    audio.src=tracks.first.url;
  }
})();
