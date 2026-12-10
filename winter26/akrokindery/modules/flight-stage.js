// Body angles are absolute in the athlete's local sagittal plane, in degrees.
// Each row is time, torso pitch, thigh, shin, upper arm, forearm and shoe pitch.
const poses = [
  [0,     7,  80,  96,  96,  71,   0],
  [.09,  16,  62, 107, 118, 101,   0],
  [.19,  36,  22, 126, 151, 174,   0],
  [.25,  13,  66, 104,  -1, -28,   1],
  [.29,   4,  86,  84, -68, -79,  18],
  [.37,  15,  23, 105, -58, -82,  15],
  [.45,  31, -59, 115,  65, 143,   9],
  [.57,  31, -65, 112,  65, 143,   9],
  [.64,  17, -19, 100, -11,  27,   0],
  [.72,   9,  72,  94, -18, -38,   0],
  [.79,  30,  32, 123,  19, -13,   0],
  [.91,  10,  72, 102,  74,  44,   0],
  [1,     7,  80,  96,  96,  71,   0],
];
const rad = Math.PI / 180;
const tau = Math.PI * 2;
const clamp = value => Math.max(0, Math.min(1, value));
const ease = t => t * t * (3 - 2 * t);
const duration = 4500;
const bodyScale = 1.66;
const instances = new WeakMap();
const shapes = {
  shirt: new Path2D('M-8 2 Q-6-10 -10-24 Q-14-38 -8-49 Q-5-55 2-55 L9-53 Q16-47 15-37 Q15-25 10-15 L12-1 Q1 3-8 2Z'),
  shirtShadow: new Path2D('M-8-44 Q-4-38-4-31 Q-7-21 1-13 L-2-2 L-8 1 Q-7-10-10-24 Q-12-34-8-44Z'),
  shirtFold: new Path2D('M-5-8 L9-16 M1-5 L8-7'),
  shorts: new Path2D('M-8-3 Q2 0 11-4 L14 5 L8 11 L-6 10 L-11 5Z'),
  head: new Path2D('M-8-62 Q-10-70-6-76 Q0-82 8-77 Q12-74 11-68 L14-63 L16-61 L12-59 Q13-51 8-51 L4-52 L3-46 L-5-50 L-3-58Z'),
  hair: new Path2D('M-8-60 Q-12-62-10-67 Q-13-69-10-73 Q-12-77-7-79 Q-5-84 0-81 Q3-85 7-81 Q13-82 13-77 Q17-74 12-70 L9-70 L8-74 Q4-71 0-72 L-2-66 L-4-67 L-5-62Z'),
  ear: new Path2D('M-4-66 Q-8-70-8-65 Q-8-62-5-62'),
  face: new Path2D('M7-68 L10-68 M9-55 L12-56'),
  chest: new Path2D('M2-49 L10-51 M-7-46 Q-4-48-2-48'),
  shoe: new Path2D('M-4-3 L3-3 L5-1 L8-1 L11 1 L15 1.8 Q17 2 17 4 L-5 4 Q-6 2-4-3Z'),
};
const bright = {
  ink:'#221b1d', hair:'#271f22', skin:'#e0a57b', hand:'#f0b78a', backSkin:'#a46d52',
  shirt:'#ff5d31', shade:'#c83f23', seam:'#ffae78', shorts:'#d4d7cf',
  pants:'#f2f0df', rearPants:'#aaa99f', stitch:'#787974', shoe:'#4f4c49', sole:'#f4ede0',
};
const print = {
  ink:'#c58060', hair:'#673e31', skin:'#89583f', hand:'#a16a49', backSkin:'#80513c',
  shirt:'#99553d', shade:'#59392e', seam:'#b17655', shorts:'#96674d',
  pants:'#a16c50', rearPants:'#86543c', stitch:'#bd8964', shoe:'#694535', sole:'#ae7959',
};

function poseAt(t) {
  const end = poses.findIndex(frame => frame[0] >= t);
  if (end <= 0) return poses[0].slice(1);
  const a = poses[end - 1], b = poses[end];
  const mix = ease((t - a[0]) / (b[0] - a[0]));
  return a.slice(1).map((value, i) => value + (b[i + 1] - value) * mix);
}

function joint(x,y,angle,length) {
  return [x + Math.cos(angle * rad) * length, y + Math.sin(angle * rad) * length];
}

