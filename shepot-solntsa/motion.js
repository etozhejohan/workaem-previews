const reduced=matchMedia('(prefers-reduced-motion: reduce)')
const ease='cubic-bezier(.16,.84,.23,1)'
const moving=new Set()
function play(node,frames,time,delay=0,easing=ease){
  if(!node||reduced.matches||!node.animate)return
  const effect=node.animate(frames,{duration:time,delay,easing,fill:'backwards'})
  moving.add(effect)
  effect.onfinish=effect.oncancel=()=>moving.delete(effect)
  return effect
}
reduced.addEventListener('change',()=>{
  if(reduced.matches)for(const effect of moving)effect.cancel()
})
function enter(node,offset,delay,duration=720){
  play(node,[{opacity:.04,transform:offset},{opacity:1,transform:'none'}],duration,delay)
}
function watch(nodes,fn){
  if(reduced.matches||!nodes.length)return
  const io=new IntersectionObserver(entries=>{
    let n=0
    for(const entry of entries){
      if(!entry.isIntersecting)continue
      io.unobserve(entry.target)
      fn(entry.target,n++)
    }
  },{rootMargin:'0px 0px -2% 0px'})
  for(const node of nodes)io.observe(node)
  return io
}
export function animateSections(){
  const nodes=[...document.querySelectorAll('.catalogHead, .story,.studioPhoto,.gallery h2,.media,.quotes figure,.faq h2,.questions details,.contactTop,.lower')]
  watch(nodes,(el,i)=>{
    const delay=Math.min(i,4)*62
    if(el.matches('.catalogHead,.contactTop,.story,.lower')){
      for(const [j,part] of [...el.children].entries()){
        if(part.id==='filters'){
          for(const [k,btn] of [...part.children].entries())enter(btn,'translateY(17px) scale(.91)',120+Math.min(k,5)*48,510)
        }else enter(part,el.matches('.story')?'translate3d(-29px,18px,0)':'translateY(32px)',j*90,820)
      }
    }else if(el.matches('.media,.studioPhoto')){
      play(el,[{clipPath:'inset(12% 4% 52% 4% round 64px)',opacity:.3},{clipPath:'inset(0 0 0 0 round 0px)',opacity:1}],980,delay)
      play(el.querySelector('img'),[{transform:'scale(1.24)'},{transform:'scale(1)'}],1370,delay)
      enter(el.querySelector('span'),'translateY(24px)',delay+270)
    }else enter(el,'translateY(26px)',delay)
  })
  // Follow the position of the workshop photograph as it enters and leaves the viewport.
  const frame=document.querySelector('.studioPhoto')
  const photo=frame.querySelector('img')
  let pending=false,show=false
  function move(){
    pending=false
    if(!show||reduced.matches){photo.style.translate='';return}
    const r=frame.getBoundingClientRect()
    const progress=(innerHeight-r.top)/(innerHeight+r.height)
    photo.style.translate='0 '+Math.min(6,Math.max(-6,12*progress-6))+'%'
  }
  function queue(){
    if(!pending&&show){pending=true;requestAnimationFrame(move)}
  }
  new IntersectionObserver(([entry])=>{show=entry.isIntersecting;move()}).observe(frame)
  reduced.addEventListener('change',move)
  window.addEventListener('scroll',queue,{passive:true})
  window.addEventListener('resize',queue,{passive:true})
  // Give pressed buttons a short pulse, centred on the actual point of contact.
  document.addEventListener('pointerdown',e=>{
    if(reduced.matches||e.button!==0)return
    const button=e.target.closest('.pill,.season,.three,.product .add,.floatingCart,.stepper button')
    if(!button||button.disabled)return
    const r=button.getBoundingClientRect()
    const ripple=document.createElement('b')
    ripple.className='touchWave'
    const d=Math.hypot(r.width,r.height)*2
    Object.assign(ripple.style,{width:d+'px',height:d+'px',left:e.clientX-r.left-d/2+'px',top:e.clientY-r.top-d/2+'px'})
    button.append(ripple)
    const animation=play(ripple,[{transform:'scale(.02)',opacity:.38},{transform:'scale(1)',opacity:0}],610)
    if(animation)animation.finished.catch(()=>{}).finally(()=>ripple.remove())
    else ripple.remove()
  },{passive:true})
}

export function animatePanel(panel,type,repeat){
  if(reduced.matches)return
  if(repeat){
    if(type==='basket')enter(panel.querySelector('.total strong'),'translateY(5px) scale(1.1)',0,300)
    return
  }
  if(type==='productView'){
    const img=panel.querySelector('.bigPhoto')
    play(img,[{clipPath:'inset(0 0 22% 0 round 1px 1px 45% 45%)',opacity:.36},{clipPath:'inset(0% round 0%)',opacity:1}],630)
    for(const [i,el] of [...panel.querySelectorAll('.detailInfo>*')].entries())enter(el,'translateY(18px)',60+42*i,510)
  }else if(type==='basket'){
    for(const [i,el] of [...panel.querySelectorAll('li')].entries())enter(el,'translateX(26px)',Math.min(i,5)*60+70,520)
    enter(panel.querySelector('.total'),'translateY(14px)',130,430)
  }else if(type==='lightbox'){
    enter(panel.querySelector('img,video'),'scale(1.06)',0,620)
  }
}

