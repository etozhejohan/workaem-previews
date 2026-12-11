// Both gears use the same tooth pitch. The second follows the pitch ratio.
const TAU = Math.PI * 2;
const gearModule = 5.2;
const viewAngle = -.35, tilt = .59;
const cosine = Math.cos(viewAngle), sine = Math.sin(viewAngle);

function wheel(teeth, x, holes) {
  const pitch = teeth * gearModule / 2;
  const outline = new Path2D(), aperture = new Path2D();
  const points = [];
  for (let tooth = 0; tooth < teeth; tooth++) {
    // Sample one rounded spur tooth between successive root fillets.
    for (const [phase, radius] of [
      [-.50,-1],[-.34,-1],[-.295,-.84],[-.25,-.28],[-.19,.47],[-.13,.94],
      [-.10,1],[.10,1],[.13,.94],[.19,.47],[.25,-.28],[.295,-.84],[.34,-1],
    ]) {
      const a = TAU * (tooth + phase) / teeth, r = pitch + radius * gearModule;
      points.push([r*Math.cos(a),r*Math.sin(a)]);
    }
  }
  points.forEach(([px,py],i) => i ? outline.lineTo(px,py) : outline.moveTo(px,py));
  outline.closePath();
  const bores = [[0,0,pitch*.20]];
  for (let i=0; i<holes; i++) {
    const a=TAU*i/holes;
    bores.push([pitch*.53*Math.cos(a),pitch*.53*Math.sin(a),pitch*.175]);
  }
  for (const [px,py,r] of bores) {
    aperture.moveTo(px+r,py); aperture.arc(px,py,r,0,TAU);
  }
  const face = new Path2D(outline);
  face.addPath(aperture);
  return {teeth,x,pitch,outline,bores,face};
}

function floorPoint(x,y) {
  return [155 + cosine*x - sine*y, 99 + tilt*(sine*x + cosine*y)];
}

function drawFloor(ctx,winter) {
  const glow=ctx.createRadialGradient(91,51,2,142,100,175);
  glow.addColorStop(0,winter?'#294e60':'#3b4e4c');
  glow.addColorStop(.64,winter?'#132c3b':'#203537');
  glow.addColorStop(1,'#112528');
  ctx.fillStyle=glow; ctx.fillRect(0,0,320,168);
  ctx.lineWidth=.42; ctx.strokeStyle=winter?'#9ac7de30':'#a7c7b935';
  ctx.beginPath();
  for (let k=-300;k<=300;k+=16) {
    for (const [a,b] of [[floorPoint(k,-350),floorPoint(k,350)],[floorPoint(-350,k),floorPoint(350,k)]]) {
      ctx.moveTo(...a); ctx.lineTo(...b);
    }
  }
  ctx.stroke();
  ctx.strokeStyle='#d3e2d675'; ctx.lineWidth=.65; ctx.beginPath();
  for (const x of [10,310]) for (const y of [10,158]) {
    ctx.moveTo(x-3,y); ctx.lineTo(x+3,y); ctx.moveTo(x,y-3); ctx.lineTo(x,y+3);
  }
  ctx.stroke();
}

const finishes = {
  copper:{top:['#ffce94','#ef934e','#cc622d'],wall:['#934927','#753b26','#5f3529'],rim:'#ffdf9a', groove:'#8b391c75', bore:'#70402a'},
  alloy:{top:['#e4f0e2','#a3c4ba','#72958f'],wall:['#54756c','#45675e','#385650'],rim:'#f1f8d9',groove:'#3d655d80',bore:'#3b5954'},
  frost:{top:['#d4f4ff','#84c9e8','#4b8bac'],wall:['#4b8599','#366276','#274d5e'],rim:'#e3fcff',groove:'#31637e88',bore:'#365e74'},
};

function drawWheel(ctx, gear, angle, elevation, palette) {
  const [x,y] = floorPoint(gear.x,0);
  const phi=viewAngle+angle, c=Math.cos(phi), s=Math.sin(phi);
  const height = gear.teeth > 20 ? 13 : 11;
  const colors=finishes[palette];
  const plane = z => {ctx.translate(x,y-elevation-z);ctx.transform(c,tilt*s,-s,tilt*c,0,0);};
  ctx.save();
  ctx.translate(x+2,y+5); ctx.transform(c,tilt*s,-s,tilt*c,0,0);
  ctx.fillStyle='#07191e7a'; ctx.fill(gear.face,'evenodd'); ctx.restore();

  // Extruded teeth and fine build lines are drawn on parallel planes.
  for (let z=0;z<height;z+=1) {
    ctx.save(); plane(z); ctx.fillStyle=colors.wall[z%4===0 ? 2 : z<height/2 ? 1 : 0];
    ctx.fill(gear.face,'evenodd'); ctx.restore();
  }
  ctx.save(); plane(height);
  const sheen=ctx.createLinearGradient(-c*gear.pitch,s*gear.pitch,c*gear.pitch,-s*gear.pitch);
  colors.top.forEach((v,i)=>sheen.addColorStop(i/2,v));
  ctx.fillStyle=sheen; ctx.fill(gear.face,'evenodd');
  ctx.lineWidth=.7; ctx.strokeStyle=colors.rim; ctx.stroke(gear.outline);
  // Engraved pitch rings and drilled holes retain visible depth as the gear turns.
  ctx.strokeStyle=colors.groove;ctx.lineWidth=.55;
  for (const r of [.30,.73,.77,.82]) {
    ctx.beginPath();ctx.arc(0,0,gear.pitch*r,0,TAU);ctx.stroke();
  }
  for (const [px,py,r] of gear.bores) {
    ctx.beginPath();ctx.arc(px,py,r+.7,0,TAU);ctx.stroke();
    ctx.save();ctx.beginPath();ctx.arc(px,py,r,0,TAU);ctx.clip();
    // Draw the far inner wall, leaving the central opening transparent.
    for (let d=1;d<=4;d++) {
      ctx.beginPath();ctx.arc(px+s*d,py+c*d,r,Math.PI*.98-phi,TAU-phi);
      ctx.strokeStyle=colors.bore;ctx.lineWidth=1.6;ctx.stroke();
    }
    ctx.restore();
  }
  // A tiny index mark makes the relative speed legible even for symmetric gears.
  ctx.beginPath();ctx.moveTo(gear.pitch*.82,-1);ctx.lineTo(gear.pitch*.94,0);ctx.lineTo(gear.pitch*.82,1.4);
  ctx.closePath();ctx.fillStyle=colors.bore;ctx.fill();
  ctx.restore();
}

