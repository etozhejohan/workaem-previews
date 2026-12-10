import { drawAthlete } from './athlete-art.js';
import { flipTiming, sampleFlip } from './flip-pose.js?v=blond';

const mounted = new WeakMap();
const tau = Math.PI * 2;
const traceSteps = 144;
let reference;

function worldPoint(frame, point) {
  const cos = Math.cos(frame.angle), sin = Math.sin(frame.angle);
  return [frame.x + point[0] * cos - point[1] * sin,
          frame.y + point[0] * sin + point[1] * cos];
}

// Measure the entire sequence, including the hand above the head at takeoff.
// All screen sizes then use the same fixed camera and the same contact line.
function measureSequence() {
  const toes = [];
  let top = 0, side = 0;
  for (let i = 0; i <= traceSteps; i++) {
    const frame = sampleFlip(i / traceSteps);
    const {head, near, far} = frame.pose;
    for (const point of [head, near.wrist, far.wrist, near.toe, far.toe, near.knee, far.knee, near.elbow, far.elbow]) {
      const [x,y] = worldPoint(frame,point);
      const margin = point === head ? 18 : 10;
      top = Math.max(top, margin - y);
      side = Math.max(side, Math.abs(x) + margin);
    }
    toes.push(worldPoint(frame, near.toe));
  }
  return {top,side,toes};
}

function drawFloor(ctx, width, tint) {
  ctx.save();
  ctx.strokeStyle = tint;
  ctx.lineWidth = .75;
  ctx.globalAlpha = .26;
  ctx.beginPath();
  ctx.moveTo(-width / 2, 1);
  ctx.lineTo(width / 2, 1);
  ctx.stroke();
  ctx.globalAlpha = .13;
  ctx.beginPath();
  for (let x = -24 * Math.ceil(width / 48); x < width / 2; x += 24) {
    ctx.moveTo(x, 6);
    ctx.lineTo(x - 5, 13);
  }
  ctx.stroke();
  ctx.restore();
}

function drawTrace(ctx, t, tint) {
  const start = Math.max(flipTiming.takeoff, t - .075);
  if (t <= start || t >= flipTiming.landing) return;
  const first = Math.ceil(start * traceSteps), last = Math.floor(t * traceSteps);
  const coords = reference.toes;
  ctx.save();
  ctx.strokeStyle = tint;
  ctx.lineCap = 'round';
  for (let i = first + 1; i <= last; i++) {
    const fraction = (i / traceSteps - start) / (t - start);
    ctx.lineWidth = .5 + fraction * .7;
    ctx.globalAlpha = .08 + fraction * .42;
    ctx.beginPath();
    ctx.moveTo(...coords[i - 1]);
    ctx.lineTo(...coords[i]);
    ctx.stroke();
  }
  ctx.restore();
}

function figure(ctx, state, theme = 'color') {
  ctx.save();
  ctx.translate(state.x,state.y);
  ctx.rotate(state.angle);
  drawAthlete(ctx,state.pose,theme);
  ctx.restore();
}