export function initShelf(catalog,filters){
  let observer
  const placePill=()=>{
    const active=filters.querySelector('[aria-pressed=true]')
    if(!active)return
    const {offsetLeft:x,offsetTop:y,offsetWidth:w,offsetHeight:h}=active
    filters.style.setProperty('--pos',`translate3d(${x}px,${y}px,0)`)
    filters.style.setProperty('--fw',w+'px')
    filters.style.setProperty('--fh',h+'px')
    filters.classList.add('liquid')
  }
  new ResizeObserver(placePill).observe(filters)
  document.fonts.ready.then(placePill)
  const before=()=>{
    const old=new Map()
    if(!reduced.matches)for(const btn of catalog.querySelectorAll('.detail'))old.set(btn.dataset.id,btn.getBoundingClientRect())
    return old
  }
  function present(old,firstNew){
    observer?.disconnect()
    placePill()
    if(reduced.matches)return
    const nodes=[...catalog.children].slice(firstNew)
    observer=watch(nodes,(el,i)=>{
      const btn=el.querySelector('.detail')
      const prev=old.get(btn.dataset.id)
      const now=btn.getBoundingClientRect()
      const delay=Math.min(i,4)*55
      if(prev&&prev.top<innerHeight&&prev.bottom>0){
        const dx=prev.left-now.left, dy=prev.top-now.top
        if(Math.abs(dx)+Math.abs(dy)>4){
          play(el,[{transform:`translate3d(${dx}px,${dy}px,0) scale(.96)`},{transform:'none'}],570)
        }else enter(el,'scale(.96)',0,390)
        return
      }
      play(el,[
        {opacity:.08,transform:`perspective(970px) translate3d(0,42px,-55px) rotateX(10deg) rotateZ(${i%2?1.6:-1.6}deg)`},
        {opacity:1,transform:'perspective(970px) translate3d(0,0,0) rotateX(0) rotateZ(0)'}
      ],730,delay)
      play(el.querySelector('.add'),[{scale:'.3',rotate:'-65deg',opacity:0},{scale:'1.1',rotate:'6deg',opacity:1,offset:.71},{scale:'1',rotate:'0deg',opacity:1}],480,delay+180)
    })
  }
  let over
  function reset(){
    if(!over)return
    over.style.removeProperty('transform')
    over.classList.remove('lit')
    over=null
  }
  catalog.addEventListener('pointermove',e=>{
    const pic=e.target.closest('.pic')
    if(!pic||e.pointerType==='touch'||reduced.matches){reset();return}
    if(pic!==over){reset();over=pic;over.classList.add('lit')}
    const b=pic.closest('article').getBoundingClientRect()
    const u=(e.clientX-b.left)/b.width,v=(e.clientY-b.top)/pic.offsetHeight
    pic.style.transform=`perspective(850px) rotateX(${(0.5-v)*10}deg) rotateY(${(u-.5)*12}deg) translateZ(8px)`
    pic.style.setProperty('--shine-x',u*100+'%')
    pic.style.setProperty('--shine-y',v*100+'%')
  },{passive:true})
  catalog.addEventListener('pointerleave',reset)
  reduced.addEventListener('change',reset)
  return {before,present}
}

export function flyToCart(pic,destination){
  if(!pic||!destination||reduced.matches)return
  const start=pic.getBoundingClientRect()
  const finish=destination.getBoundingClientRect()
  const size=Math.min(84,start.width*.41)
  const fromX=start.left+start.width*.5-size/2
  const fromY=start.top+start.height*.43-size/2
  const dx=finish.left+finish.width*.5-size/2-fromX
  const dy=finish.top+finish.height*.5-size/2-fromY
  const copy=document.createElement('img')
  copy.src=pic.currentSrc||pic.src
  copy.alt=''
  copy.className='flyingGift'
  Object.assign(copy.style,{left:fromX+'px',top:fromY+'px',width:size+'px',height:size+'px'})
  document.body.append(copy)
  const arc=Math.max(28,Math.min(142,fromY*.63))
  const frames=Array.from({length:25},(_,j)=>{
    const a=j/24
    return {transform:`translate3d(${dx*a}px,${dy*a-arc*Math.sin(a*Math.PI)}px,0) rotate(${20*Math.sin(a*Math.PI)}deg) scale(${1.1-a*a*.89})`,
      opacity:Math.min(1,(1-a)*10,a*10+.22)}
  })
  const effect=play(copy,frames,750,0,'cubic-bezier(.32,.08,.23,.99)')
  if(!effect){copy.remove();return}
  effect.finished.then(()=>{
    if(destination.isConnected)play(destination,[{scale:1},{scale:1.55,rotate:'-14deg'},{scale:1,rotate:'0deg'}],470)
  }).catch(()=>{}).finally(()=>copy.remove())
}
