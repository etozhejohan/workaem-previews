import { navigateToProject, projectHref } from './project-link.mjs?v=atelier7'

const svgNS = 'http://www.w3.org/2000/svg'
const colors = { ink: '#292c26', faint: '#939285', red: '#e75836', wall: '#f5f2e9', side: '#d9d9cc', roof: '#ecebe1', glass: '#d6dbd5' }

function node(tag, name, text) {
  const el = document.createElement(tag)
  el.className = name
  if (text) el.textContent = text
  return el
}

function vector(tag, attributes) {
  const el = document.createElementNS(svgNS, tag)
  for (const [name, value] of Object.entries(attributes)) el.setAttribute(name, value)
  return el
}

function externalURL(value) {
  try {
    const url = new URL(value)
    if (url.protocol === 'https:' && !url.username && !url.password) return url.href
  } catch {}
  return ''
}

function drawing(svg) {
  let count = 0
  function path(d, { fill = 'none', ink = colors.ink, weight = 1.35, guide = false } = {}) {
    const el = vector('path', { d, fill, stroke: ink, 'stroke-width': weight, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' })
    if (guide) {
      el.setAttribute('stroke-dasharray', '4 6')
    } else {
      el.setAttribute('pathLength', '1')
      el.setAttribute('class', 'practice-stroke')
      el.style.setProperty('--draw-delay', Math.round(410 * (1 - Math.exp(-count / 32))) + 'ms')
      count++
    }
    svg.append(el)
  }
  function line(points, options) {
    path('M' + points.map(p => p.map(n => Math.round(n * 10) / 10).join(' ')).join('L'), options)
  }
  function face(points, fill, weight = 1.55, ink = colors.ink) {
    path('M' + points.map(p => p.map(n => Math.round(n * 10) / 10).join(' ')).join('L') + 'Z', { fill, weight, ink })
  }
  return { path, line, face }
}

function space(d, baseX, baseY, xStep, yStep, zStep) {
  const point = ([x,y,z]) => [baseX + x*xStep[0] + y*yStep[0], baseY + x*xStep[1] + y*yStep[1] - z*zStep]
  const line = (points, options) => d.line(points.map(point), options)
  const face = (points, fill, weight, ink) => d.face(points.map(point), fill, weight, ink)
  function block(x,y,z,w,depth,h,top=colors.roof,front=colors.wall,side=colors.side) {
    face([[x,y,z],[x+w,y,z],[x+w,y,z+h],[x,y,z+h]], front)
    face([[x+w,y,z],[x+w,y+depth,z],[x+w,y+depth,z+h],[x+w,y,z+h]], side)
    face([[x,y,z+h],[x+w,y,z+h],[x+w,y+depth,z+h],[x,y+depth,z+h]], top)
  }
  return { point, line, face, block }
}

const thin = { weight: .85 }
const guide = { ink: colors.faint, weight: .8, guide: true }
const accent = { ink: colors.red, weight: 2 }

function house(d) {
  const s = space(d, 99, 284, [4.1,.55], [2.4,-1.7], 3.4)
  const {line, face, block} = s
  line([[-9,-10,0],[115,-10,0],[115,68,0],[-9,68,0],[-9,-10,0]], guide)
  line([[-12,0,0],[115,0,0]], guide)
  line([[104,-20,0],[104,70,0]], guide)
  line([[0,-10,0],[0,-10,48]], guide)
  // The taller wing sits behind the glazed living volume.
  block(42,27,0,60,34,32)
  face([[44,27,22],[96,27,22],[96,27,28],[44,27,28]], colors.glass)
  for (let x=49; x<96; x+=8) line([[x,27,22],[x,27,28]], thin)
  for (let y=30; y<60; y+=3) line([[102,y,2],[102,y,30]], {weight:.65,ink:'#949588'})
  block(40,25,32,64,38,1.4)
  for (let x=45; x<=99; x+=6) line([[x,25,33.4],[x,63,33.4]], {weight:.65, ink:'#9a9d8d'})
  block(-3,-13,0,91,41,1.55,'#e1dece')
  for (let x=0; x<88; x+=3) line([[x,-13,1.6],[x,0,1.6]], {weight:.75,ink:'#aaa895'})
  block(0,0,1.6,84,31,22)
  face([[3,0,3.8],[58,0,3.8],[58,0,21.3],[3,0,21.3]],colors.glass,2)
  face([[4,0,4.8],[57,0,4.8],[57,0,20.3],[4,0,20.3]],'none',.85)
  for (let x=12; x<58; x+=9) {
    line([[x,0,4.5],[x,0,20.7]], {weight:1.55})
    line([[x+.7,0,4.5],[x+.7,0,20.7]], thin)
  }
  for (const x of [6,25,43]) line([[x,0,6],[x+5,0,16]], {weight:.8,ink:'#a7afa6'})
  for (let x=60; x<84; x+=2.1) line([[x,0,3],[x,0,22]], {weight:.72,ink:'#9d9c8b'})
  face([[66,0,2],[75,0,2],[75,0,19],[66,0,19]], '#b6b9aa')
  line([[73.8,0,9],[73.8,0,12]], {weight:1.8})
  face([[84,3,7],[84,23,7],[84,23,20],[84,3,20]], colors.glass)
  for (const y of [10,17]) line([[84,y,7],[84,y,20]])
  block(-2,-3,23.5,89,36,1.5)
  for (let x=3; x<86; x+=7) line([[x,-2,25],[x,33,25]], {weight:.6,ink:'#a1a292'})
  // Terrace edge and its open pergola continue the front elevation.
  for (const x of [2,29,55]) line([[x,-10,1.5],[x,-10,20.5]], {weight:2.4})
  line([[2,-10,20.5],[55,-10,20.5],[55,0,20.5]], accent)
  for (let x=2; x<=55; x+=4.4) line([[x,-10,20.5],[x,0,20.5]], thin)
  line([[-2,-16,0],[89,-16,0]], {weight:.75,ink:colors.faint})
}

function interior(d) {
  const {line,face,block} = space(d,90,281,[4.6,.62],[2.5,-1.62],3.7)
  line([[-7,-6,0],[103,-6,0],[103,66,0]],guide)
  face([[0,0,0],[94,0,0],[94,58,0],[0,58,0]],'#ede9dc',2)
  for(let y=1;y<58;y+=4) line([[0,y,0],[94,y,0]],{weight:.6,ink:'#c3c0b1'})
  for(let y=1;y<53;y+=8) for(let x=14 + (y%3)*6;x<94;x+=29) line([[x,y,0],[x,y+4,0]],{weight:.55,ink:'#c3c0b1'})
  face([[0,0,0],[0,58,0],[0,58,44],[0,0,44]],'#e6e5d8',2)
  face([[0,58,0],[94,58,0],[94,58,44],[0,58,44]],colors.wall,2)
  line([[0,0,2],[0,58,2],[94,58,2]])
  line([[0,0,43],[0,58,43],[94,58,43]],thin)
  face([[0,5,10],[0,49,10],[0,49,37],[0,5,37]],colors.glass,2)
  face([[0,7,11],[0,47,11],[0,47,36],[0,7,36]],'none',.85)
  for(const y of [19,34]) line([[0,y,10],[0,y,37]],{weight:1.8})
  line([[0,5,27],[0,49,27]],thin)
  block(3,52,0,27,4,36)
  for (const z of [8,17,26]) {
    line([[4,52,z],[29,52,z]], {weight:2})
    for(let i=0;i<5;i++) {
      const x=6+i*2.15+(z===17?5:0)
      line([[x,52,z+.2],[x+(i===4?1.5:0),52,z+4+i%3]],{weight:1.25})
    }
  }
  face([[40,58,18],[61,58,18],[61,58,36],[40,58,36]],'#deddd0')
  face([[42,58,20],[59,58,20],[59,58,34],[42,58,34]],colors.wall,.7)
  face([[45,58,22],[55,58,31],[56,58,22]],'#c5c6b7',.8)
  line([[69,58,37],[69,58,0]],thin)
  // Two seat cushions, low back and arms define the furniture in section.
  block(33,38,1.5,42,12,4,'#c7c8b9')
  block(34,48,5,40,3,8.5,'#dedfd0')
  block(36,38,5.5,17,9,2.1)
  block(54,38,5.5,17,9,2.1)
  block(32.8,38,5.5,3.2,12,4.5)
  block(71.8,38,5.5,3.2,12,4.5)
  face([[30,7,.15],[81,7,.15],[81,34,.15],[30,34,.15]],'#e4ded0',1)
  for(let x=31;x<81;x+=2.8) line([[x,7,.2],[x,8.5,.2]],{ink:'#a59f91',weight:.7})
  for(const [x,y] of [[43,14],[62,14],[62,25],[43,25]]) line([[x,y,0],[x,y,6]],{weight:2})
  block(41,12,6,23,15,1,'#e1e2d5')
  block(48,17,7,6,4,.65,colors.red)
  line([[85,46,0],[85,46,24]],{weight:1.8})
  line([[82,43,0],[88,49,0]],thin)
  face([[81,44,21],[88,44,21],[87,47,25],[84,47,25]],'#ece9dd')
  line([[51,27,45],[51,27,34]],thin)
  face([[43,27,32],[59,27,32],[54,27,36],[48,27,36]],'#e66c49',1)
}

function garden(d) {
  const transform = ([x,y]) => [115 + x*1.03 + y*.22, 107 - x*.055 + y*.94]
  const line=(points,style)=>d.line(points.map(transform),style)
  const face=(points,fill,weight)=>d.face(points.map(transform),fill,weight)
  const p=(x,y)=>transform([x,y]).map(n=>n.toFixed(1)).join(' ')
  const rect=(x,y,w,h,fill,weight=1)=>face([[x,y],[x+w,y],[x+w,y+h],[x,y+h]],fill,weight)
  line([[-9,-10],[504,-10],[504,232],[-9,232],[-9,-10]],guide)
  rect(0,0,495,222,'#eeede1',1.8)
  d.path('M'+p(0,47)+'Q'+p(46,27)+' '+p(93,56)+'T'+p(159,133)+'Q'+p(125,170)+' '+p(32,157)+'L'+p(0,146)+'Z',{fill:'#dee1cf',weight:1})
  d.path('M'+p(296,222)+'Q'+p(298,193)+' '+p(347,180)+'T'+p(495,115)+'L'+p(495,222)+'Z',{fill:'#d7dcc8',weight:1})
  d.path('M'+p(171,222)+'C'+p(161,170)+' '+p(190,122)+' '+p(244,111)+'S'+p(305,94)+' '+p(311,65)+'L'+p(325,67)+'C'+p(321,111)+' '+p(284,119)+' '+p(253,125)+'S'+p(176,143)+' '+p(185,222)+'Z',{fill:'#fbf6e8',weight:1.7})
  rect(264,12,186,45,'#d7d6c9',1.7)
  rect(372,49,78,40,'#d7d6c9',1.7)
  line([[263,18],[444,18],[444,83],[379,83]],thin)
  rect(283,57,72,23,'#e1ddc9')
  for(let x=286;x<355;x+=4) line([[x,58],[x,80]],{weight:.65,ink:'#9d9d8c'})
  for(let i=0;i<7;i++) rect(66+i*16,177-i*3.1,10,5,'#dedbca',.8)
  rect(41,181,31,8,'#ded9c6')
  line([[44,184],[69,184]],thin)
  function canopy(x,y,r,rotation) {
    const ring=[]
    for(let i=0; i<56; i++) {
      const angle=Math.PI*2*i/56
      const radius=r*(.97+.045*Math.sin(angle*7+rotation)+.035*Math.cos(angle*11+rotation))
      ring.push([x+radius*Math.cos(angle),y+radius*.93*Math.sin(angle)])
    }
    face(ring, '#dce0cf', 1)
    for(let i=0;i<7;i++) {
      const a=i/7*2*Math.PI+rotation
      const q=(length,offset=0)=>[x+Math.cos(a+offset)*r*length,y+Math.sin(a+offset)*r*length*.93]
      line([q(.15),q(.5,.10),q(.81)],{ink:'#888d7a',weight:.8})
      line([q(.51,.10),q(.74,.26)],{ink:'#939884',weight:.6})
    }
    line([[x-2,y],[x+2,y]],thin)
    line([[x,y-2],[x,y+2]],thin)
  }
  for(const params of [[33,38,22,1],[73,50,31,3],[112,68,24,2],[29,86,24,3],[61,101,28,5],[88,117,18,4],[119,133,16,2],[322,199,15,4],[353,192,23,5],[389,183,28,2],[425,165,21,3],[460,154,26,2],[462,191,21,5]]) canopy(...params)
  d.path('M'+p(179,216)+'C'+p(172,162)+' '+p(197,127)+' '+p(249,119)+'S'+p(308,100)+' '+p(317,81),{...accent,weight:1.9})
}

const areas = [
  { key:'architecture', short:'Дом', initial:'Архитектура дома', caption:'Аксонометрия дома', draw:house },
  { key:'interior', short:'Интерьер', initial:'Интерьер', caption:'Разрез интерьера', draw:interior },
  { key:'landscape', short:'Сад', initial:'Ландшафт участка', caption:'Генплан сада', draw:garden },
]

function poster(area) {
  const figure = node('figure', 'practice-poster')
  const svg = vector('svg', { viewBox:'0 0 760 395', 'aria-hidden':'true', focusable:'false', class:'practice-art' })
  const artist = drawing(svg)
  area.draw(artist)
  const cap = node('figcaption','practice-caption')
  cap.append(node('span','practice-caption-name',area.caption), node('span','practice-caption-note','Условный эскиз'))
  figure.append(svg,cap)
  return figure
}

export function mountPractice(root, data) {
  if (!root) return
  const profile = data?.profile || {}
  const catalog = Array.isArray(data?.projects) ? data.projects.filter(project => project && typeof project === 'object') : []
  const sources = catalog.map(project => externalURL(project.source))
  const items = areas.filter(area => profile[area.key+'Title'])
  const inner = node('div', 'wrap practice-wrap')
  const intro = node('div', 'practice-intro')
  intro.append(node(document.body.hasAttribute('data-studio') ? 'h1' : 'h2','practice-heading',profile.aboutTitle),node('p','practice-lead',profile.aboutText))
  inner.append(intro)
  root.classList.add('practice-section')
  root.hidden = !items.length && !profile.aboutTitle && !profile.aboutText
  root.replaceChildren(inner)
  if (!items.length) return

  const tabs = node('div','practice-tabs')
  tabs.setAttribute('role','tablist')
  tabs.setAttribute('aria-label','Направления проектирования')
  const panel = node('div','practice-panel')
  panel.id = (root.id || 'practice') + '-desk'
  panel.setAttribute('role','tabpanel')
  panel.tabIndex = 0
  const buttons = items.map((area,index) => {
    const name=profile[area.key+'Title']
    const button=node('button','practice-tab',name === area.initial ? area.short : name)
    button.id=panel.id+'-'+area.key
    button.type='button'
    button.setAttribute('role','tab')
    button.setAttribute('aria-controls',panel.id)
    button.addEventListener('click',()=>select(index))
    button.addEventListener('keydown',event=>{
      let next
      if(event.key==='ArrowRight') next=(index+1)%items.length
      if(event.key==='ArrowLeft') next=(index-1+items.length)%items.length
      if(event.key==='Home') next=0
      if(event.key==='End') next=items.length-1
      if(next===undefined) return
      event.preventDefault()
      buttons[next].focus()
      select(next)
    })
    tabs.append(button)
    return button
  })
  let active=-1
  function select(index) {
    if(index===active) return
    active=index
    const area=items[index]
    buttons.forEach((button,i)=>{
      button.setAttribute('aria-selected',String(index===i))
      button.tabIndex=i===index?0:-1
    })
    panel.setAttribute('aria-labelledby',buttons[index].id)
    const details=node('div','practice-details')
    const name=node('h3','practice-name',profile[area.key+'Title'])
    const copy=node('p','practice-description',profile[area.key+'Text'])
    details.append(name,copy)
    const href=externalURL(profile[area.key+'Url'])
    if(href) {
      const index = sources.indexOf(href)
      const uniqueProject = index >= 0 && sources.lastIndexOf(href) === index
      const label = uniqueProject || area.key !== 'landscape' ? 'Смотреть проект' : 'Открыть портфолио'
      const link = node('a', 'practice-link', label)
      if (uniqueProject) {
        link.href = projectHref(catalog, index) || '#projects'
        link.addEventListener('click', event => {
          if (event.defaultPrevented || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button > 0) return
          if (navigateToProject(catalog, index)) event.preventDefault()
        })
      } else {
        link.href=href
        link.target='_blank'
        link.rel='noopener noreferrer'
      }
      details.append(link)
    }
    panel.replaceChildren(poster(area),details)
  }
  inner.append(tabs,panel)
  select(0)
  if('IntersectionObserver' in window) {
    const observer=new IntersectionObserver(entries=>{
      if(!entries.some(entry=>entry.isIntersecting)) return
      panel.classList.add('practice-visible')
      observer.disconnect()
    })
    observer.observe(panel)
  } else panel.classList.add('practice-visible')
}