function drawScene(ctx, width, height, dpr, t, still, winter) {
  const floor = height * .817;
  const scale = Math.min(floor / (reference.top + 10), width / (2 * reference.side + 35));
  const frame = sampleFlip(t);
  const tint = winter ? '#b5e8dd' : '#fb9e6d';
  ctx.setTransform(dpr,0,0,dpr,0,0);
  ctx.clearRect(0,0,width,height);
  ctx.translate(width * .5,floor);
  ctx.scale(scale,scale);
  const worldWidth = width / scale;
  drawFloor(ctx,worldWidth,tint);

  ctx.save();
  ctx.translate(frame.x,1);
  ctx.scale(1,.125);
  const radius = 32 + 13 * frame.air;
  const shadow = ctx.createRadialGradient(0,0,0,0,0,radius);
  shadow.addColorStop(0,'rgba(8,7,9,' + (.67 - .36 * frame.air) + ')');
  shadow.addColorStop(1,'rgba(8,7,9,0)');
  ctx.fillStyle = shadow;
  ctx.fillRect(-radius,-radius,2 * radius,2 * radius);
  ctx.restore();

  if (still && worldWidth > 385) {
    // Supporting poses are spaced apart on the still plate. Playback has a single silhouette.
    for (const [phase, direction] of [[flipTiming.takeoff - .055,-1],[flipTiming.landing + .035,1]]) {
      ctx.save();
      ctx.translate(direction * Math.min(worldWidth * .31,155),0);
      ctx.scale(.68,.68);
      ctx.globalAlpha = .45;
      figure(ctx,sampleFlip(phase),'ghost');
      ctx.restore();
    }
  }
  drawTrace(ctx,t,tint);
  if (frame.impact > 0) {
    const age = Math.min(1, (t - flipTiming.landing) / .12);
    ctx.save();
    ctx.strokeStyle = tint;
    ctx.globalAlpha = frame.impact * .38;
    ctx.lineWidth = .85;
    ctx.beginPath();
    ctx.ellipse(frame.x,1.3,18 + 36 * age,1.7 + 4 * age,0,0,tau);
    ctx.stroke();
    ctx.restore();
  }
  figure(ctx,frame);
}

export function initFlightStage(host) {
  if (!host || !('ResizeObserver' in window) || !('IntersectionObserver' in window)) return null;
  if (mounted.has(host)) return mounted.get(host);
  const canvas = document.createElement('canvas');
  canvas.setAttribute('aria-hidden','true');
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  reference ??= measureSequence();
  host.classList.add('ak-flight');
  host.append(canvas);

  const root = document.documentElement;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  let width = 0, height = 0, dpr = 1, visible = false;
  let paused = root.dataset.motion === 'paused';
  let rate = host.dataset.playbackRate === '0.5' ? .5 : 1;
  let elapsed = flipTiming.durationMs * .14, previous = null, handle = 0;

  function draw() {
    if (width && height && visible && !document.hidden) {
      const phase = reduced.matches ? flipTiming.showcase : elapsed / flipTiming.durationMs;
      drawScene(ctx,width,height,dpr,phase,reduced.matches,root.dataset.season === 'winter');
    }
  }
  function tick(now) {
    if (previous !== null) elapsed = (elapsed + (now - previous) * rate) % flipTiming.durationMs;
    previous = now;
    draw();
    handle = requestAnimationFrame(tick);
  }
  function sync() {
    cancelAnimationFrame(handle);
    previous = null;
    draw();
    if (visible && width && height && !document.hidden && !paused && !reduced.matches) {
      handle = requestAnimationFrame(tick);
    }
  }
  const resize = new ResizeObserver(() => {
    width = host.clientWidth;
    height = host.clientHeight;
    dpr = Math.min(devicePixelRatio || 1,1.75);
    if (width && height) {
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
    }
    sync();
  });
  const visibility = new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; sync(); });
  const season = new MutationObserver(draw);
  function setPause(event) { paused = Boolean(event.detail?.paused); sync(); }
  function setRate(event) { rate = Number(event.detail?.rate) === .5 ? .5 : 1; }
  resize.observe(host);
  visibility.observe(host);
  season.observe(root,{attributes:true,attributeFilter:['data-season']});
  reduced.addEventListener('change',sync);
  host.addEventListener('akro:rate',setRate);
  document.addEventListener('akro:motion',setPause);
  document.addEventListener('visibilitychange',sync);

  function dispose() {
    cancelAnimationFrame(handle);
    resize.disconnect();
    visibility.disconnect();
    season.disconnect();
    reduced.removeEventListener('change',sync);
    host.removeEventListener('akro:rate',setRate);
    document.removeEventListener('akro:motion',setPause);
    document.removeEventListener('visibilitychange',sync);
    canvas.remove();
    host.classList.remove('ak-flight');
    mounted.delete(host);
  }
  mounted.set(host,dispose);
  return dispose;
}
