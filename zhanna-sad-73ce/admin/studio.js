// The editor sends a validated draft only to its own on-demand same-origin page.
const $=id=>document.getElementById(id)
const wide=matchMedia('(min-width:85rem)')
const reduce=matchMedia('(prefers-reduced-motion:reduce)')
const site=new URL('./?preview=inline',document.baseURI)

export function setupStudio({validate,draft,anchor}){
  const dialog=$('studio'),button=$('watch'),stage=$('screen-stage'),device=$('screen-device')
  const status=$('studio-status'),loader=$('studio-loading'),error=$('studio-error')
  const options=dialog.querySelectorAll('[data-device]')
  let frame, source, last='', phone=true, ready=false, deadline, pending
  function fit(){
    if(!dialog.open||!frame)return
    const w=stage.clientWidth,h=stage.clientHeight
    if(!w||!h)return
    // On a small handset the phone view is always 1:1. Desktop width is
    // emulated in CSS pixels, including real media queries and scroll.
    const width=phone?Math.min(390,w):1440
    const scale=Math.min(1,w/width)
    const height=Math.min(phone?850:3200,Math.floor(h/scale))
    device.style.width=width*scale+'px'
    device.style.height=height*scale+'px'
    frame.width=width
    frame.height=height
    frame.style.transform='scale('+scale+')'
    $('screen-width').textContent=width+' × '+height
  }
  const observe=new ResizeObserver(fit)
  function arrange(){
    const dock=phone&&wide.matches
    const previous=dialog.hasAttribute('data-docked')
    dialog.dataset.mode=phone?'phone':'desktop'
    for(const option of options)option.setAttribute('aria-pressed',String((option.dataset.device==='phone')===phone))
    if(dialog.open&&dock!==previous)dialog.close()
    dialog.toggleAttribute('data-docked',dock)
    if(!dialog.open){
      if(dock)dialog.show()
      else dialog.showModal()
    }
    fit()
    if(ready)update()
  }
  function showProblem(){
    if(!dialog.open)return
    clearTimeout(deadline)
    loader.hidden=true
    error.hidden=false
    device.style.visibility='hidden'
    status.textContent=''
  }
  function mountedPage(){
    if(!source||source!==frame?.contentWindow)return false
    try{
      const {pathname,search,origin}=source.location
      return origin===site.origin&&pathname===site.pathname&&search===site.search
    }catch{return false}
  }
  function update(){
    if(!dialog.open||!ready||!mountedPage())return
    const data=draft()
    const id=anchor(),hash='#'+id
    status.classList.toggle('incomplete',!data)
    if(!data){
      status.textContent='Заполните поля для обновления'
      return
    }
    const key=JSON.stringify(data)+hash
    if(last!==key){
      last=key
      if(source.location.hash!==hash)source.history.replaceState(null,'',site.href+hash)
      source.postMessage({type:'zhanna-preview',content:data},site.origin)
    }
    const group=({gallery:'media',events:'events',reviews:'reviews',faq:'faq',programs:'programs'})[id]
    status.textContent=group&&!data[group].length?'Пустой раздел скрыт':dialog.hasAttribute('data-docked')?'Правки видны сразу':'Предпросмотр черновика'
  }
  function sync(){
    if(!dialog.open||!ready)return
    clearTimeout(pending)
    pending=setTimeout(update,360)
  }
  function load(){
    clearTimeout(deadline)
    last=''
    ready=false
    loader.hidden=false
    error.hidden=true
    status.textContent=''
    device.style.visibility='hidden'
    frame=document.createElement('iframe')
    frame.title='Сайт с вашими правками'
    frame.src=site.href+'#'+anchor()
    fit()
    device.replaceChildren(frame)
    source=frame.contentWindow
    deadline=setTimeout(showProblem,25000)
  }
  window.addEventListener('message',event=>{
    if(!dialog.open||!source||event.origin!==site.origin||event.source!==source||event.data?.type!=='zhanna-ready'||!mountedPage())return
    clearTimeout(deadline)
    ready=true
    last=''
    error.hidden=true
    loader.hidden=true
    device.style.visibility='visible'
    // Let menus and dialog boxes inside the preview consume Escape first.
    source.addEventListener('keydown',event=>{
      if(event.key==='Escape'&&!event.defaultPrevented&&!source.document.querySelector('dialog[open],#menu[aria-expanded=true]')){
        event.preventDefault()
        dialog.close()
      }
    },true)
    update()
    if(!reduce.matches)device.animate([{opacity:.5,translate:'0 6px'},{opacity:1,translate:'0 0'}],{duration:250,easing:'ease-out'})
  })
  button.onclick=()=>{
    if(dialog.open)return dialog.close()
    if(!validate())return
    button.setAttribute('aria-expanded','true')
    phone=true
    arrange()
    observe.observe(stage)
    load()
  }
  for(const option of options)option.onclick=()=>{
    if(phone===(option.dataset.device==='phone'))return
    const visible=mountedPage()&&[...source.document.querySelectorAll('#top, section[id]')].find(el=>{
      const rect=el.getBoundingClientRect()
      return rect.height&&rect.top<=source.innerHeight*.24&&rect.bottom>source.innerHeight*.24
    })
    phone=!phone
    arrange()
    option.focus({preventScroll:true})
    if(visible)visible.scrollIntoView({behavior:'instant',block:'start'})
    if(!reduce.matches)device.animate([{opacity:.58,scale:'.975'},{opacity:1,scale:'1'}],{duration:240,easing:'ease-out'})
  }
  wide.addEventListener('change',()=>{if(dialog.open)arrange()})
  $('retryStudio').onclick=load
  $('closeStudio').onclick=()=>dialog.close()
  document.addEventListener('keydown',event=>{
    if(event.key==='Escape'&&dialog.open&&dialog.hasAttribute('data-docked')&&!document.querySelector('dialog[open]:not([data-docked])'))dialog.close()
  })
  dialog.onclose=()=>{
    if(dialog.open)return
    clearTimeout(pending)
    clearTimeout(deadline)
    observe.disconnect()
    device.replaceChildren()
    frame=source=null
    ready=false
    last=''
    button.setAttribute('aria-expanded','false')
    if(!document.activeElement?.matches('input,textarea,select'))button.focus({preventScroll:true})
  }
  return {sync}
}
