// The same timing drives the WebGL viewer and Sculta's four poster layers.
export function orchard() {
  const parent=document.querySelector('#orchard'), fruit=document.querySelector('#fruit')
  const btn=document.querySelector('#split'), pause=document.querySelector('#freeze')
  const motion=matchMedia('(prefers-reduced-motion: reduce)')
  const canvas=document.querySelector('#fruit-canvas')
  const set=(name,value)=>parent.style.setProperty(name,value)
  let paused=motion.matches, seen=true, time=0, frame=0, last=0, block=false, hold, viewer
  let open=motion.matches, s=open?1:0, speed=0, next=.64
  let scroll=0, target=0, rotation=0, look=0, pitch=0, drift=0
  function labels(){
    const label=open?'Собрать яблоко':'Разделить яблоко'
    fruit.setAttribute('aria-label',label)
    btn.lastElementChild.textContent=label
    pause.classList.toggle('hold',paused)
    pause.setAttribute('aria-label',paused?'Включить анимацию':'Приостановить анимацию')
    parent.classList.toggle('is-paused',paused)
  }
  function wake(){
    if(!frame && seen && !document.hidden)frame=requestAnimationFrame(loop)
  }
  function swap(){
    open=!open
    next=time+6.6
    glints()
    labels()
    wake()
  }
  btn.onclick=swap
  fruit.onclick=e=>{if(!block||e.detail===0)swap();block=false}
  fruit.onkeydown=e=>{
    if(!['ArrowLeft','ArrowRight'].includes(e.key))return
    e.preventDefault()
    target+=(e.key==='ArrowRight'?1:-1)*.52
    wake()
  }
  pause.onclick=()=>{paused=!paused;labels();last=0;wake()}
  motion.addEventListener('change',()=>{paused=motion.matches;labels();wake()})
  fruit.onpointerdown=e=>{
    if(!e.isPrimary||e.button!==0)return
    block=false
    hold={start:e.clientX,rot:target,id:e.pointerId}
    fruit.setPointerCapture(e.pointerId)
  }
  fruit.onpointermove=e=>{
    if(!e.isPrimary)return
    const box=fruit.getBoundingClientRect()
    if(hold) {
      const dx=e.clientX-hold.start
      if(Math.abs(dx)>5)block=true
      if(block)target=hold.rot+dx*6.28/box.width
    }
    if(!paused && !motion.matches){
      look=((e.clientX-box.left)/box.width-.5)*.8
      pitch=((e.clientY-box.top)/box.height-.5)*.29
    }
    wake()
  }
  fruit.onpointercancel=fruit.onpointerup=()=>{hold=null}
  fruit.onpointerleave=()=>{look=pitch=0;wake()}
  function glints(){
    if(motion.matches || paused || !seen)return
    for(let i=0;i<11;i++){
      const glow=document.createElement('span')
      glow.className='juice'
      const theta=(i+.5)*Math.PI*2/11, x=Math.cos(theta), y=Math.sin(theta)
      parent.append(glow)
      const fx=glow.animate([
        {left:(50+x*20)+'%',top:(51+y*20)+'%',opacity:0,transform:'scale(.1) rotate(0)'},
        {opacity:.88,transform:'scale('+(.53+.63*Math.abs(Math.sin(i*3.4)))+') rotate(60deg)',offset:.42},
        {left:(50+x*(41+6*Math.cos(i)))+'%',top:(54+y*41)+'%',opacity:0,transform:'scale(.2) rotate(150deg)'}
      ],{duration:880+(i%4)*120,delay:35*(i%3),easing:'cubic-bezier(.1,.42,.3,.92)'})
      fx.onfinish=fx.oncancel=()=>glow.remove()
    }
  }
  function loop(now){
    frame=0
    if(document.hidden||!seen){last=0;return}
    const dt=last?Math.min(.105,(now-last)/1000):.016
    last=now
    if(!paused){
      time+=dt
      if(time>=next && !hold){ open=!open;next=time+(open?4.25:3.3);labels();if(open)glints() }
    }
    const to=open?1:0, snap=motion.matches&&paused
    if(snap){s=to;speed=0}
    else for(let j=0;j<4;j++){
      speed+=((to-s)*41-speed*10.4)*dt*.25
      s+=speed*dt*.25
    }
    const a=snap?1:1-Math.exp(-dt*10)
    rotation+=(target+look-rotation)*a
    drift+=(pitch-drift)*a
    const t=time, y=Math.sin(t*1.94)*.057, tilt=.12+.103*Math.sin(t*.92)+.14*s
    if(!paused && !motion.matches)scroll=Math.max(0,Math.min(1,scrollY/innerHeight))
    const spin=scroll*2.15+rotation+.49*Math.sin(t*.83)-.78*Math.exp(-t*2.35)+.14
    if(viewer) viewer({s,t,y,tilt:tilt-.45*scroll,spin,pitch:drift+.25*scroll})
    else{
      set('--s',s.toFixed(3));set('--angle',(-tilt*57+10*Math.sin(spin)+18*scroll)+'deg')
      set('--breathe',-y*46+'%')
    }
    set('--spread',String(1-.14*s-y*1.1))
    if(!paused||Math.abs(s-to)+Math.abs(speed)+Math.abs(rotation-target-look)+Math.abs(drift-pitch)>.001)wake()
    else last=0
  }
  if('IntersectionObserver' in window)new IntersectionObserver(items=>{seen=items[0].isIntersecting;wake()}).observe(parent)
  document.addEventListener('visibilitychange',wake)
  window.addEventListener('resize',wake,{passive:true})
  labels()
  wake()
  async function load(){
    const gl=canvas.getContext('webgl2',{alpha:true,antialias:true,powerPreference:'low-power'})
    if(!gl)return
    try {
      const {view}=await import('./apple.js')
      viewer=await view(canvas,gl)
      parent.classList.add('is-live')
      wake()
    } catch { viewer=null }
  }
  canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();parent.classList.remove('is-live');viewer=null;wake()})
  canvas.addEventListener('webglcontextrestored',load)
  load()
}
