// The same timing drives the WebGL viewer and Sculta's four poster layers.
export function orchard() {
  const parent=document.querySelector('#orchard'), fruit=document.querySelector('#fruit')
  const btn=document.querySelector('#split'), pause=document.querySelector('#freeze')
  const motion=matchMedia('(prefers-reduced-motion: reduce)')
  const canvas=document.querySelector('#fruit-canvas')
  const shade=parent.querySelector('.shade')
  let paused=motion.matches, seen=false, time=0, frame=0, last=0, block=false, hold, viewer
  let open=motion.matches, s=open?1:0, speed=0, next=.64
  let scroll=0, target=0, rotation=0, look=0, pitch=0, drift=0
  const opening=document.querySelector('#top')
  const labelsRu=['яблоко','апельсин','киви']
  const keys=['apple','orange','kiwi']
  const selector=[...document.querySelectorAll('.picker button')]
  const poster=parent.querySelector('.apple-poster')
  const pictures=[...poster.querySelectorAll('.sliver')]
  const posterTravel=[[-.12,-.045,.045,.12],[-.13,-.06,.04,.13]]
  const state={}
  let width=0,height=0,boxW=0,boxH=0,posterId=0,posterTween
  let loading=false,generation=0,liveX=0,liveY=0,pendingBurst=false
  const sparks=[]
  let id=0, was=0, change=1, direction=1, impact=0, intro=motion.matches?1:0, anchor=0, delay=6.9
  let aim=0, x=0, front=false, lastTarget=0, inertia=0, drawError=false
  const pauseTime=()=>{anchor=time;delay=11.2;next=time+5.25}
  // Kept at the first fallback until a non-WebGL visitor needs another
  // flavour. The GL viewer never requests the other eight poster layers.
  function showPoster(){
    if(posterId===id)return
    posterId=id
    const prefix=id?keys[id]:'piece'
    pictures.forEach((pic,k)=>{pic.src='img/'+prefix+(3-k)+'.webp'})
    posterTween?.cancel()
    if(!motion.matches&&poster.animate)posterTween=poster.animate(
      [{opacity:.23,transform:'rotate(-24deg) scale(.71)'},{opacity:1,transform:'rotate(-8deg) scale(1)'}],
      {duration:570,easing:'ease-out'})
  }
  function choose(n,manual){
    if(n===id){
      if(manual)swap()
      return
    }
    // On a quick change of mind the previous fruit is still dominant.
    // Keep it on screen instead of flashing an intermediate selection.
    if(change>.32)was=id
    id=n
    target=0
    inertia=0
    direction=(id+3-was)%3===1?1:-1
    change=motion.matches||was===id?1:0
    impact=motion.matches?0:1
    open=true
    anchor=time
    delay=manual?10.4:6.42
    next=time+(manual?5.25:4.15)
    labels()
    glints()
    wake()
  }
  selector.forEach((button,i)=>{
    button.onclick=()=>choose(i,true)
    button.onkeydown=e=>{
      const n=e.key==='ArrowLeft'?(i+2)%3:e.key==='ArrowRight'?(i+1)%3:e.key==='Home'?0:e.key==='End'?2:-1
      if(n<0)return
      e.preventDefault()
      selector[n].focus({preventScroll:true})
      if(n!==id)choose(n,true)
    }
  })
  opening.addEventListener('pointermove',e=>{
    if(e.pointerType!=='mouse'||paused||motion.matches)return
    aim=(e.clientX/innerWidth-.55)*1.62
    wake()
  },{passive:true})
  opening.addEventListener('pointerleave',()=>{if(!paused)aim=0})
  function labels(){
    const label=(open?'Собрать ':'Разделить ')+labelsRu[id]
    if(opening.dataset.taste!==keys[id])opening.dataset.taste=keys[id]
    opening.classList.toggle('still',paused)
    parent.setAttribute('aria-label','Интерактивная сцена, '+labelsRu[id])
    selector.forEach((button,i)=>button.setAttribute('aria-pressed',String(i===id)))
    fruit.setAttribute('aria-label',label)
    btn.lastElementChild.textContent=label
    pause.classList.toggle('hold',paused)
    pause.setAttribute('aria-label',paused?'Включить анимацию':'Приостановить анимацию')
    parent.classList.toggle('is-paused',paused)
  }
  function wake(){
    if(!frame && seen && width && height && !document.hidden)frame=requestAnimationFrame(loop)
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
    inertia=0
    pauseTime()
    target+=(e.key==='ArrowRight'?1:-1)*.52
    wake()
  }
  function pauseScene(value){
    paused=value
    if(paused){
      inertia=0
      aim=x
      target=rotation
      look=0
      pitch=drift
      clearGlints()
      posterTween?.cancel()
    }else{
      look=pitch=aim=0
    }
    labels()
    last=0
    wake()
  }
  pause.onclick=()=>pauseScene(!paused)
  motion.addEventListener('change',()=>pauseScene(motion.matches))
  fruit.onpointerdown=e=>{
    if(!e.isPrimary||e.button!==0||!height)return
    block=false
    inertia=0
    lastTarget=target
    hold={start:e.clientX,rot:target,id:e.pointerId,diameter:height}
    fruit.setPointerCapture(e.pointerId)
  }
  fruit.onpointermove=e=>{
    if(!e.isPrimary||!height)return
    if(hold&&hold.id===e.pointerId){
      const dx=e.clientX-hold.start
      if(Math.abs(dx)>5)block=true
      if(block){
        target=hold.rot+dx*6.28/hold.diameter
        inertia=paused?0:Math.max(-7,Math.min(7,(target-lastTarget)*11))
        lastTarget=target
        pauseTime()
      }
    }
    if(!paused && !motion.matches){
      look=(e.offsetX/height-.5)*.8
      pitch=(e.offsetY/height-.5)*.29
    }
    wake()
  }
  fruit.onlostpointercapture=fruit.onpointercancel=fruit.onpointerup=e=>{
    if(hold?.id===e.pointerId)hold=null
  }
  fruit.onpointerleave=()=>{if(!paused){look=pitch=0;wake()}}
  function clearGlints(){
    pendingBurst=false
    for(const glow of sparks){
      glow.effect.cancel()
      glow.remove()
    }
    sparks.length=0
  }
  function glints(){
    if(motion.matches || paused || !seen||!parent.animate)return
    pendingBurst=true
  }
  function burst(){
    clearGlints()
    for(let i=0;i<11;i++){
      const glow=document.createElement('span')
      glow.className='juice'
      const theta=(i+.5)*Math.PI*2/11, x=Math.cos(theta), y=Math.sin(theta)
      // Animate transforms only. A repeated tap replaces the preceding
      // burst instead of stacking hundreds of animated layout properties.
      const x0=x*.2*boxW,y0=y*.2*boxH
      const dx=x*(.21+.06*Math.cos(i))*boxW,dy=(.03+y*.21)*boxH
      const at=(f,k,a)=>'translate3d('+(x0+dx*f)+'px,'+(y0+dy*f)+'px,0) scale('+k+') rotate('+a+'deg)'
      glow.style.left='50%'
      glow.style.top='51%'
      parent.append(glow)
      const fx=glow.effect=glow.animate([
        {opacity:0,transform:at(0,.1,0)},
        {opacity:.88,transform:at(.42,.53+.63*Math.abs(Math.sin(i*3.4)),60),offset:.42},
        {opacity:0,transform:at(1,.2,150)}
      ],{duration:880+(i%4)*120,delay:35*(i%3),easing:'cubic-bezier(.1,.42,.3,.92)'})
      fx.onfinish=fx.oncancel=()=>glow.remove()
      sparks.push(glow)
    }
  }
  function loop(now){
    frame=0
    if(document.hidden||!seen||!width||!height){last=0;return}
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
    if(pendingBurst)burst()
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
    selector[id]?.style.setProperty('--arc',(progress*360).toFixed(1)+'deg')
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
        state.s=s;state.t=t;state.y=y;state.tilt=tilt-.45*scroll
        state.spin=spin;state.pitch=drift+.25*scroll;state.id=id;state.was=was
        state.progress=change;state.direction=direction;state.impulse=impact
        state.entry=entry;state.aim=x;state.scroll=scroll;state.paused=paused
        state.width=width;state.height=height;state.now=now
        visible=viewer(state)
      }catch{drawError=true}
    }
    if(visible!==front){front=visible;parent.classList.toggle('is-live',front)}
    if(!front){
      showPoster()
      const travel=posterTravel[id?1:0]
      for(let i=0;i<4;i++){
        pictures[i].style.transform='translateY(-50%) translateY('+(travel[i]*height*s).toFixed(2)+'px)'
      }
      poster.style.transform='translateY('+(-y*46).toFixed(3)+'%) rotate('+(-tilt*57+10*Math.sin(spin)+18*scroll).toFixed(3)+'deg)'
    }
    if(!paused&&(Math.abs(liveX-x)+Math.abs(liveY-drift)>.0006)){
      liveX=x;liveY=drift
      parent.style.setProperty('--tilt-x',(x*16).toFixed(2)+'px')
      parent.style.setProperty('--tilt-y',(drift*91).toFixed(2)+'px')
    }
    shade.style.setProperty('--spread',(1-.14*s-y*1.1).toFixed(4))
    if(!paused||change<1||impact>.008||Math.abs(s-to)+Math.abs(speed)+Math.abs(rotation-target-look)+Math.abs(drift-pitch)>.001)wake()
    else last=0
  }
  function onStage(){
    last=0
    if(!seen||document.hidden){
      if(frame)cancelAnimationFrame(frame)
      frame=0
      hold=null
      clearGlints()
      return
    }
    if(!viewer&&!loading)load()
    wake()
  }
  // No width reads in the animation loop. The CSS diameter also changes
  // when the editor resizes a preview frame or the mobile toolbar moves.
  if('ResizeObserver' in window){
    const resize=new ResizeObserver(entries=>{
      for(const entry of entries){
        const rect=entry.contentRect
        if(entry.target===canvas){width=Math.round(rect.width);height=Math.round(rect.height)}
        else {boxW=rect.width;boxH=rect.height}
      }
      wake()
    })
    resize.observe(parent)
    resize.observe(canvas)
  }else{
    const measure=()=>{
      width=canvas.clientWidth;height=canvas.clientHeight
      boxW=parent.clientWidth;boxH=parent.clientHeight
      wake()
    }
    window.addEventListener('resize',measure,{passive:true})
    measure()
  }
  function earlyAsset(name,priority){
    return fetch('model/'+name+'.glb',{priority}).then(r=>r.ok?r.arrayBuffer():null).catch(()=>null)
  }
  async function load(){
    loading=true
    const token=++generation
    try {
      const gl=canvas.getContext('webgl2',{alpha:true,antialias:true,powerPreference:'low-power'})
      if(!gl||gl.isContextLost())return
      const first=earlyAsset('apple','auto')
      const garnish=earlyAsset('garnish','low')
      const {view}=await import('./apple.js?v=14b3ebe2ad40')
      if(token!==generation)return
      const draw=await view(canvas,gl,flavour=>{
        if(token===generation&&(flavour===undefined||flavour===id))wake()
      },first,garnish)
      if(token!==generation){draw.dispose();return}
      viewer=draw
      drawError=false
      wake()
    } catch { if(token===generation)viewer=null }
  }
  canvas.addEventListener('webglcontextlost',e=>{
    e.preventDefault()
    generation++
    viewer?.dispose()
    viewer=null
    front=false
    showPoster()
    parent.classList.remove('is-live')
    wake()
  })
  canvas.addEventListener('webglcontextrestored',()=>{loading=false;onStage()})
  document.addEventListener('visibilitychange',onStage)
  window.addEventListener('resize',wake,{passive:true})
  labels()
  seen=!('IntersectionObserver' in window)||(!location.hash&&!scrollY)
  if('IntersectionObserver' in window)new IntersectionObserver(items=>{
    seen=items[items.length-1].isIntersecting
    onStage()
  }).observe(parent)
  onStage()
}
