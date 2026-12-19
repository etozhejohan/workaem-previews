// A quiet way back to the section menu on a long page. Keep the entire
// viewport free while reading down, and reveal controls on an upward gesture.
export function compass() {
  const $=id=>document.getElementById(id)
  const mast=$('nav'), bar=$('return-bar'), toggle=$('open-index'), links=$('index-links')
  const narrow=matchMedia('(max-width:980px)')
  const list=[...mast.querySelectorAll('a[href^="#"]')]
  const nearTop=$('top')
  let last=scrollY, travel=0, queued=false, visible=false, expanded=false, chosen=''
  for(const a of list) links.append(a.cloneNode(true))
  const items=[...links.querySelectorAll('a')].map(a=>({a,section:$(a.hash.slice(1))}))
  function expand(open,focus=false) {
    expanded=open
    bar.classList.toggle('index-open',open)
    toggle.setAttribute('aria-expanded',String(open))
    if(focus)toggle.focus({preventScroll:true})
  }
  function show(on) {
    if(visible===on)return
    visible=on
    if(!on)expand(false)
    bar.inert=!on
    bar.classList.toggle('is-visible',on)
  }
  function refresh() {
    queued=false
    const top=Math.max(0,scrollY)
    const d=top-last
    last=top
    if(d)travel=Math.sign(travel)===Math.sign(d)?travel+d:d
    if(top < nearTop.offsetHeight-70){show(false);travel=0;return}
    if(document.querySelector('dialog[open]') || document.activeElement?.matches('input,select,textarea'))return
    if(travel < -45)show(true)
    if(travel > 18&&!expanded&&!bar.querySelector(':focus-visible'))show(false)
    if(!visible)return
    const line=innerHeight*.38
    let current
    for(const item of items){
      if(item.a.hidden||item.section.hidden)continue
      const r=item.section.getBoundingClientRect()
      if(r.top<=line && r.bottom>0)current=item
    }
    const name=current?.a.hash||''
    if(chosen===name)return
    chosen=name
    for(const item of items) {
      if(item===current)item.a.setAttribute('aria-current','location')
      else item.a.removeAttribute('aria-current')
    }
    $('active-caption').textContent=current?.a.textContent||'Разделы'
  }
  function schedule(){
    if(queued)return
    queued=true
    requestAnimationFrame(refresh)
  }
  addEventListener('scroll',schedule,{passive:true})
  addEventListener('resize',schedule,{passive:true})
  toggle.onclick=()=>expand(!expanded)
  narrow.addEventListener('change',()=>expand(false))
  bar.addEventListener('click',e=>{
    const a=e.target.closest('a[href^="#"]')
    if(!a)return
    travel=0
    show(false)
  })
  document.addEventListener('pointerdown',e=>{
    if(expanded&&!bar.contains(e.target))expand(false)
  })
  document.addEventListener('focusin',e=>{
    if(expanded&&!bar.contains(e.target))expand(false)
    if(visible&&e.target.matches('input,textarea,select'))show(false)
  })
  document.addEventListener('keydown',e=>{
    if(e.key==='Escape'&&expanded){e.preventDefault();expand(false,true)}
  })
  return (url,name)=>{
    const contact=$('return-contact')
    contact.href=url
    $('return-title').textContent=name
    for(const {a,section} of items)a.hidden=section.hidden
    chosen='-'
    schedule()
  }
}