function fillShape(ctx, shape, fill, outline, weight = .85) {
  ctx.fillStyle = fill;
  ctx.fill(shape);
  if (outline) {
    ctx.strokeStyle = outline;
    ctx.lineWidth = weight;
    ctx.stroke(shape);
  }
}

function line(ctx, color, width, ...points) {
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.beginPath();
  ctx.moveTo(points[0], points[1]);
  for (let i=2;i<points.length;i+=2) ctx.lineTo(points[i], points[i+1]);
  ctx.stroke();
}

// Each limb piece has a shaped muscle belly and a tapered joint.
function limb(ctx, start, angle, length, root, belly, tip, fill, edge, detail) {
  ctx.save();
  ctx.translate(...start);
  ctx.rotate(angle * rad);
  ctx.beginPath();
  ctx.moveTo(-2, -root);
  ctx.bezierCurveTo(length*.27,-belly, length*.75,-tip-1, length,-tip);
  ctx.quadraticCurveTo(length+tip*.7,0,length,tip);
  ctx.bezierCurveTo(length*.65,tip*.85,length*.27,belly*.88,-2,root);
  ctx.quadraticCurveTo(-root,0,-2,-root);
  ctx.fillStyle=fill;
  ctx.fill();
  ctx.strokeStyle=edge;
  ctx.lineWidth=.85;
  ctx.stroke();
  if (detail) line(ctx, detail, .8, length*.18,-root*.52, length*.46,-belly*.55, length*.78,-tip*.72);
  ctx.restore();
  return joint(...start,angle,length);
}

function leg(ctx, thigh, shin, foot, rear, p, tuck) {
  const hip = rear ? [-3,1] : [3,0];
  const knee = limb(ctx,hip,thigh + (rear ? 10+tuck*8 : 0),36,8,10,5.5,
    rear ? p.rearPants : p.pants,p.ink,rear ? null : p.stitch);
  const ankle = limb(ctx,knee,shin - (rear ? 9+tuck*7 : 0),36,5.1,7,3.2,
    rear ? p.rearPants : p.pants,p.ink,rear ? null : p.stitch);
  ctx.save();
  ctx.translate(...ankle);
  ctx.rotate((foot + (rear ? -3 : 0))*rad);
  fillShape(ctx, shapes.shoe, p.shoe, p.ink);
  line(ctx,p.sole,1.3,-4.5,3.3,15.6,3.3);
  line(ctx,p.seam,.95,4,-.7,7,.2);
  ctx.restore();
}

function arm(ctx, shoulder, upper, fore, rear, p, tuck) {
  const angle = upper + (rear ? -13 + 19*tuck : 0);
  const elbow = joint(...shoulder,angle,24);
  const cuff = joint(...shoulder,angle,10);
  limb(ctx,cuff,angle,14,4.6,5.4,3.2,rear ? p.backSkin : p.skin,p.ink);
  const wrist = limb(ctx,elbow,fore + (rear ? -16 : 0),22,3.6,4.8,2.4,
    rear ? p.backSkin : p.hand,p.ink);
  limb(ctx,shoulder,angle,10,6.6,7.3,5.5,rear ? p.shade : p.shirt,p.ink);
  ctx.save();
  ctx.translate(...wrist);
  ctx.rotate((fore + (rear ? -16 : 0))*rad);
  ctx.beginPath();
  ctx.moveTo(-1,-2);ctx.quadraticCurveTo(3,-3.3,6,-2);ctx.lineTo(9,-.4);
  ctx.quadraticCurveTo(9.4,.8,4,1.6);ctx.quadraticCurveTo(6,4.2,3,3.2);
  ctx.lineTo(-1,1.6);ctx.closePath();
  ctx.fillStyle=rear?p.backSkin:p.hand;ctx.fill();ctx.strokeStyle=p.ink;ctx.lineWidth=.75;ctx.stroke();
  ctx.restore();
}

