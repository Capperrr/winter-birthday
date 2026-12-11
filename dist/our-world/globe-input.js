/* One gesture surface for the sphere AND its location markers. */
export function bindGlobeGestures(element, {enabled, start, move, end}) {
  const points = new Map(), removers = [];
  let mode = null, suppressClickUntil = 0;
  const accepts = target => Boolean(target?.closest?.('#globe,.pin'));
  const normalized = (id, x, y, type) => ({pointerId:id, clientX:x, clientY:y, type});
  const listen = (target, name, callback, options) => {
    target.addEventListener(name, callback, options);
    removers.push(() => target.removeEventListener(name, callback, options));
  };
  function begin(id, x, y, target) {
    if (!points.size) suppressClickUntil = 0;
    points.set(id, {x,y,target,moved:false});
    start(normalized(id,x,y,'pointerdown'));
  }
  function update(id, x, y) {
    const point = points.get(id);
    if (!point) return false;
    point.moved ||= points.size > 1 || Math.hypot(x-point.x,y-point.y) > 6;
    if (!point.moved) return false;
    if (mode === 'pointer') {
      try { point.target.setPointerCapture?.(id); } catch {}
    }
    move(normalized(id,x,y,'pointermove'));
    return true;
  }
  function finish(id, cancelled = false) {
    const point = points.get(id);
    if (!point) return;
    if (point.moved && !cancelled) suppressClickUntil = performance.now() + 650;
    points.delete(id);
    end(normalized(id,point.x,point.y,cancelled?'pointercancel':'pointerup'));
    if (!points.size) mode = null;
  }
  function cancel() {
    for (const id of [...points.keys()]) finish(id,true);
    suppressClickUntil = 0;
    mode = null;
  }
  listen(element,'pointerdown',event=>{
    if (!enabled() || mode === 'touch' || !accepts(event.target) || event.button > 0) return;
    mode = 'pointer';
    begin(event.pointerId,event.clientX,event.clientY,event.target);
  });
  // Window pointer events keep a drag alive when a webview rejects pointer capture.
  // There is no global touchmove blocker; native touch listeners stay on the globe.
  listen(window,'pointermove',event=>{
    if (mode === 'pointer') update(event.pointerId,event.clientX,event.clientY);
  });
  for (const type of ['pointerup','pointercancel','lostpointercapture']) {
    listen(window,type,event=>{if(mode==='pointer')finish(event.pointerId,type!=='pointerup');});
  }
  listen(element,'touchstart',event=>{
    if (!enabled() || !accepts(event.target)) return;
    // Some in-app browsers expose PointerEvent but only deliver reliable TouchEvents.
    // Prefer actual native touches when they arrive, without processing both streams.
    if (mode === 'pointer') cancel();
    mode = 'touch';
    for (const touch of Array.from(event.changedTouches)) {
      begin('touch-'+touch.identifier,touch.clientX,touch.clientY,event.target);
    }
  },{passive:true});
  listen(element,'touchmove',event=>{
    if (mode !== 'touch') return;
    let moved = false;
    for (const touch of Array.from(event.changedTouches)) {
      moved = update('touch-'+touch.identifier,touch.clientX,touch.clientY) || moved;
    }
    if (moved && event.cancelable) event.preventDefault();
  },{passive:false});
  for (const type of ['touchend','touchcancel']) {
    listen(element,type,event=>{
      if (mode !== 'touch') return;
      for (const touch of Array.from(event.changedTouches)) finish('touch-'+touch.identifier,type==='touchcancel');
    },{passive:true});
  }
  listen(element,'click',event=>{
    if (event.isTrusted && performance.now() < suppressClickUntil) {
      event.preventDefault();event.stopImmediatePropagation();
    }
  },true);
  listen(element,'keydown',event=>{
    if(event.key==='Enter'||event.key===' ')suppressClickUntil=0;
  },true);
  return {cancel,dispose(){cancel();removers.forEach(remove=>remove());}};
}
