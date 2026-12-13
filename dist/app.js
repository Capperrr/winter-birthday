(() => {
  const shell = document.getElementById('main');
  const navigation = document.getElementById('page-tabs');
  const tabs = Array.from(navigation.querySelectorAll('[role="tab"]'));
  const panels = Array.from(document.querySelectorAll('[role="tabpanel"]')).filter(panel => panel.id !== 'panel-our-world');
  const dreamPhoto = document.getElementById('dream-photo');
  const editor = document.getElementById('note-editor');
  const birthdayDialog = document.getElementById('birthday-dialog');
  const envelopeStage = document.getElementById('envelope-stage');
  const envelopeButton = document.getElementById('open-envelope');
  const envelopeCard = document.getElementById('gift-envelope');
  const unfoldSheet = document.getElementById('unfold-sheet');
  const innerLetter = document.getElementById('envelope-letter');
  const letterPage = document.getElementById('letter-page');
  const letterTitle = document.getElementById('letter-page-title');
  const unlockPage = document.getElementById('unlock-page');
  const unlockTitle = document.getElementById('unlock-page-title');
  const unlockWord = document.getElementById('birthday-word');
  const unlockError = document.getElementById('unlock-error');
  const celebrationPage = document.getElementById('cake-page');
  const aboutPanel = document.getElementById('panel-about');
  const journeyPage = document.getElementById('journey-page');
  const afterwordPage = document.getElementById('journey-afterword');
  const finalePage = document.getElementById('birthday-finale');
  const journeyTitle = document.getElementById('journey-title');
  const cakeDialog = document.getElementById('cake-dialog');
  const cakeButton = document.getElementById('birthday-cake');
  const countryButtons = Array.from(document.querySelectorAll('[data-country]'));
  const memoryWall = document.getElementById('memory-wall');
  const memories = { china: document.getElementById('memory-china'), uk: document.getElementById('memory-uk') };
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const unlockKey = 'winter-birthday-word-solved';
  const celebrationKey = 'winter-birthday-celebrated';
  const destinationRoutes = ['destination', 'unlock', 'cake', 'letter', 'afterword', 'finale'];
  let memoryUnlocked = false;
  let celebrationCompleted = false;
  try { memoryUnlocked = sessionStorage.getItem(unlockKey) === 'true'; } catch (_) {}
  try { celebrationCompleted = sessionStorage.getItem(celebrationKey) === 'true'; } catch (_) {}
  let currentRoute = null;
  let birthdayAccepted = false;
  let openingTimer = null;
  let openingAnimation = null;

  function clearOpening() {
    if (openingTimer !== null) clearTimeout(openingTimer);
    openingTimer = null;
    if (openingAnimation) openingAnimation.cancel();
    openingAnimation = null;
    unfoldSheet.hidden = true;
    innerLetter?.removeAttribute('data-transferred');
  }

  function showPage(requestedRoute, updateHistory = false, commitTransition = false) {
    let route = ['home', 'about', 'destination', 'unlock', 'cake', 'letter', 'journey', 'afterword', 'finale', 'private-letter'].includes(requestedRoute) ? requestedRoute : 'home';
    if (['cake', 'letter', 'afterword', 'finale'].includes(route) && !memoryUnlocked) route = 'unlock';
    else if (['letter', 'afterword', 'finale'].includes(route) && !celebrationCompleted) route = 'cake';
    if (!commitTransition && window.WINTER_TRANSITIONS && currentRoute !== null) {
      return window.WINTER_TRANSITIONS.navigate({
        from:currentRoute, to:route,
        commit:() => showPage(route, updateHistory, true)
      });
    }
    const previousRoute = currentRoute;
    const wasAbout = previousRoute === 'about' || previousRoute === 'journey';
    const page = route === 'journey' ? 'about' : destinationRoutes.includes(route) ? 'destination' : route;
    clearOpening();
    if (editor.open) editor.close();
    if (route !== 'destination' && birthdayDialog.open) birthdayDialog.close();
    if (route !== 'unlock' && cakeDialog.open) cakeDialog.close();
    shell.dataset.page = page;
    currentRoute = route;
    shell.dataset.route = route;
    tabs.forEach((tab, index) => {
      const selected = tab.dataset.page === page;
      tab.setAttribute('aria-selected', String(selected));
      tab.tabIndex = selected ? 0 : -1;
      if (selected) navigation.style.setProperty('--active-index', String(index));
    });
    panels.forEach(panel => { panel.hidden = panel.id !== 'panel-' + page; });
    dreamPhoto.setAttribute('aria-hidden', String(route !== 'destination'));
    envelopeStage.hidden = route !== 'destination';
    letterPage.hidden = route !== 'letter';
    unlockPage.hidden = route !== 'unlock';
    celebrationPage.hidden = route !== 'cake';
    afterwordPage.hidden = route !== 'afterword';
    finalePage.hidden = route !== 'finale';
    envelopeButton.disabled = true;

    if (route === 'finale') {
      birthdayAccepted = true;
      shell.dataset.destination = 'finale';
      envelopeStage.inert = true;
      if (previousRoute !== 'finale') finalePage.scrollTop = 0;
      if (previousRoute !== 'finale') document.dispatchEvent(new CustomEvent('winter:finale-enter'));
    } else if (route === 'afterword') {
      birthdayAccepted = true;
      shell.dataset.destination = 'afterword';
      envelopeStage.inert = true;
      if (previousRoute !== 'afterword') afterwordPage.scrollTop = 0;
    } else if (route === 'cake') {
      birthdayAccepted = true;
      shell.dataset.destination = 'cake';
      envelopeStage.inert = true;
    } else if (route === 'letter') {
      birthdayAccepted = true;
      shell.dataset.destination = 'letter';
      envelopeStage.inert = true;
      if (previousRoute !== 'letter') letterPage.scrollTop = 0;
      if (!memoryWall.dataset.country) selectCountry('china');
    } else if (route === 'unlock') {
      birthdayAccepted = true;
      shell.dataset.destination = 'unlock';
      envelopeStage.inert = true;
      if (previousRoute !== 'unlock') {
        unlockWord.value = '';
        unlockWord.setAttribute('aria-invalid', 'false');
        unlockError.textContent = '';
      }
    } else if (route === 'destination') {
      if (!destinationRoutes.includes(previousRoute) || (updateHistory && previousRoute === 'destination')) birthdayAccepted = false;
      shell.dataset.destination = birthdayAccepted ? 'envelope' : 'greeting';
      envelopeStage.inert = !birthdayAccepted;
      envelopeButton.disabled = !birthdayAccepted;
      if (!birthdayAccepted && !birthdayDialog.open) birthdayDialog.show();
    } else {
      birthdayAccepted = false;
      shell.dataset.destination = 'idle';
      envelopeStage.inert = true;
    }
    document.querySelector('meta[name="theme-color"]').content =
      route==='home' ? '#000000' : ['afterword','journey','unlock'].includes(route) ? '#f3efe6' : '#0c2226';
    document.title = route === 'private-letter' ? 'Loving the Tangible You in Finite Time — WINTER' : route === 'finale' ? '很荣幸参与你的25岁 — WINTER' : route === 'afterword' ? '而我偏偏在那里遇见了你 — WINTER' : route === 'journey' ? '你走过的路，我陪你再走一遍 — WINTER & GWEN' : route === 'cake' ? '为你点亮生日 — WINTER' : route === 'letter' ? '两个国家，都有和你一起的时光 — WINTER' : route === 'unlock' ? 'Happy ____ WINTERRRR' : page === 'about' ? '写给25岁的自己 — WINTER' : page === 'destination' ? '一封生日来信 — WINTER' : 'For WINTER — 生日快乐';
    if ((previousRoute === 'cake') !== (route === 'cake')) document.dispatchEvent(new CustomEvent('winter:celebration-route', { detail: { active: route === 'cake' } }));
    if (wasAbout !== (page === 'about')) document.dispatchEvent(new CustomEvent('winter:journey-route', { detail: { active: page === 'about' } }));
    if (route === 'journey' && previousRoute !== route) {
      requestAnimationFrame(() => {
        if (currentRoute !== 'journey') return;
        aboutPanel.dispatchEvent(new CustomEvent('winter:about-journey-enter'));
        const smooth = updateHistory && wasAbout && !reducedMotion.matches && shell.dataset.motion !== 'off';
        journeyPage.scrollIntoView({ block: 'start', behavior: smooth ? 'smooth' : 'instant' });
      });
    } else if (route === 'about' && (previousRoute !== route || updateHistory)) {
      aboutPanel.dispatchEvent(new CustomEvent('winter:about-start'));
      aboutPanel.scrollTop = 0;
    }
    if (updateHistory && location.hash !== '#' + route) history.pushState(null, '', '#' + route);
    else if (requestedRoute !== route && destinationRoutes.includes(requestedRoute) && location.hash !== '#' + route) history.replaceState(null, '', '#' + route);
  }

  function acceptBirthday() {
    if (currentRoute !== 'destination') return;
    birthdayAccepted = true;
    if (birthdayDialog.open) birthdayDialog.close();
    shell.dataset.destination = 'envelope';
    envelopeStage.inert = false;
    envelopeButton.disabled = false;
    requestAnimationFrame(() => {
      if (currentRoute === 'destination' && shell.dataset.destination === 'envelope') envelopeButton.focus({ preventScroll: true });
    });
  }
  document.getElementById('birthday-okay-one').addEventListener('click', acceptBirthday);
  document.getElementById('sky-mail').addEventListener('click',acceptBirthday);
  birthdayDialog.addEventListener('keydown',event=>{
    if(event.key==='Escape'){event.preventDefault();acceptBirthday()}
  });

  function finishUnfolding() {
    showPage('unlock', true);
    unlockTitle.focus({ preventScroll: true });
  }
  // The knot remains the primary control. Tapping the paper on a small
  // screen delegates to the same guarded unfolding sequence.
  envelopeCard.addEventListener('click',event=>{
    if(!envelopeButton.contains(event.target))envelopeButton.click();
  });
  document.getElementById('open-birthday-letter').addEventListener('click',()=>envelopeButton.click());
  envelopeButton.addEventListener('click', () => {
    if (currentRoute !== 'destination' || !birthdayAccepted || shell.dataset.destination !== 'envelope' || openingTimer !== null) return;
    envelopeButton.disabled = true;
    if (reducedMotion.matches) { finishUnfolding(); return; }
    shell.dataset.destination = 'untying';
    openingTimer = setTimeout(() => {
      openingTimer = null;
      if (currentRoute !== 'destination' || shell.dataset.destination !== 'untying') return;
      shell.dataset.destination = 'opening';
      openingTimer = setTimeout(() => {
        openingTimer = null;
        if (currentRoute !== 'destination' || shell.dataset.destination !== 'opening') return;
        const frame = shell.getBoundingClientRect();
        const paper = innerLetter || envelopeCard;
        const rect = paper.getBoundingClientRect();
        const width = paper.offsetWidth || rect.width;
        const height = paper.offsetHeight || rect.height;
        const tilt = new DOMMatrixReadOnly(getComputedStyle(envelopeCard).transform);
        const x = rect.left - frame.left + (rect.width - tilt.a * width - tilt.c * height) / 2;
        const y = rect.top - frame.top + (rect.height - tilt.b * width - tilt.d * height) / 2;
        const angle = Math.atan2(tilt.b, tilt.a);
        const scaleX = width / (frame.width || 1);
        const scaleY = height / (frame.height || 1);
        const start = `translate(${x}px,${y}px) rotate(${angle}rad) scale(${scaleX},${scaleY})`;
        unfoldSheet.hidden = false;
        innerLetter?.setAttribute('data-transferred', '');
        if (typeof unfoldSheet.animate === 'function') {
          openingAnimation = unfoldSheet.animate([
            { transform: start, borderRadius: '3px' },
            { transform: 'translate(0,0) rotate(0rad) scale(1,1)', borderRadius: '10px' }
          ], { duration: 900, easing: 'cubic-bezier(.22,.72,.22,1)', fill: 'forwards' });
        }
        openingTimer = setTimeout(() => {
          openingTimer = null;
          if (currentRoute === 'destination' && shell.dataset.destination === 'opening') finishUnfolding();
        }, 930);
      }, 620);
    }, 620);
  });
  document.getElementById('back-to-envelope').addEventListener('click', () => {
    showPage('destination', true);
    envelopeButton.focus({ preventScroll: true });
  });

  document.getElementById('birthday-unlock-form').addEventListener('submit', event => {
    event.preventDefault();
    if (currentRoute !== 'unlock') return;
    if (unlockWord.value.trim().toLowerCase() !== 'birthday') {
      unlockWord.setAttribute('aria-invalid', 'true');
      unlockError.textContent = '提示：happy 后面，是生日的那个英文单词。';
      unlockWord.focus();
      return;
    }
    unlockWord.setAttribute('aria-invalid', 'false');
    memoryUnlocked = true;
    try { sessionStorage.setItem(unlockKey, 'true'); } catch (_) {}
    showPage('cake', true);
  });
  unlockWord.addEventListener('input', () => {
    unlockWord.setAttribute('aria-invalid', 'false');
    unlockError.textContent = '';
  });
  cakeButton.addEventListener('click', () => { if (currentRoute === 'unlock' && !cakeDialog.open) cakeDialog.showModal(); });
  document.getElementById('cake-dialog-close').addEventListener('click', () => cakeDialog.close());
  cakeDialog.addEventListener('cancel', event => { event.preventDefault(); cakeDialog.close(); });
  cakeDialog.addEventListener('close', () => { if (currentRoute === 'unlock') cakeButton.focus({ preventScroll: true }); });
  document.addEventListener('winter:celebration-complete', () => {
    if (currentRoute !== 'cake') return;
    celebrationCompleted = true;
    try { sessionStorage.setItem(celebrationKey, 'true'); } catch (_) {}
    showPage('letter', true);
    letterTitle.focus({ preventScroll: true });
  });
  document.getElementById('open-journey').addEventListener('click', event => {
    event.preventDefault();
    if (shell.dataset.page !== 'about') return;
    if (currentRoute === 'journey') {
      aboutPanel.dispatchEvent(new CustomEvent('winter:about-journey-enter'));
      journeyPage.scrollIntoView({block:'start',behavior:reducedMotion.matches?'instant':'smooth'});
      return;
    }
    showPage('journey', true);
    journeyTitle.focus({ preventScroll: true });
  });
  document.addEventListener('winter:about-section-request', event => {
    const section=event.detail;
    if(shell.dataset.page!=='about'||!['photos','notes'].includes(section))return;
    const commit=()=>{
      if(currentRoute==='journey')showPage('about',true,true);
      aboutPanel.dispatchEvent(new CustomEvent('winter:about-section-show',{detail:{section,transitioned:true}}));
    };
    if(currentRoute==='journey'){
      if(window.WINTER_TRANSITIONS)window.WINTER_TRANSITIONS.navigate({from:'journey',to:'about',commit});
      else commit();
    }else aboutPanel.dispatchEvent(new CustomEvent('winter:about-section-show',{detail:{section,transitioned:false}}));
  });
  function returnToAbout() {
    if (shell.dataset.page !== 'about') return;
    showPage('about', true);
    aboutPanel.focus({ preventScroll: true });
  }
  document.getElementById('journey-return').addEventListener('click', returnToAbout);
  document.getElementById('journey-end').addEventListener('click', returnToAbout);
  document.addEventListener('winter:journey-end', returnToAbout);

  function selectCountry(country) {
    const valid = Object.hasOwn(memories, country);
    countryButtons.forEach(button => button.setAttribute('aria-pressed', String(valid && button.dataset.country === country)));
    Object.entries(memories).forEach(([name, note]) => { note.hidden = !valid || name !== country; });
    memoryWall.dataset.country = valid ? country : '';
  }
  countryButtons.forEach(button => button.addEventListener('click', () => selectCountry(button.dataset.country)));
  selectCountry(null);

  tabs.forEach((tab, index) => {
    // Our World is a primary chapter; its host retains the birthday scene underneath.
    tab.addEventListener('click', () => {
      if (tab.dataset.page !== 'our-world') showPage(tab.dataset.page, true);
    });
    tab.addEventListener('keydown', event => {
      let target;
      if (event.key === 'ArrowRight') target = (index + 1) % tabs.length;
      else if (event.key === 'ArrowLeft') target = (index - 1 + tabs.length) % tabs.length;
      else if (event.key === 'Home') target = 0;
      else if (event.key === 'End') target = tabs.length - 1;
      else return;
      event.preventDefault();
      if (tabs[target].dataset.page === 'our-world') window.WINTER_OUR_WORLD?.open();
      else showPage(tabs[target].dataset.page, true);
      if (!birthdayDialog.open) tabs[target].focus();
    });
  });
  // The atlas has already performed the outgoing transition and released its native dialog.
  // Commit synchronously before the host reveals the new content; never stack an unrelated
  // birthday dialog or create a Home iframe while that top layer is still closing.
  document.addEventListener('winter:chapter-navigate', event => {
    if (!['home','about','destination','private-letter'].includes(event.detail)) return;
    showPage(event.detail,false,true);
    // Replace the atlas session, rather than leaving its obsolete return URL in history.
    history.replaceState(null,'','#'+event.detail);
    window.WINTER_SCENES?.sync();
  });
  // Our World's host owns its history entry without re-running the birthday scene.
  const atlasOwnsHistory = () => /^#our-world(?:\/|$)/.test(location.hash) || window.WINTER_OUR_WORLD?.handlesHistory?.();
  window.addEventListener('popstate', () => { if (!atlasOwnsHistory()) showPage(location.hash.slice(1)); });
  document.getElementById('letter-next').addEventListener('click', () => {
    if (currentRoute !== 'letter') return;
    showPage('afterword', true);
    afterwordPage.focus({ preventScroll: true });
  });
  document.getElementById('afterword-back')?.addEventListener('click',()=>showPage('letter',true));
  document.getElementById('afterword-continue')?.addEventListener('click',()=>showPage('finale',true));
  document.getElementById('finale-back')?.addEventListener('click',()=>showPage('afterword',true));
  document.getElementById('finale-home')?.addEventListener('click',()=>showPage('home',true));
  document.getElementById('afterword-home')?.addEventListener('click',()=>showPage('home',true));
  window.addEventListener('hashchange', () => { if (!atlasOwnsHistory()) showPage(location.hash.slice(1)); });

  const storageKey = 'winter-about-notes-v1';
  const noteButtons = Array.from(document.querySelectorAll('[data-note-id]'));
  const noteStatus = document.getElementById('note-status');
  const noteInput = document.getElementById('note-input');
  const editorTitle = document.getElementById('editor-title');
  const count = document.getElementById('character-count');
  const notes = Object.create(null);
  let activeNote = null;
  try {
    const saved = JSON.parse(localStorage.getItem(storageKey) || '{}');
    if (saved && typeof saved === 'object') {
      noteButtons.forEach(button => {
        const id = button.dataset.noteId;
        if (Object.hasOwn(saved, id) && typeof saved[id] === 'string') notes[id] = saved[id].slice(0, 180);
      });
    }
  } catch (_) {
    noteStatus.textContent = '当前浏览器无法读取已保存的文字。';
  }

  function renderNotes() {
    noteButtons.forEach(button => {
      const id = button.dataset.noteId;
      const text = notes[id] || '';
      button.querySelector('.note-text').textContent = text;
      button.dataset.written = String(Boolean(text));
      button.setAttribute('aria-label', '第 ' + id + ' 张便利贴，' + (text ? text.slice(0, 30) + '，点击编辑' : '尚未写字，点击编辑'));
    });
  }
  function updateCount() { count.textContent = noteInput.value.length + ' / 180'; }
  noteButtons.forEach(button => {
    button.addEventListener('click', () => {
      activeNote = button;
      const id = button.dataset.noteId;
      editorTitle.textContent = '第 ' + id.padStart(2, '0') + ' 张便利贴';
      editor.dataset.tone = button.classList.contains('sage') ? 'sage' : button.classList.contains('linen') ? 'linen' : 'butter';
      noteInput.value = notes[id] || '';
      updateCount();
      editor.showModal();
      noteInput.focus();
      noteInput.setSelectionRange(noteInput.value.length, noteInput.value.length);
    });
  });
  noteInput.addEventListener('input', updateCount);
  document.getElementById('editor-close').addEventListener('click', () => editor.close());
  document.getElementById('editor-cancel').addEventListener('click', () => editor.close());
  editor.addEventListener('click', event => {
    if (event.target !== editor) return;
    const rect = editor.getBoundingClientRect();
    if (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom) editor.close();
  });
  editor.addEventListener('close', () => {
    if (activeNote && shell.dataset.page === 'about') activeNote.focus({ preventScroll: true });
  });
  document.getElementById('note-form').addEventListener('submit', event => {
    event.preventDefault();
    if (!activeNote) return;
    const id = activeNote.dataset.noteId;
    const text = noteInput.value.trim();
    if (text) notes[id] = text;
    else delete notes[id];
    renderNotes();
    try {
      localStorage.setItem(storageKey, JSON.stringify(notes));
      noteStatus.textContent = '第 ' + id.padStart(2, '0') + ' 张便利贴' + (text ? '已保存在这台设备上。' : '已留白。');
    } catch (_) {
      noteStatus.textContent = '文字已显示，但当前浏览器无法保存；刷新后可能丢失。';
    }
    editor.close();
  });

  renderNotes();
  showPage(location.hash.slice(1));
})();
