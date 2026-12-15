// Scroll effects enhance existing elements. Copy, controls and live results stay intact.
let release
const reduced = matchMedia('(prefers-reduced-motion: reduce)')
const narrow = matchMedia('(max-width: 780px)')
const $ = selector => document.querySelector(selector)
const $$ = selector => [...document.querySelectorAll(selector)]
const ease = 'cubic-bezier(.16,.83,.26,1)'
const clamp = (n,lo=0,hi=1) => Math.min(hi,Math.max(lo,n))

// Trace each line of a heading without rewrapping words, duplicating text or changing kerning.
function titleMask(el) {
  const {height}=el.getBoundingClientRect()
  const lines=clamp(Math.round(height / parseFloat(getComputedStyle(el).lineHeight)) || 1,1,5)
  const frames=[]
  for(let f=0;f<=8;f++) {
    const points=['-5% -20%']
    for(let i=0;i<lines;i++) {
      const progress=clamp(f/8*(1+.21*(lines-1))-.21*i)
      const x=Math.round(110*progress)
      points.push(x+'% '+(i===0?-20:100*i/lines)+'%',(x-10)+'% '+(i===lines-1?120:100*(i+1)/lines)+'%')
    }
    points.push('-5% 120%')
    frames.push({clipPath:'polygon('+points.join(',')+')', transform:'translateX('+(-.22*(1-f/8))+'em)'})
  }
  return frames
}

// Decorative reels sit over the example only. Never count the visitor's input or
// mutate the live region. Any interaction returns to the real result immediately.
function startReels(num,play) {
  const figure=num?.closest('.calc-result')
  const text=num?.textContent
  if(!figure || !/^[\d\s]+$/.test(text) || document.fonts?.status==='loading') return
  const cover=document.createElement('span')
  cover.className='mv-reels'
  cover.setAttribute('aria-hidden','true')
  const type=getComputedStyle(num)
  for(const key of ['fontFamily','fontSize','fontWeight','lineHeight','letterSpacing'])cover.style[key]=type[key]
  for (const char of text) {
    const reel=document.createElement('span')
    reel.dataset.glyph=char
    const strip=document.createElement('span')
    if(char.trim()&&char!=='1') {
      strip.className='mv-roll'
      const end=Number(char)
      strip.textContent=[4,3,2,1,0].map(k=>(10+end-k)%10).join('\n')
    } else strip.textContent=char
    reel.append(strip)
    cover.append(reel)
  }
  const pos=num.getBoundingClientRect(),frame=figure.getBoundingClientRect()
  cover.style.left=pos.left-frame.left+'px'
  cover.style.top=pos.top-frame.top+'px'
  cover.style.width=pos.width+'px'
  figure.append(cover)
  let final
  Array.from(cover.children).forEach(({firstElementChild:strip},i)=>{
    if (strip.textContent.length<2) return
    final=play(strip,[{transform:'translateY(0)'},{transform:'translateY(-80%)'}],510+i*54)
  })
  if(final)final.finished.then(()=>cover.remove(),()=>cover.remove())
  else cover.remove()
  return ()=>cover.remove()
}

// Ink flourish under the contact heading. Positions relative to the actual heading,
// so the illustration never covers a longer name or an owner-edited CTA.
function sign(el,play) {
  const svgNS='http://www.w3.org/2000/svg'
  const art=document.createElementNS(svgNS,'svg')
  art.setAttribute('aria-hidden','true')
  art.setAttribute('viewBox','0 0 304 23')
  art.classList.add('mv-sprig')
  const curves=[
    'M3 16C65 7 162 9 214 14C243 17 269 17 300 5',
    'M261 15Q271 1 286 3Q276 15 261 15',
    'M280 11Q292 10 301 16Q287 19 280 11'
  ]
  el.append(art)
  curves.forEach((d,i)=>{
    const path=document.createElementNS(svgNS,'path')
    path.setAttribute('d',d)
    path.setAttribute('pathLength','1')
    art.append(path)
    play(path,[{strokeDashoffset:1},{strokeDashoffset:0}],i?330:580,200+i*260)
  })
  return ()=>art.remove()
}

