const mounts = new WeakMap();
const interactionArea = '#showpiece, .specimen, #calculator, .v3d-surface, .specimen-stage, [data-holiday-stage], .vcalc-screen, [data-c="canvas"], input[type="range"], canvas, video, dialog';

function crystalStamp(doc) {
  const tile = doc.createElement('canvas');
  tile.width = tile.height = 36;
  const ink = tile.getContext('2d');
  if (!ink) return null;
  ink.translate(18,18);
  ink.strokeStyle = '#e2f5ff';
  ink.lineWidth = 2.4;
  ink.lineCap = 'round';
  for (let arm = 0; arm < 6; arm++) {
    ink.beginPath();
    ink.moveTo(0,0); ink.lineTo(0,-14);
    ink.moveTo(-4,-10); ink.lineTo(0,-7); ink.lineTo(4,-10);
    ink.stroke();
    ink.rotate(Math.PI / 3);
  }
  return tile;
}

/** One decorative viewport canvas, removed together with its timers and listeners on disposal. */
export function mountWinterSnow(doc = document) {
  mounts.get(doc)?.();
  const view = doc.defaultView;
  const canvas = doc.createElement('canvas');
  canvas.className = 'irk-winter-snow';
  canvas.setAttribute('aria-hidden','true'); canvas.inert = true;
  doc.body.append(canvas);
  const ctx = canvas.getContext('2d');
  if (!ctx) { canvas.remove(); return () => {}; }

  const reduced = view.matchMedia('(prefers-reduced-motion: reduce)');
  const hiddenByMedia = view.matchMedia('(forced-colors: active), print');
  const lean = view.matchMedia('(max-width: 700px), (pointer: coarse)').matches || (view.navigator.hardwareConcurrency || 8) <= 4 || !!view.navigator.connection?.saveData;
  const controller = new view.AbortController();
  const passive = {signal:controller.signal, passive:true, capture:true};
  const held = new Set();
  const stamp = crystalStamp(doc);
  let frame = 0, wake = 0, settle = 0;
  let previous = 0, time = 0, scrolling = false, suspended = false, disposed = false;
  let width = 0, height = 0;
  let dirty = true;
  let flakes = [];

  function resize() {
    dirty = false;
    const w = Math.max(1, canvas.clientWidth || view.innerWidth);
    const h = Math.max(1, canvas.clientHeight || view.innerHeight);
    const dpr = Math.min(view.devicePixelRatio || 1, lean ? 1 : 1.4, Math.sqrt(1400000 / (w*h)));
    if (canvas.width === Math.round(w*dpr) && canvas.height === Math.round(h*dpr) && width === w && height === h) return;
    width = w; height = h;
    canvas.width = Math.round(w*dpr); canvas.height = Math.round(h*dpr);
    ctx.setTransform(canvas.width/w,0,0,canvas.height/h,0,0);
    const count = Math.max(19,Math.min(lean ? 44 : 96,Math.round(w*h / (lean ? 12600 : 12500))));
    flakes = Array.from({length:count}, (_, index) => {
      const depth = Math.random();
      return {x:Math.random() * (w+28)-14,y:Math.random() * (h+24)-12,
        phase:Math.random() * Math.PI*2, drift:4 + depth*11, speed:14 + depth*22,
        radius:.68 + depth*1.16, alpha:.28 + depth*.43, crystal:index%12 === 3};
    });
  }
  function draw(delta) {
    if (dirty) resize();
    time += delta;
    ctx.clearRect(0,0,width,height);
    const wind = 4 + 3*Math.sin(time*.19);
    for (const flake of flakes) {
      flake.y += flake.speed*delta;
      flake.x += wind*delta;
      if (flake.y > height+10) flake.y = -10;
      if (flake.x > width+14) flake.x = -14;
      const x = flake.x + flake.drift*Math.sin(time*.38 + flake.phase);
      ctx.globalAlpha = flake.alpha;
      if (flake.crystal && stamp) {
        const diameter = 4.5 + flake.radius*2.7;
        ctx.drawImage(stamp,x-diameter/2,flake.y-diameter/2,diameter,diameter);
      } else {
        ctx.fillStyle = '#eefaff';
        ctx.beginPath();
        ctx.arc(x,flake.y,flake.radius,0,Math.PI*2);
        ctx.fill();
      }
    }
    ctx.globalAlpha = 1;
  }
  function clearLoop() {
    if (frame) view.cancelAnimationFrame(frame);
    view.clearTimeout(wake);
    wake = frame = previous = 0;
  }
  function paused() {
    return disposed || suspended || doc.hidden || hiddenByMedia.matches || scrolling || held.size > 0;
  }
  function tick(now) {
    frame = 0;
    if (paused() || reduced.matches) { sync(); return; }
    draw(previous ? Math.min((now-previous)/1000,.10) : 0);
    previous = now;
    // Wait between paints, instead of asking the browser for every display refresh.
    wake = view.setTimeout(() => {
      wake = 0;
      if (paused() || reduced.matches) sync();
      else frame = view.requestAnimationFrame(tick);
    }, lean ? 34 : 24);
  }
  function sync() {
    if (paused() || reduced.matches || !view.requestAnimationFrame) {
      clearLoop();
      const quiet = reduced.matches || !view.requestAnimationFrame;
      canvas.dataset.motion = quiet ? 'static' : 'paused';
      if (dirty && !doc.hidden && !hiddenByMedia.matches && !suspended && !disposed && !scrolling) draw(0);
      return;
    }
    canvas.dataset.motion = 'running';
    if (!frame && !wake) frame = view.requestAnimationFrame(tick);
  }
  function settleScroll() {
    view.clearTimeout(settle);
    scrolling = true;
    sync();
    settle = view.setTimeout(() => { scrolling = false; settle = 0; sync(); },180);
  }
  function down(event) {
    if (event.button !== 0 || !event.target.closest?.(interactionArea)) return;
    held.add(event.pointerId);
    sync();
  }
  function up(event) {
    if (held.delete(event.pointerId)) sync();
  }
  function clearInput() {
    held.clear(); scrolling = false;
    view.clearTimeout(settle);
    settle = 0;
  }
  function visibility() {
    if (doc.hidden) clearInput();
    sync();
  }
  view.addEventListener('resize',()=>{ dirty = true; sync(); },passive);
  view.addEventListener('scroll',settleScroll,passive);
  view.addEventListener('wheel',settleScroll,passive);
  view.addEventListener('touchmove',settleScroll,passive);
  view.addEventListener('pointerdown',down,passive);
  // During a touch drag the image can hand implicit capture to its viewer.
  // Only release the snow pause when the physical pointer ends.
  for (const type of ['pointerup','pointercancel']) view.addEventListener(type,up,passive);
  view.addEventListener('keydown',e => {
    if (e.target.closest?.(interactionArea) && /^(Arrow|Home$|End$)/.test(e.key)) settleScroll();
  },passive);
  view.addEventListener('blur',()=>{ clearInput(); suspended = true; sync(); },{signal:controller.signal});
  view.addEventListener('focus',()=>{ suspended = false; sync(); },{signal:controller.signal});
  view.addEventListener('pagehide',()=>{ clearInput(); suspended = true; sync(); },passive);
  view.addEventListener('pageshow',()=>{ suspended = false; sync(); },passive);
  doc.addEventListener('visibilitychange',visibility,passive);
  reduced.addEventListener('change',sync,{signal:controller.signal});
  hiddenByMedia.addEventListener('change',sync,{signal:controller.signal});
  sync();
  function dispose() {
    if (disposed) return;
    disposed = true;
    controller.abort();
    clearInput(); clearLoop();
    canvas.remove();
    mounts.delete(doc);
  }
  mounts.set(doc,dispose);
  return dispose;
}

