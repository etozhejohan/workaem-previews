// Fine illuminated dust, independent from the product viewer.
export function landscape(){
  const lead=document.querySelector('#top')
  const layer=lead.querySelector('.canopy')
  const reduced=matchMedia('(prefers-reduced-motion: reduce)')
  const canvas=document.createElement('canvas')
  canvas.className='motes'
  layer.append(canvas)
  const brush=canvas.getContext('2d')
  if(!brush)return
  let width=0,height=0,frame=0,last=0,show=true,t=0,x=0,y=0,tx=0,ty=0
  let particles=[]
  const trail=[]
  function size(){
    width=lead.clientWidth;height=lead.clientHeight
    const ratio=Math.min(1.38,devicePixelRatio)
    canvas.width=width*ratio;canvas.height=height*ratio
    brush.setTransform(ratio,0,0,ratio,0,0)
    particles=Array.from({length:Math.min(92,width/13)},(_,i)=>({
      u:Math.random(),v:Math.random(),freq:.25+Math.random()*.7,z:.4+Math.random()*.6,
      radius:i%11===1?2.45+Math.random()*1.7:.63+Math.random()*.77
    }))
  }
  function wake(){
    if(!frame&&show&&!document.hidden&&!reduced.matches&&!lead.classList.contains('still'))frame=requestAnimationFrame(flow)
  }
  function flow(now){
    frame=0
    if(reduced.matches||document.hidden||!show||lead.classList.contains('still'))return
    const dt=Math.min(.09,(now-last)/1000)
    if(dt<.028){wake();return}
    t+=dt;last=now;x+=(tx-x)*.12;y+=(ty-y)*.12
    if(Math.abs(x-tx)+Math.abs(y-ty)>.005){
      layer.style.setProperty('--pointer-x',x*40+'px')
      layer.style.setProperty('--pointer-y',y*27+'px')
    }
    brush.clearRect(0,0,width,height)
    brush.fillStyle=lead.dataset.taste==='orange'?'#ffda7c':'#ebffbb'
    for(const [j,p] of particles.entries()){
      const px=width*p.u+32*Math.sin(p.freq*t+p.v*31)+x*32*p.z
      const py=(height*(p.v+1)-(t*19*p.z)%(height+12))%height+9*Math.sin(p.freq*t)+y*19*p.z
      const alpha=.18+.17*Math.sin(t*1.77+p.freq*j)
      brush.globalAlpha=alpha*p.z
      brush.beginPath();brush.arc(px,py,p.radius,0,Math.PI*2);brush.fill()
    }
    for(let i=trail.length-1;i>=0;i--){
      const dot=trail[i]
      dot.age+=dt
      if(dot.age>.96){trail.splice(i,1);continue}
      const u=dot.age
      const xx=dot.x+dot.dx*u,yy=dot.y+dot.dy*u+51*u*u
      const d=(1-u)*dot.size
      brush.globalAlpha=.72*(1-u)
      brush.beginPath();brush.moveTo(xx,yy-d)
      brush.quadraticCurveTo(xx+.13*d,yy,xx+d,yy);brush.quadraticCurveTo(xx,yy+.13*d,xx,yy+d)
      brush.quadraticCurveTo(xx-.13*d,yy,xx-d,yy);brush.quadraticCurveTo(xx,yy-.13*d,xx,yy-d);brush.fill()
    }
    wake()
  }
  let phase=0
  lead.addEventListener('pointermove',ev=>{
    if(reduced.matches||lead.classList.contains('still')||ev.pointerType!=='mouse')return
    tx=ev.clientX/width-.5;ty=(ev.clientY+scrollY)/height-.5
    if(++phase%4===0&&trail.length<19)trail.push({x:ev.clientX,y:ev.clientY+scrollY,dx:Math.sin(phase*5)*21,dy:-19-41*Math.random(),age:0,size:2+Math.random()*5})
    wake()
  },{passive:true})
  lead.addEventListener('pointerleave',()=>{tx=ty=0})
  reduced.addEventListener('change',()=>{brush.clearRect(0,0,width,height);wake()})
  new MutationObserver(wake).observe(lead,{attributeFilter:['class']})
  new IntersectionObserver(([e])=>{show=e.isIntersecting;wake()}).observe(lead)
  window.addEventListener('resize',()=>{size();wake()},{passive:true})
  document.addEventListener('visibilitychange',wake)
  size();wake()
}
