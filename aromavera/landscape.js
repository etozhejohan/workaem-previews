// Track the real cover crop so the plume, water and ceramic highlights stay on their subjects.
const TAU=Math.PI*2
const clamp=(t,min=0,max=1)=>Math.max(min,Math.min(max,t))
const mix=(a,b,t)=>a+(b-a)*t
const fractional=t=>t-Math.floor(t)
function softSpot(rgb){
  const tile=document.createElement('canvas')
  tile.width=tile.height=96
  const p=tile.getContext('2d')
  const fill=p.createRadialGradient(48,48,0,48,48,48)
  for(const [position,alpha] of [[0,1],[.18,.79],[.5,.34],[.78,.075],[1,0]])
    fill.addColorStop(position,'rgba('+rgb+','+alpha+')')
  p.fillStyle=fill
  p.fillRect(0,0,96,96)
  return tile
}

export function animateLandscape(hero){
  const layer=hero.querySelector('#landscape')
  const canvas=hero.querySelector('#sky')
  const ctx=canvas.getContext('2d')
  if(!ctx)return
  const motion=matchMedia('(prefers-reduced-motion: no-preference)')
  const mobile=matchMedia('(max-width:700px)')
  const warm=softSpot('255,182,89'), pearl=softSpot('255,239,205'), mist=softSpot('218,236,255')
  let width=0,height=0,sceneWidth=0,sceneHeight=0,left=0,top=0
  let inView=true,paused=false,frame=0,last=0,elapsed=0
  let mx=0,my=0,wind=0,tilt=0,progress=0,active=false
  const motes=Array.from({length:44},()=>({
    x:Math.random(),y:Math.random(),radius:.55+Math.random()**2*1.95,
    phi:Math.random()*TAU,speed:5+Math.random()*15
  }))
  const sparkles=[]
  const x=f=>left+f*sceneWidth,y=f=>top+f*sceneHeight

  function resize(){
    width=layer.clientWidth;height=layer.clientHeight
    const scale=Math.min(1.55,devicePixelRatio||1,Math.sqrt(2350000/(width*height||1)))
    canvas.width=Math.round(width*scale)
    canvas.height=Math.round(height*scale)
    ctx.setTransform(scale,0,0,scale,0,0)
    const ratio=mobile.matches?941/1672:2.2
    sceneWidth=Math.max(width,height*ratio)
    sceneHeight=sceneWidth/ratio
    left=(width-sceneWidth)*(mobile.matches?.54:.58)
    top=(height-sceneHeight)*(mobile.matches?.66:.52)
    progress=clamp(-hero.getBoundingClientRect().top/height)
  }
  function glow(tile,cx,cy,rx,ry,opacity){
    ctx.globalAlpha=clamp(opacity)
    ctx.drawImage(tile,cx-rx,cy-ry,rx*2,ry*2)
  }
  function glint(cx,cy,r,alpha,spin){
    if(alpha<.015||r<.2)return
    glow(warm,cx,cy,r*1.6,r*1.6,alpha*.65)
    ctx.save()
    ctx.translate(cx,cy);ctx.rotate(spin)
    ctx.fillStyle='#fffae7'
    ctx.globalAlpha=clamp(alpha)
    ctx.beginPath()
    ctx.moveTo(0,-r)
    for(let i=0;i<4;i++){
      ctx.quadraticCurveTo(r*.06,-r*.055,r,0)
      ctx.rotate(Math.PI*.5)
    }
    ctx.fill();ctx.restore()
  }

  function flock(t,small){
    const time=(t+2.6)%21
    if(time>13.5)return
    const birdScale=small?.56:Math.min(1.38,width/1270)
    const bx=small?x(.54)-time*width*.038:x(.81)-time*width*.035
    const by=small?y(.468)-Math.sin(time*.23)*22:y(.202)-Math.sin(time*.22)*46
    const opacity=clamp(Math.min(time/2,(13.5-time)/2.3))*(small?.7:.84)
    ctx.fillStyle='#192832'
    for(const [i,[ox,oy,s]] of [[0,0,1.18],[39,-14,.89],[75,-19,.72],[23,14,.91],[49,23,.68],[96,-15,.52]].entries()){
      const amp=Math.sin(t*5.7+i*2.7+Math.sin(t+i))*.8
      const beat=Math.cos(t*.95+i*.7)>.15?amp:.24+amp*.12
      const wing=-(2.4+beat*6.8)
      ctx.save()
      ctx.globalAlpha=opacity
      ctx.translate(bx+(ox+Math.sin(t+i)*4)*birdScale,by+(oy+Math.sin(1.65*t+i)*2.1)*birdScale)
      ctx.rotate(-.16+Math.sin(t*.8+i)*.13);ctx.scale(birdScale*s,birdScale*s)
      ctx.beginPath()
      ctx.moveTo(-11,wing)
      ctx.quadraticCurveTo(-4.3,wing-.4,0,-.8)
      ctx.quadraticCurveTo(4.5,wing-1.6,11.8,wing*.85)
      ctx.quadraticCurveTo(5.5,wing*.86,1.5,1.2)
      ctx.lineTo(-.9,1.75)
      ctx.quadraticCurveTo(-5.3,wing+.8,-11,wing)
      ctx.fill()
      ctx.restore()
    }
  }
  function shimmer(t,small){
    const spots=small?[[.733,.572],[.867,.704],[.314,.701],[.69,.67],[.52,.641]]:
      [[.815,.26],[.898,.515],[.637,.52],[.802,.455],[.736,.427]]
    for(const [i,[u,v]] of spots.entries()){
      const phase=fractional(t/8+i*.38196)
      if(phase>.165)continue
      const value=Math.sin(phase*Math.PI/.165)**2
      glint(x(u),y(v),(small?12:19)*Math.sqrt(value),value*.94,.1+phase*2)
    }
  }

  function dust(t,small){
    for(let j=0;j<(small?22:motes.length);j++){
      const {x:x0,y:y0,radius,phi,speed}=motes[j]
      const v=fractional(y0-t*speed/height)
      const cx=(small?.03:.24)*width+x0*width*(small?.96:.77)+Math.sin(phi+t*.71)*19+wind*18
      const cy=height*v
      const alpha=clamp(Math.sin(v*Math.PI)*(.5+.45*Math.sin(phi+t*1.97)))
      glow(warm,cx,cy,radius*6,radius*6,alpha*.52)
      ctx.beginPath();ctx.arc(cx,cy,radius,0,TAU)
      ctx.fillStyle='#ffe1a3';ctx.globalAlpha=alpha
      ctx.fill()
    }
  }
  function paint(now){
    frame=0
    const delta=now-last
    if(delta>=32){
      last=now
      const dt=Math.min(.066,delta/1000)
      elapsed+=dt
      const t=elapsed,small=mobile.matches, winter=document.documentElement.classList.contains('winter')
      wind=mix(wind,mx,dt*4.6);tilt=mix(tilt,my,dt*4.6)
      const gain=1+.075*progress+Math.sin(t*.43)*.005
      layer.style.transform=`translate3d(${-wind*7}px,${progress*height*.098-tilt*6}px,0) scale(${gain})`
      ctx.clearRect(0,0,width,height)
      const custom=hero.classList.contains('customHero')
      if(!custom){
        if(document.documentElement.dataset.studio==='irina'&&!winter)flock(t,small)
        if(t>1.1)shimmer(t-1.1,small)
        glow(winter?mist:warm,x(small?.71:.814),y(small?.505:.192),width*.27,height*.27,.17+Math.sin(t*1.3)*.07)
      }
      if(!winter)dust(t,small)
      for(let i=sparkles.length-1;i>=0;i--){
        const p=sparkles[i]
        p.age+=dt
        const a=p.age/p.life
        if(a>=1){sparkles.splice(i,1);continue}
        glint(p.x+p.vx*a,p.y+p.vy*a+19*a*a,p.r*(1-a),Math.sin(Math.PI*Math.sqrt(a)),p.spin+a)
      }
      ctx.globalAlpha=1
    }
    frame=requestAnimationFrame(paint)
  }
  function refresh(){
    cancelAnimationFrame(frame)
    frame=0
    if(!motion.matches){
      ctx.clearRect(0,0,width,height)
      layer.style.transform=''
      sparkles.length=0
      return
    }
    if(inView&&!document.hidden&&!paused){last=performance.now();frame=requestAnimationFrame(paint)}
  }
  function onFox(e){
    if(hero.classList.contains('customHero')||e.target.closest('button,a,.leadText,.topbar'))return false
    const r=layer.getBoundingClientRect()
    const u=((e.clientX-r.left)*width/r.width-left)/sceneWidth
    const v=((e.clientY-r.top)*height/r.height-top)/sceneHeight
    return mobile.matches?
      (u>.29&&u<.91&&v>.68&&v<.85)||(u>.4&&u<.855&&v>.55&&v<=.68):
      (u>.61&&u<.91&&v>.49&&v<.84)||(u>.666&&u<.869&&v>.234&&v<=.49)
  }
  let previous=0
  hero.addEventListener('pointermove',e=>{
    if(e.pointerType==='touch'||!inView)return
    const r=layer.getBoundingClientRect()
    const a=(e.clientX-r.left)/r.width,b=(e.clientY-r.top)/r.height
    const over=onFox(e)
    if(active!==over){active=over;hero.classList.toggle('overFox',over)}
    if(!motion.matches)return
    mx=(a-.5)*2;my=(b-.5)*2
    if(e.timeStamp-previous<43||e.target.closest('nav,button,a,.leadText'))return
    previous=e.timeStamp
    if(sparkles.length<23)sparkles.push({x:a*width,y:b*height,r:(over?8:4)+Math.random()*6,vx:Math.random()*16-8,vy:-9-Math.random()*22,age:0,life:.45+Math.random()*.42,spin:Math.random()})
  },{passive:true})
  hero.addEventListener('pointerleave',()=>{mx=my=0;active=false;hero.classList.remove('overFox')})
  hero.addEventListener('click',e=>{if(onFox(e)&&!window.getSelection()?.toString())hero.querySelector('#open3d').click()})
  window.addEventListener('scroll',()=>{if(inView)progress=clamp(-hero.getBoundingClientRect().top/height)},{passive:true})
  document.addEventListener('visibilitychange',refresh)
  motion.addEventListener('change',refresh)
  mobile.addEventListener('change',resize)
  new ResizeObserver(resize).observe(layer)
  new MutationObserver(()=>{paused=!!document.querySelector('dialog[open]');refresh()}).observe(document.querySelector('#modal'),{attributes:true,attributeFilter:['open']})
  new IntersectionObserver(([entry])=>{
    inView=entry.isIntersecting
    if(inView)progress=clamp(-hero.getBoundingClientRect().top/height)
    hero.classList.toggle('outside',!inView)
    refresh()
  }).observe(hero)
  resize();refresh()
}
