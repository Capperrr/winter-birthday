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

  // Verified Apple Music song IDs. Apple embeds provide an authorised preview
  // without login and may provide full playback to entitled subscribers.
  const tracks = {
    moon: { title:'moon and back', id:'1640157153' },
    pretty: { title:'pretty', id:'1796262634' },
    her: { title:'her', id:'1764940884' },
    winter: { title:'this is what winter feels like', artist:'JVKE', id:'1724478152' },
    bloom: { title:'Bloom', artist:'The Paper Kites', id:'609187708', duration:'3:30' },
    coastline: { title:'Coastline', artist:'Hollow Coves', id:'1609039044', duration:'3:53' },
    lalune: { title:'La Lune', artist:'Billie Marten', id:'1133221351', duration:'3 min+' },
    wheresmylove: { title:"Where's My Love (Acoustic)", artist:'SYML', id:'1606587580', duration:'3:59' }
  };
  // Apple's published preview for song 1796262634, streamed from its own CDN.
  const prettyURL = 'https://audio-ssl.itunes.apple.com/itunes-assets/AudioPreview221/v4/82/2f/71/822f7108-b867-9ac7-ed6c-b376f692a3e8/mzaf_5371073073296748110.plus.aac.p.m4a';
  const normalVolume = 0.36;
  let currentSong = 'pretty';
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
  let restoreEmbed = false;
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

  document.addEventListener('winter:voice-playing', event => {
    if (voicePlaying === event.detail) return;
    voicePlaying = event.detail;
    fadeMusic(voicePlaying);
    // Apple owns its embedded player. Keep its playback from talking over the
    // recording, and restore the player for manual playback when it ends.
    if (voicePlaying && frame.hasAttribute('src')) {
      restoreEmbed = true;
      frame.removeAttribute('src');
    } else if (!voicePlaying && restoreEmbed) {
      restoreEmbed = false;
      if (!panel.hidden) loadPreview();
    }
  });

  function announce(message) { status.textContent = message; }
  function sync() {
    button.dataset.playing = String(playing);
    button.setAttribute('aria-pressed', String(playing));
    button.setAttribute('aria-label', playing ? '暂停背景音乐' : '打开背景音乐与歌曲选择');
    button.title = playing ? '暂停背景音乐' : '打开背景音乐';
    prettyPreview?.setAttribute('aria-pressed', String(playing && audio.src === prettyURL));
  }
  function showPanel() {
    panel.hidden = false;
    button.setAttribute('aria-expanded','true');
    loadPreview();
  }
  function hidePanel() {
    panel.hidden = true;
    button.setAttribute('aria-expanded','false');
    button.focus({preventScroll:true});
  }
  function loadPreview() {
    // Delayed until the panel opens, so mainland visitors do not wait for
    // blocked overseas media before seeing the birthday home page.
    if (voicePlaying) { restoreEmbed = true; return; }
    const track = tracks[currentSong];
    const url = 'https://embed.music.apple.com/us/song/' + track.id;
    if (frame.getAttribute('src') !== url) frame.src = url;
  }
  function refresh() {
    const track = tracks[currentSong];
    title.textContent = track.title;
    if (byline) byline.textContent = (track.artist || 'JVKE') + ' · official song';
    officialLink.href = 'https://music.apple.com/us/song/' + track.id;
    officialLink.textContent = 'Apple Music 打开《' + track.title + '》';
    frame.title = 'Apple Music · ' + (track.artist || 'JVKE') + ' · ' + track.title;
    trackButtons.forEach(el => el.setAttribute('aria-pressed', String(el.dataset.winterSong === currentSong)));
    if (prettyPreview) prettyPreview.hidden = currentSong !== 'pretty';
    const hasFile = localSources.has(currentSong);
    fileStatus.textContent = hasFile
      ? '已在这台设备选择《' + track.title + '》的音乐文件；右上角音符可以播放和暂停。'
      : '这首歌尚未选择本机音乐文件；可使用上方 Apple Music 试听。';
    filePicker.value = '';
  }
  function chooseSong(id) {
    if (!Object.hasOwn(tracks,id) || disposed) return;
    audio.pause();
    playing = false;
    currentSong = id;
    if (localSources.has(id)) audio.src = localSources.get(id);
    else { audio.removeAttribute('src'); }
    refresh(); sync(); showPanel();
    announce('已选择《' + tracks[id].title + '》。可点击官方试听或选择本机文件。');
  }
  async function playMusic(target = localSources.get(currentSong)) {
    if (!target) {
      showPanel();
      announce('请点 Apple Music 播放器里的播放键，或选择你有权使用的本机音频文件。');
      return;
    }
    if (audio.paused || audio.src !== target) {
      if (audio.src !== target) audio.src = target;
      prepareMixer();
      try { await audio.play(); } catch (_) { showPanel(); announce('浏览器没有开始播放。请重新点击播放键。'); }
    } else {
      audio.pause();
    }
  }

  audio.addEventListener('play', () => { playing = true; sync(); announce('正在播放背景音乐。'); });
  audio.addEventListener('pause', () => { playing = false; sync(); });
  audio.addEventListener('error', () => { playing = false; sync(); showPanel(); announce('背景音乐暂时无法播放。可以选择 Apple Music 播放器或本机文件。'); });
  prettyPreview?.addEventListener('click', () => void playMusic(prettyURL));
  button.addEventListener('click', () => {
    if (disposed) return;
    if (playing) { audio.pause(); return; }
    if (audio.src === prettyURL) { void playMusic(prettyURL); return; }
    if (localSources.has(currentSong)) { void playMusic(); return; }
    if (panel.hidden) showPanel();
    else hidePanel();
  });
  filePicker.addEventListener('change', () => {
    const file = filePicker.files && filePicker.files[0];
    if (!file || disposed) return;
    if (!file.type.startsWith('audio/') && !/\.(mp3|m4a|wav|aac|ogg)$/i.test(file.name)) {
      fileStatus.textContent = '请选择 MP3、M4A、WAV 等音频文件。';
      return;
    }
    audio.pause();
    const previous = localSources.get(currentSong);
    if (previous) URL.revokeObjectURL(previous);
    const url = URL.createObjectURL(file);
    localSources.set(currentSong,url);
    audio.src = url;
    refresh();
    fileStatus.textContent = '已选择《' + tracks[currentSong].title + '》的本机音频，正在尝试播放。';
    void playMusic();
  });
  trackButtons.forEach(el => el.addEventListener('click', () => chooseSong(el.dataset.winterSong)));
  close.addEventListener('click', hidePanel);
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && !panel.hidden) hidePanel();
  });
  window.addEventListener('pagehide', event => {
    if (event.persisted) return;
    disposed = true;
    audio.pause();
    cancelAnimationFrame(volumeFrame);
    if (musicContext && musicContext.state !== 'closed') void musicContext.close().catch(() => {});
    localSources.forEach(url => URL.revokeObjectURL(url));
    localSources.clear();
  });
  refresh();
  sync();
})();
