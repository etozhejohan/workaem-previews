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
  const opening=document.querySelector('#top')
  const labelsRu=['яблоко','апельсин','киви']
  const keys=['apple','orange','kiwi']
  const selector=[...document.querySelectorAll('.picker button')]
  const poster=parent.querySelector('.apple-poster')
  const pictures=[...poster.querySelectorAll('.sliver')]
  let id=0, was=0, change=1, direction=1, impact=0, intro=motion.matches?1:0, anchor=0, delay=6.9
  let aim=0, x=0, front=false, lastTarget=0, inertia=0, drawError=false
  const pauseTime=()=>{anchor=time;delay=11.2;next=time+5.25}
  function choose(n,manual){
    if(n===id){
      if(manual)swap()
      return
    }
    was=id
    id=n
    target=0
    inertia=0
    direction=(id+3-was)%3===1?1:-1
    change=motion.matches?1:0
    impact=motion.matches?0:1
    open=true
    anchor=time
    delay=manual?10.4:6.42
    next=time+(manual?5.25:4.15)
    const prefix=id?keys[id]:'piece'
    pictures.forEach((pic,k)=>{pic.src='img/'+prefix+(3-k)+'.webp'})
    if(!motion.matches&&!front&&poster.animate)poster.animate([{opacity:.23,transform:'rotate(-24deg) scale(.71)'},{opacity:1,transform:'rotate(-8deg) scale(1)'}],{duration:570,easing:'ease-out'})
    labels()
    glints()
    wake()
  }
  selector.forEach((button,i)=>{button.onclick=()=>choose(i,true)})
  opening.addEventListener('pointermove',e=>{
    if(e.pointerType!=='mouse'||paused||motion.matches)return
    aim=(e.clientX/innerWidth-.55)*1.62
    wake()
  },{passive:true})
  opening.addEventListener('pointerleave',()=>{aim=0})
  function labels(){
    const label=(open?'Собрать ':'Разделить ')+labelsRu[id]
    opening.dataset.taste=keys[id]
    opening.classList.toggle('still',paused)
    parent.setAttribute('aria-label','Интерактивная сцена, '+labelsRu[id])
    for(const [i,button] of selector.entries())button.setAttribute('aria-pressed',String(i===id))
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
    pauseTime()
    impact=motion.matches?0:1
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
    inertia=0
    lastTarget=target
    hold={start:e.clientX,rot:target,id:e.pointerId}
    fruit.setPointerCapture(e.pointerId)
  }
  fruit.onpointermove=e=>{
    if(!e.isPrimary)return
    const box=fruit.getBoundingClientRect()
    if(hold) {
      const dx=e.clientX-hold.start
      if(Math.abs(dx)>5)block=true
      if(block){
        target=hold.rot+dx*6.28/box.width
        inertia=Math.max(-7,Math.min(7,(target-lastTarget)*11))
        lastTarget=target
        pauseTime()
      }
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
    if(motion.matches || paused || !seen||!parent.animate)return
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
      if(!hold && time-anchor>=delay){
        choose((id+1)%3,false)
      }else if(!hold && time>=next){
        open=!open
        next=time+(open?3.15:2.48)
        labels()
        if(open)glints()
      }
    }
    if(!motion.matches){
      intro=paused?1:Math.min(1,intro+dt/1.26)
      change=Math.min(1,change+dt/.95)
      impact*=Math.exp(-dt*3.86)
    }else{intro=change=1;impact=0}
    const to=open?1:0, snap=motion.matches
    if(!paused&&!hold){
      target+=inertia*dt
      inertia*=Math.exp(-dt*4.52)
    }
    const progress=Math.min(1,(time-anchor)/delay)
    if(!paused||snap)selector[id]?.style.setProperty('--arc',progress*360+'deg')
    x+=(aim-x)*Math.min(1,dt*5.2)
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
    const spin=scroll*2.15+rotation+.73*Math.sin(t*1.03)-.93*Math.exp(-t*2.35)+.14+x*.75
    const entry=1-(1-intro)**3
    let visible=false
    if(viewer && !drawError){
      try{
        visible=viewer({s,t,y,tilt:tilt-.45*scroll,spin,pitch:drift+.25*scroll,
          id,was,progress:change,direction,impulse:impact,entry,aim:x,scroll,paused})
      }catch{drawError=true}
    }
    if(visible!==front){front=visible;parent.classList.toggle('is-live',front)}
    if(!front){
      set('--s',s.toFixed(3));set('--angle',(-tilt*57+10*Math.sin(spin)+18*scroll)+'deg')
      set('--breathe',-y*46+'%')
    }
    if(!paused){
      parent.style.setProperty('--tilt-x',x*16+'px')
      parent.style.setProperty('--tilt-y',drift*91+'px')
    }
    set('--spread',String(1-.14*s-y*1.1))
    if(!paused||change<1||impact>.008||Math.abs(s-to)+Math.abs(speed)+Math.abs(rotation-target-look)+Math.abs(drift-pitch)>.001)wake()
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
      const {view}=await import('./apple.js?v=7fb2bab89922')
      viewer=await view(canvas,gl,wake)
      drawError=false
      wake()
    } catch { viewer=null }
  }
  canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();front=false;parent.classList.remove('is-live');viewer=null;wake()})
  canvas.addEventListener('webglcontextrestored',load)
  load()
}