function athlete(ctx, x, y, angle, pose, scale, palette, opacity=1) {
  const [pitch, thigh, shin, upper, fore, foot]=pose;
  const tuck=clamp((40-thigh)/90);
  ctx.save();
  ctx.globalAlpha=opacity;
  ctx.translate(x,y);
  ctx.scale(scale,scale);
  ctx.rotate(angle);
  ctx.translate(-2,10);
  const shoulder = joint(0,0,pitch-90,48);
  arm(ctx,[shoulder[0]-5,shoulder[1]+1],upper,fore,true,palette,tuck);
  leg(ctx,thigh,shin,foot,true,palette,tuck);
  ctx.save();
  ctx.rotate(pitch*rad);
  fillShape(ctx,shapes.shorts,palette.shorts,palette.ink);
  fillShape(ctx,shapes.shirt,palette.shirt,palette.ink);
  fillShape(ctx,shapes.shirtShadow,palette.shade);
  ctx.strokeStyle=palette.seam;ctx.lineWidth=1;ctx.stroke(shapes.chest);
  ctx.strokeStyle=palette.shade;ctx.lineWidth=1;ctx.stroke(shapes.shirtFold);
  fillShape(ctx,shapes.head,palette.skin,palette.ink);
  fillShape(ctx,shapes.hair,palette.hair,palette.ink);
  ctx.fillStyle=palette.skin;ctx.fill(shapes.ear);ctx.lineWidth=.65;ctx.strokeStyle=palette.ink;
  ctx.stroke(shapes.ear);ctx.stroke(shapes.face);
  ctx.restore();
  leg(ctx,thigh,shin,foot,false,palette,tuck);
  arm(ctx,shoulder,upper,fore,false,palette,tuck);
  ctx.restore();
}

function footDepth(pose) {
  return 36*(Math.sin(pose[1]*rad)+Math.sin(pose[2]*rad))+Math.sin(pose[5]*rad)*15+4;
}
const liftOff = .29, touchDown = .72;
const launchDepth = footDepth(poseAt(liftOff)), landDepth = footDepth(poseAt(touchDown));

function sample(t, ground, center, travel) {
  const phase=clamp((t-liftOff)/(touchDown-liftOff));
  const pose=poseAt(t);
  const airborne = t>liftOff && t<touchDown;
  const height = 4*phase*(1-phase)*101;
  const depth=airborne ? launchDepth+(landDepth-launchDepth)*phase : footDepth(pose);
  return {
    x:center+travel*(phase-t),
    y:ground-(depth+10)*bodyScale-height,
    angle:tau*ease(phase),
    pose,
  };
}

function printStage(ctx, w, h, t, frozen, winter) {
  const floor=h*.88, center=w*.52, travel=Math.min(w*.57,360);
  const neutral=winter?'#a2bbb6':'#b99b80';
  const hot=winter?'#a4edd8':'#ff7848';
  ctx.lineCap='round';ctx.lineJoin='round';
  // Fading track markings ground the moving camera and reconnect at each loop.
  ctx.save();
  ctx.globalAlpha=.16;
  line(ctx,neutral,.8,0,floor+.4,w,floor+.4);
  for(let i=0;i<18;i++) {
    const gap=travel/7;
    const x=(i-2)*gap-(t*travel)%gap;
    line(ctx,neutral,.8,x,floor+5,x-16,floor+24);
  }
  ctx.restore();
  const launch=center+travel*(0-t), landing=center+travel*(1-t);
  const dx=landing-launch;
  ctx.save();
  ctx.beginPath();ctx.setLineDash([2,7]);ctx.lineWidth=1;ctx.strokeStyle=neutral;ctx.globalAlpha=.32;
  ctx.moveTo(launch,floor-43);
  ctx.bezierCurveTo(launch+dx*.22, floor-289, landing-dx*.29,floor-296,landing,floor-47);
  ctx.stroke();ctx.restore();
  // Two monochrome exposures keep the sequence legible even as a still.
  const ghostOpacity = frozen ? .53 : .30;
  for(const [x,phase] of [[launch,.19],[landing,.79]]) {
    const pose=poseAt(phase);
    ctx.save();ctx.translate(x, floor);
    athlete(ctx,0,-(footDepth(pose)+10)*1.25,0,pose,1.25,print,ghostOpacity);
    ctx.restore();
  }
  const state=sample(t,floor,center,travel);
  const air=clamp((t-liftOff)/(touchDown-liftOff));
  const lift=Math.sin(Math.PI*air);
  ctx.save();ctx.translate(state.x,floor-.2);
  ctx.scale(1,.17);
  const shadow=ctx.createRadialGradient(0,0,1,0,0,56-18*lift);
  shadow.addColorStop(0,'rgba(9,8,8,.75)');shadow.addColorStop(1,'rgba(9,8,8,0)');
  ctx.fillStyle=shadow;ctx.beginPath();ctx.arc(0,0,56-18*lift,0,tau);ctx.fill();ctx.restore();
  if(lift>.1) {
    const around=state.angle-.9;
    ctx.save();ctx.translate(state.x,state.y);
    ctx.globalAlpha=lift*.64;ctx.lineWidth=2;ctx.strokeStyle=hot;
    ctx.beginPath();ctx.ellipse(0,0,84,67,-.23,around,around+1.6);ctx.stroke();
    ctx.globalAlpha=lift*.22;ctx.lineWidth=1;
    ctx.beginPath();ctx.ellipse(0,0,90,74,-.23,around-.48,around+1.85);ctx.stroke();
    ctx.restore();
  }
  // An expanding floor ripple marks contact and fades into the track.
  if(t>touchDown && t<.88) {
    const age=(t-touchDown)/(.88-touchDown);
    ctx.save();ctx.globalAlpha=(1-age)*.55;ctx.strokeStyle=hot;ctx.lineWidth=1.1;
    ctx.beginPath();ctx.ellipse(landing,floor+1,13+age*61,2+age*7,0,0,tau);ctx.stroke();ctx.restore();
  }
  athlete(ctx,state.x,state.y,state.angle,state.pose,bodyScale,bright);
}