export function mountGearStudy(figure) {
  const canvas=figure.querySelector('canvas'), button=figure.querySelector('button');
  const label=button.querySelector('span'), ctx=canvas.getContext('2d',{alpha:false});
  if (!ctx || !window.Path2D) { figure.hidden=true;return () => {}; }
  const big=wheel(26,-42,6), small=wheel(16,-42+(26+16)*gearModule/2,4);
  const reduced=matchMedia('(prefers-reduced-motion: reduce)'), events=new AbortController();
  const {signal}=events;
  let visible=false, entered=false, frame=0, angle=-.31, elapsed=0, last=0;
  let playing=false, assembling=false, base=angle, width=0, height=0;

  function draw(fraction=1) {
    if (!width || !height) return;
    ctx.setTransform(width/320,0,0,height/168,0,0);
    const winter=document.body.dataset.holiday==='on';
    drawFloor(ctx,winter);
    const lift=assembling ? (1-fraction)**3 : 0;
    drawWheel(ctx,small,Math.PI/16-angle*26/16,25*lift,'alloy');
    drawWheel(ctx,big,angle,48*lift,winter?'frost':'copper');
  }
  function fit() {
    const rect=canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const ratio=Math.min(2,window.devicePixelRatio || 1);
    width=Math.round(rect.width*ratio);height=Math.round(rect.height*ratio);
    if(canvas.width!==width) canvas.width=width;
    if(canvas.height!==height) canvas.height=height;
    draw();
  }
  function caption() {
    const text=playing?'Пауза':reduced.matches?'Повернуть на зуб':'Запустить';
    label.textContent=text;
    button.setAttribute('aria-label',playing?'Пауза во вращении шестерён':reduced.matches?'Повернуть на зуб обе шестерни':'Запустить вращение шестерён');
    button.toggleAttribute('data-playing',playing);
  }
  function stop() {
    cancelAnimationFrame(frame);frame=0;playing=false;assembling=false;
    caption();draw();
  }
  function tick(now) {
    frame=0;
    if(!playing || !visible || document.hidden || reduced.matches) { stop();return; }
    if(last) elapsed+=Math.min(90,now-last);
    last=now;
    const t=Math.min(1,elapsed/(assembling ? 2050 : 3800));
    const ease=t*t*(3-2*t);
    angle=base+(assembling ? .54 : TAU/3)*ease;
    draw(Math.min(1,t*1.7));
    if(t<1) frame=requestAnimationFrame(tick);
    else stop();
  }
  function start(assembly) {
    if(!visible || document.hidden || playing) return;
    if(reduced.matches) { if(!assembly) angle+=TAU/26;draw();return; }
    playing=true;assembling=assembly;elapsed=0;last=0;base=angle;caption();
    frame=requestAnimationFrame(tick);
  }
  button.disabled=false;caption();fit();
  button.addEventListener('click',()=>playing?stop():start(false),{signal});
  const intersection='IntersectionObserver' in window ? new IntersectionObserver(entries=>{
    visible=entries[entries.length-1].isIntersecting;
    if(!visible) stop();
    else {
      draw();
      if(!entered && !document.hidden) {entered=true;start(true);}
    }
  },{threshold:.12}):null;
  if(intersection) intersection.observe(figure);else visible=true;
  const resize='ResizeObserver' in window ? new ResizeObserver(fit):null;
  if(resize) resize.observe(canvas);else window.addEventListener('resize',fit,{signal});
  reduced.addEventListener('change',stop,{signal});
  document.addEventListener('visibilitychange',()=>{if(document.hidden) stop();},{signal});
  const theme=new MutationObserver(()=>{if(visible) draw();});
  theme.observe(document.body,{attributes:true,attributeFilter:['data-holiday']});
  return ()=>{events.abort();intersection?.disconnect();resize?.disconnect();theme.disconnect();cancelAnimationFrame(frame);};
}