function install() {
  const html=document.documentElement
  const live=new Set()
  const clean=[]
  const targets=new Map()
  const aborter=new AbortController()
  const options={signal:aborter.signal, passive:true}
  const track=(node,fn)=>{ if(node) targets.set(node,fn) }
  const play=(node,frames,duration,delay=0,easing=ease)=>{
    if(!node || reduced.matches || document.hidden) return
    const a=node.animate(frames,{duration,easing,delay,fill:'backwards'})
    live.add(a)
    const drop=()=>live.delete(a)
    a.finished.then(drop,drop)
    return a
  }
  const roll=(node,dx=0,dy=0,delay=0,ms=530)=>{
    play(node,[{transform:'translate('+dx+'px,'+dy+'px)',opacity:.12},{transform:'none',opacity:1}],ms,delay)
  }
  html.classList.add('mv-on')

  // The cut follows the text baseline. Vary timing by editorial density.
  for(const heading of $$('#about h2,#programs h2,#calc h2,#recipes h2,#events h2,#gallery h2,#reviews h2,#faq h2,#contacts h2')) {
    track(heading,()=>{
      play(heading,titleMask(heading),narrow.matches?650:820,0,'cubic-bezier(.25,.55,.16,1)')
      if(heading.closest('#contacts'))clean.push(sign(heading,play))
    })
  }
  const photo=$('#about .story-photo')
  const image=$('#about-image')
  if(photo && image && !photo.hidden){
    track(photo,()=>{
      play(photo,[
        {clipPath:'inset(5% 83% 5% 0 round 0 40% 40% 0)'},
        {clipPath:'inset(0 0 0 0 round 0 0 0 0)'}
      ],930)
    })
    let ticking=0,visible=false
    const update=()=>{
      ticking=0
      if(!visible||document.hidden)return
      const box=photo.getBoundingClientRect()
      const progress=clamp((innerHeight-box.top)/(innerHeight+box.height))
      image.style.setProperty('--mv-pan',((progress-.5)*12).toFixed(2)+'%')
    }
    const request=()=>{ if(visible && !ticking) ticking=requestAnimationFrame(update) }
    const focus=new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;request()},{rootMargin:'12% 0px'})
    focus.observe(photo)
    addEventListener('scroll',request,options)
    addEventListener('resize',request,options)
    document.addEventListener('visibilitychange',request,options)
    clean.push(()=>{focus.disconnect();cancelAnimationFrame(ticking);image.style.removeProperty('--mv-pan')})
  }
  track($('#channel'),()=>roll($('#channel .icon'),-26,15,80))
  for(const detail of $$('#offer-list details,#questions details')) {
    track(detail,()=>{
      const isProgram=detail.parentElement.id==='offer-list'
      const summary=detail.firstElementChild
      detail.classList.add('mv-row')
      if(summary.contains(document.activeElement))return
      roll(summary.firstElementChild,isProgram?-32:0,isProgram?0:12)
      if(isProgram) {
        roll(summary.querySelector('.length'),-12,0,45)
        const price=summary.querySelector('.price')
        play(price,[{clipPath:'inset(0 0 100%)',transform:'translateY(-12px)'},{clipPath:'inset(0 0 0%)',transform:'none'}],510,100)
      }
      play(summary.querySelector('.expand svg'),[{transform:'rotate(-115deg) scale(.25)'},{transform:'none'}],610,80)
    })
  }

  const calc=$('#calculator')
  if(calc){
    // A previous editor preview, restored form or motion preference change can
    // mount the effects after the visitor has already filled in this calculator.
    let pristine=[...calc.querySelectorAll('input,option')].every(el=>{
      if(el.localName==='option')return el.selected===el.defaultSelected
      return el.type==='radio'?el.checked===el.defaultChecked:el.value===el.defaultValue
    })
    let stopReels
    const endExample=()=>{pristine=false;stopReels?.()}
    for(const name of ['focusin','input','change','pointerdown'])calc.addEventListener(name,endExample,options)
    addEventListener('resize',()=>stopReels?.(),options)
    track($('.calc-track'),()=>{
      play($('.calc-track'),[{transform:'scaleX(.03)'},{transform:'scaleX(1)'}],750)
      if(pristine && !calc.matches(':focus-within'))stopReels=startReels($('.calc-value'),play)
      roll($('.calc-legend span:first-child'),-18,0,100)
      roll($('.calc-legend span:last-child'),18,0,220)
    })
    calc.addEventListener('change',e=>{
      if(!e.target.matches('input[type="radio"], select')) return
      for (const value of $$('.calc-legend b'))roll(value,0,9,0,290)
      if(e.target.matches('select'))play($('.calc-choice svg'),[{transform:'rotate(180deg)'},{transform:'rotate(0deg)'}],350)
    },options)
    clean.push(endExample)
  }

  const table=$('#recipes .serving')
  track(table,()=>{
    play(table,[
      {opacity:.25,transform:'rotate(29deg) scale(.71) translateY(10%)'},
      {opacity:1,transform:'rotate(-3deg) scale(1.02)',offset:.77},
      {opacity:1,transform:'none'}
    ],1220,0,'cubic-bezier(.27,.64,.26,1)')
    for(const [j,pin] of $$('#recipes .spot').entries())
      play(pin,[{opacity:0,scale:'.45'},{opacity:1,scale:'1.22',offset:.72},{scale:'1'}],500,470+j*135)
    roll($('#pantry'),0,22,145)
    roll($('#read-recipe'),-22,0,295)
    roll($('#recipes .pager'),0,16,430)
  })

  const dates=$('#calendar .month-days')
  if(dates) {
    const showMonth=(sign=1)=>{
      for(const [i,cell] of [...dates.children].entries()) {
        const gap=(i%7)*19+Math.floor(i/7)*34
        if(cell.localName==='button'){
          play(cell,[{transform:'scale(.42)',opacity:.2},{transform:'scale(1.11)',offset:.74},{transform:'scale(1)',opacity:1}],535,gap)
        }else roll(cell,0,sign*10,gap,320)
      }
    }
    track(dates,()=>showMonth())
    $('#calendar').addEventListener('click',e=>{
      const nav=e.target.closest('.month-nav button')
      if(!nav)return
      const direction=nav.matches(':first-child')?-1:1
      roll($('.month-nav h3'),direction*28,0,0,360)
      showMonth(direction)
    },options)
  }
  for(const meeting of $$('#event-list .meeting'))track(meeting,()=>{
    meeting.classList.add('mv-row')
    roll(meeting.querySelector('time'),-18,0)
    roll(meeting.querySelector('h3'),0,22,55)
    roll(meeting.querySelector('.cost'),-24,0,120)
  })
  const gallery=$('#media-list')
  if(gallery) {
    for(const [i,tile] of [...gallery.querySelectorAll('.shot')].entries())track(tile,()=>{
      const d=narrow.matches?0:i%3*95
      const crop=tile.querySelector('.crop')
      play(crop,[{clipPath:'inset(0 0 95% 0)'},{clipPath:'inset(0 0 0% 0)'}],700,d)
      play(crop.querySelector('img,video'),[{transform:'scale(1.18)'},{transform:'none'}],920,d)
      roll(tile.querySelector('.media-name'),18,0,d+175)
    })
  }
  const review=(direction=1)=>{
    roll($('#review p'),direction*36,0,0,400)
    roll($('#review cite'),0,12,100,390)
  }
  track($('#review'),()=>review())
  $('#review-list')?.addEventListener('click',e=>{
    const button=e.target.closest('.review-buttons button')
    if(button)review(button.id==='older'?-1:1)
  },options)
  track($('#phone'),()=>{
    play($('#phone'),[{clipPath:'inset(-5% 100% -5% -5%)'},{clipPath:'inset(-5% -5% -5% -5%)'}],690,90,'steps(17,end)')
    roll($('#contacts address p'),18,0,195)
  })
  track($('#tg-contact'),()=>roll($('#tg-contact .icon'),-33,24,80,540))
  track($('.foot'),()=>{
    $('.foot').classList.add('mv-row')
    play($('.foot .round svg'),[{transform:'translateY(12px)'},{transform:'translateY(0)'}],470,125)
  })
  $('#popup')?.addEventListener('click',e=>{
    const step=e.target.closest('#more,#fewer')
    if(!step)return
    roll($('#quantity'),0,step.id==='more'?9:-9,0,220)
    play($('#total'),[{transform:'scale(.86)'},{transform:'scale(1)'}],250)
  },options)

  const view=new IntersectionObserver(entries=>{
    for(const {isIntersecting,target} of entries) if(isIntersecting && !document.hidden) {
      view.unobserve(target)
      targets.get(target)?.()
      targets.delete(target)
    }
  })
  targets.forEach((_,node)=>view.observe(node))
  document.addEventListener('visibilitychange',()=>{
    if(document.hidden)for(const fx of live)fx.cancel()
    else targets.forEach((_,node)=>{view.unobserve(node);view.observe(node)})
  },options)
  return ()=>{
    aborter.abort()
    view.disconnect()
    for(const a of live)a.cancel()
    for(const stop of clean)stop()
    for(const el of $$('.mv-row'))el.classList.remove('mv-row')
    html.classList.remove('mv-on')
  }
}

export function mountMotion(){
  release?.()
  if(!('IntersectionObserver' in window) || !Element.prototype.animate)return
  if(!getComputedStyle(document.documentElement).getPropertyValue('--mv-curve'))return
  let stop
  const refresh=()=>{
    stop?.()
    stop=reduced.matches?null:install()
  }
  refresh()
  reduced.addEventListener?.('change',refresh)
  const destroy=()=>{
    if(release!==destroy)return
    reduced.removeEventListener?.('change',refresh)
    stop?.()
    release=null
  }
  release=destroy
  return destroy
}
