// Fine illuminated dust, independent from the product viewer.
let current

export function landscape(){
  const lead=document.querySelector('#top')
  const layer=lead?.querySelector('.canopy')
  if(current && current.layer===layer && current.canvas.isConnected)return current.remove
  current?.remove()
  if(!layer)return
  const muted=matchMedia('(prefers-reduced-motion: reduce), print, (forced-colors: active)')
  const canvas=document.createElement('canvas')
  canvas.className='motes'
  canvas.setAttribute('aria-hidden','true')
  const brush=canvas.getContext('2d')
  if(!brush)return
  layer.append(canvas)
  const controller=new AbortController()
  const passive={signal:controller.signal,passive:true}
  let width=0,height=0,ratio=0,frame=0,last=0,show=true,t=0,x=0,y=0,tx=0,ty=0
  let resize=true,phase=0,lastDot=-Infinity
  const particles=[], trail=[]
  const step=1000/30
  const colors=['#ebffbb','#ffda7c']
  // Round particles and four-point sparks share two small raster stamps per colour.
  const palette=colors.map(color=>{
    const sheet=document.createElement('canvas')
    sheet.width=64
    sheet.height=32
    const c=sheet.getContext('2d')
    c.fillStyle=color
    c.beginPath()
    c.arc(16,16,15.5,0,Math.PI*2)
    c.fill()
    c.translate(48,16)
    c.beginPath()
    c.moveTo(0,-16)
    c.quadraticCurveTo(2,0,16,0)
    c.quadraticCurveTo(0,2,0,16)
    c.quadraticCurveTo(-2,0,-16,0)
    c.quadraticCurveTo(0,-2,0,-16)
    c.fill()
    return sheet
  })
  function size(){
    resize=false
    const w=layer.clientWidth,h=layer.clientHeight
    if(!w || !h)return
    const dpr=Math.min(1.38,devicePixelRatio||1,Math.sqrt(2300000/(w*h)))
    if(w===width&&h===height&&ratio===dpr)return
    width=w;height=h;ratio=dpr
    canvas.width=Math.round(width*ratio)
    canvas.height=Math.round(height*ratio)
    brush.setTransform(canvas.width/width,0,0,canvas.height/height,0,0)
    // Preserve the field during toolbar and device rotation resizes.
    const count=Math.min(92,Math.floor(width/13))
    particles.length=Math.min(count,particles.length)
    while(particles.length<count)particles.push({
      u:Math.random(),v:Math.random(),freq:.25+Math.random()*.7,z:.4+Math.random()*.6,
      radius:particles.length%11===1?2.45+Math.random()*1.7:.63+Math.random()*.77
    })
  }
  function wake(){
    if(!show||document.hidden||muted.matches||lead.classList.contains('still')){
      cancelAnimationFrame(frame)
      last=frame=0
      return
    }
    if(!frame)frame=requestAnimationFrame(flow)
  }
  function flow(now){
    frame=0
    if(!show||document.hidden||muted.matches||lead.classList.contains('still'))return
    const elapsed=last?now-last:step
    if(elapsed+.5<step){wake();return}
    const delta=Math.floor((elapsed+.5)/step)*step
    last=last?last+delta:now
    if(resize)size()
    if(!width||!height)return
    const dt=Math.min(.09,delta/1000)
    t+=dt
    const gap=Math.abs(x-tx)+Math.abs(y-ty)
    if(gap){
      const mix=gap<.005?1:1-Math.exp(-dt*3.84)
      x+=(tx-x)*mix;y+=(ty-y)*mix
      layer.style.setProperty('--pointer-x',(x*40).toFixed(2)+'px')
      layer.style.setProperty('--pointer-y',(y*27).toFixed(2)+'px')
    }
    brush.clearRect(0,0,width,height)
    const atlas=palette[lead.dataset.taste==='orange'?1:0]
    for(let j=0;j<particles.length;j++){
      const p=particles[j]
      const px=width*p.u+32*Math.sin(p.freq*t+p.v*31)+x*32*p.z
      const py=((height+24)*(p.v+1)-(t*19*p.z)%(height+24))%(height+24)-12+9*Math.sin(p.freq*t)+y*19*p.z
      brush.globalAlpha=(.18+.17*Math.sin(t*1.77+p.freq*j))*p.z
      const r=p.radius
      brush.drawImage(atlas,0,0,32,32,px-r,py-r,2*r,2*r)
    }
    for(let i=trail.length-1;i>=0;i--){
      const dot=trail[i]
      dot.age+=dt
      if(dot.age>.96){trail.splice(i,1);continue}
      const u=dot.age
      const xx=dot.x+dot.dx*u,yy=dot.y+dot.dy*u+51*u*u
      const d=(1-u)*dot.size
      brush.globalAlpha=.72*(1-u)
      brush.drawImage(atlas,32,0,32,32,xx-d,yy-d,2*d,2*d)
    }
    wake()
  }
  lead.addEventListener('pointermove',ev=>{
    if(!show||!width||!height||muted.matches||lead.classList.contains('still')||ev.pointerType!=='mouse')return
    const py=ev.clientY+scrollY
    tx=ev.clientX/width-.5;ty=py/height-.5
    // Keep spacing independent of the mouse polling rate.
    if(ev.timeStamp-lastDot>=52&&trail.length<19){
      lastDot=ev.timeStamp
      trail.push({x:ev.clientX,y:py,dx:Math.sin(++phase*5)*21,dy:-19-41*Math.random(),age:0,size:2+Math.random()*5})
    }
  },passive)
  lead.addEventListener('pointerleave',()=>{tx=ty=0},passive)
  muted.addEventListener('change',()=>{
    brush.clearRect(0,0,width,height)
    trail.length=0
    tx=ty=x=y=0
    layer.style.removeProperty('--pointer-x')
    layer.style.removeProperty('--pointer-y')
    wake()
  },passive)
  const pause=new MutationObserver(wake)
  pause.observe(lead,{attributeFilter:['class']})
  function visibility(){
    // Offscreen CSS keyframes (especially the filtered rays) otherwise keep
    // compositing over the rest of the page. Pause, don't reset their timelines.
    lead.classList.toggle('curtain-rest',!show||document.hidden)
    wake()
  }
  const view='IntersectionObserver' in window?new IntersectionObserver(([e])=>{
    if(controller.signal.aborted)return
    show=e.isIntersecting
    visibility()
  }):null
  view?.observe(lead)
  function measure(){resize=true;wake()}
  const box='ResizeObserver' in window?new ResizeObserver(measure):null
  box?.observe(layer)
  window.addEventListener('resize',measure,passive)
  document.addEventListener('visibilitychange',visibility,passive)
  function remove(){
    if(current?.remove!==remove)return
    current=null
    show=false
    controller.abort()
    view?.disconnect()
    box?.disconnect()
    pause.disconnect()
    cancelAnimationFrame(frame)
    lead.classList.remove('curtain-rest')
    canvas.remove()
    canvas.width=canvas.height=0
    layer.style.removeProperty('--pointer-x')
    layer.style.removeProperty('--pointer-y')
  }
  current={canvas,layer,remove}
  visibility()
  return remove
}