export function initFlightStage(host) {
  if (!host || !('ResizeObserver' in window) || !('IntersectionObserver' in window)) return null;
  if (instances.has(host)) return instances.get(host);
  const canvas=document.createElement('canvas');
  canvas.setAttribute('aria-hidden','true');
  const ctx=canvas.getContext('2d');
  if (!ctx) return null;
  host.classList.add('ak-flight');
  host.append(canvas);
  const motion=window.matchMedia('(prefers-reduced-motion: reduce)');
  let visible=false, paused=document.documentElement.dataset.motion==='paused';
  let playbackRate = host.dataset.playbackRate === '0.5' ? .5 : 1;
  let elapsed=duration*.41, lastTime=null, nextDraw=0, frame=0, width=0, height=0, ratio=1;
  function draw() {
    if (!width || !height) return;
    const scale=Math.min(width/510,height/380);
    ctx.setTransform(ratio*scale,0,0,ratio*scale,0,0);
    const w=width/scale, h=height/scale;
    ctx.clearRect(0,0,w,h);
    const t=motion.matches ? .462 : (elapsed%duration)/duration;
    printStage(ctx,w,h,t,motion.matches,document.documentElement.dataset.season==='winter');
  }
  function tick(now) {
    if(lastTime!==null) elapsed+=Math.min(now-lastTime,80)*playbackRate;
    lastTime=now;
    if (now >= nextDraw) {
      draw();
      nextDraw=now+1000/45-2;
    }
    frame=requestAnimationFrame(tick);
  }
  function sync() {
    cancelAnimationFrame(frame);frame=0;lastTime=null;nextDraw=0;
    if (!visible || document.hidden || !width || !height) return;
    draw();
    if (!motion.matches && !paused) frame=requestAnimationFrame(tick);
  }
  function resize() {
    width=host.clientWidth;height=host.clientHeight;
    ratio=Math.min(window.devicePixelRatio || 1,1.75);
    if(width && height) {
      canvas.width=Math.round(width*ratio);canvas.height=Math.round(height*ratio);
    }
    sync();
  }
  function onPause(event) {paused=Boolean(event.detail?.paused);sync();}
  function onRate(event) {
    const rate = Number(event.detail?.rate);
    if (rate === .5 || rate === 1) playbackRate = rate;
  }
  const resizeObserver=new ResizeObserver(resize);
  const visibility=new IntersectionObserver(entries=>{visible=entries[0].isIntersecting;sync();});
  const season=new MutationObserver(()=>{if(visible && !document.hidden) draw();});
  season.observe(document.documentElement,{attributes:true,attributeFilter:['data-season']});
  visibility.observe(host);resizeObserver.observe(host);
  document.addEventListener('visibilitychange',sync);
  document.addEventListener('akro:motion',onPause);
  host.addEventListener('akro:rate',onRate);
  motion.addEventListener('change',sync);
  function destroy() {
    cancelAnimationFrame(frame);
    visibility.disconnect();resizeObserver.disconnect();season.disconnect();
    document.removeEventListener('visibilitychange',sync);
    document.removeEventListener('akro:motion',onPause);
    host.removeEventListener('akro:rate',onRate);
    motion.removeEventListener('change',sync);
    canvas.remove();host.classList.remove('ak-flight');instances.delete(host);
  }
  instances.set(host,destroy);
  return destroy;
}
