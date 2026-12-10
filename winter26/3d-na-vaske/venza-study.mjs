// Coordinates were traced directly over the workshop's 667 × 800 photograph.
// The three views use the same drawing. Only the framing and emphasis change.
const NS = 'http://www.w3.org/2000/svg'
let nextStudy = 0

const rear = 'M26 527Q22 504 37 453L76 351Q87 326 104 287Q108 264 122 236Q142 190 165 166Q186 150 232 130L280 112Q304 105 316 115L329 131L264 319Q250 366 232 414Q217 461 188 480Q153 507 95 534Q59 552 42 548Q29 546 26 527Z'
const rearRim = 'M34 519Q33 499 47 455L85 355Q93 335 111 300M120 262Q142 207 171 176Q196 156 239 138L282 120Q296 115 308 120M251 337Q239 372 225 410Q208 451 181 471Q131 507 76 530Q42 547 35 528'
const face = 'M105.8 273.8Q105.8 260 121.5 246.4C167 205 247 157 307 122.8C363 90.5 399.5 64 438.4 61.3C460.5 58.2 480.5 63.8 503.4 70.7L553 84.9C578.5 92.4 592.1 101.9 591.4 115.3C591.3 132.4 581.3 147.3 564 161.5C505 207.8 433.6 260.5 361.4 310.5C335.5 329.2 316.8 338 288.3 340.6Q245.4 345.1 198 331.6C157.3 321.5 124.3 311.9 113.2 298.2Q105.8 287.8 105.8 273.8Z'
const reverse = 'M189.5 665C190 618.5 197.2 556.8 214.7 521.7Q229.5 487.5 277 444C322.6 401.4 382 352 442 308.5C479 281.1 513.3 257.2 538 251.6Q563 245.3 573.4 265.4Q582.2 282.9 584.4 319.9L589.3 393.3Q591.7 422.4 575.5 443.4Q554.7 468.3 505.7 505.2C442 553.8 366.7 611.9 308.6 654.8Q251.2 697.8 226.8 703.4Q205 708.7 196.2 695.9Q189.9 687.1 189.5 665Z'
const reverseRim = 'M204.8 658Q205.2 586.8 221.3 537Q229.4 504.3 266.4 466Q352.5 382.5 449.4 310Q503.5 267.3 538.8 261.9Q557.4 257.5 565.1 276Q572.1 291.8 573.5 323.3L578.7 392.1Q580.2 415.7 564 436Q548.5 456 498.7 493.4L303.9 643.4Q251.3 683.9 227.7 690.8Q205.6 698.5 204.8 658Z'

function node(tag, attrs, parent) {
  const el = document.createElementNS(NS, tag)
  for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v)
  parent.append(el)
  return el
}
function line(parent, d, type = 'line') {
  return node('path', { d, class: 'vs-' + type }, parent)
}
function hole(parent, x, y, rx, ry) {
  const group = node('g', { transform: 'translate(' + x + ' ' + y + ') rotate(-23)' }, parent)
  node('ellipse', { rx, ry, class: 'vs-eye' }, group)
  node('ellipse', { cx: -.7, cy: -1, rx: rx * .61, ry: ry * .58, class: 'vs-eye-inner' }, group)
}
function pin(parent, x, y, endX, endY, text, anchor) {
  const label = node('g', { class: 'vs-note' }, parent)
  const direction = anchor === 'start' ? -1 : 1
  const elbow = endX + 22 * direction
  node('path', { d: 'M'+x+' '+y+' L'+elbow+' '+endY+' H'+endX, class: 'vs-leader' }, label)
  node('circle', { cx:x, cy:y, r:4, class:'vs-mark' }, label)
  const caption = node('text', { x:endX - 1 * direction, y:endY - 8, 'text-anchor':anchor, class:'vs-note-text' }, label)
  caption.textContent = text
}

function drawing(svg, id) {
  const defs = node('defs', {}, svg)
  const paint = node('linearGradient', {id:id+'-face', x1:'0', y1:'0', x2:'1', y2:'1', gradientUnits:'objectBoundingBox'}, defs)
  node('stop',{offset:'0%', 'stop-color':'#304044'},paint)
  node('stop',{offset:'100%', 'stop-color':'#172328'},paint)
  const pattern = node('pattern', {id:id+'-hatch',width:7,height:7,patternUnits:'userSpaceOnUse',patternTransform:'rotate(34)'},defs)
  node('path',{d:'M0 0V7',stroke:'#9db5b2','stroke-opacity':'.19','stroke-width':'.9'},pattern)

  const pan = node('g', {class:'vs-pan'}, svg)
  const back = node('g',{class:'vs-rear-piece'},pan)
  line(back,rear,'body')
  line(back,rearRim)
  line(back,'M82 341L107 337L118 321M106 336L130 310M111 350L130 367L168 395L168 407L134 386L112 362M112 350L115 348L135 363L169 392M121 332L169 348L182 358L230 383L227 395L175 362L164 353L117 336','rib')
  line(back,'M158 220L163 203L170 201L176 206M168 200L172 181L178 178L202 188M187 178L189 170L202 161','line')
  hole(back,70,498,10,7); hole(back,169,455,10,7)
  const top = node('g',{class:'vs-front-piece'},pan)
  const topShape = line(top,face,'face')
  topShape.setAttribute('fill','url(#'+id+'-face)')
  // The cover has a smooth face. Restrict additional lines to its visible lower lip.
  line(top,'M107 281Q111 305 153 319Q204 337 252 340.5Q308 345 341 323','subtle')

  const bottom = node('g',{class:'vs-back-piece'},pan)
  line(bottom,reverse,'body')
  line(bottom,reverseRim,'rim')
  line(bottom,'M193 650Q191 697 211 701Q231 710 278 677M579 385Q584 415 570 436M264 674Q308 647 370 599','subtle')
  hole(bottom,539,289,12,8); hole(bottom,556,408,10,7); hole(bottom,251,543,10,8); hole(bottom,242,653,10,8)
  const mount = node('g',{class:'vs-mounts'},bottom)
  // Visible plates, web and central clip. These paths stop at the occluded edges.
  line(mount,'M287 467L292 465Q315 474 335 490L367 516L370 521L373 540L392 550L396 562L385 567L368 557L365 530L339 510L314 491L284 478Z','rib')
  line(mount,'M369 518L419 473L429 478L374 524L371 540','web')
  line(mount,'M425 355Q435 348 443 353L478 374Q492 382 500 393L503 402L455 445L449 439L492 399Q484 388 474 383L441 362L425 359Z','rib')
  line(mount,'M500 399L511 394L514 410L534 423L539 434L528 437L505 420L500 407L457 448','rib')
  line(mount,'M375 437Q379 426 389 427L405 428L398 438L419 445L426 449Q417 461 425 478L419 481Q399 478 375 467Z','rib')
  line(mount,'M398 438L404 431L424 435L454 445L455 452L458 459Q461 470 453 477Q445 486 435 484Q427 483 424 477M426 450Q422 465 432 476Q440 482 452 475','web')
  line(mount,'M420 482Q429 492 441 492Q451 493 462 482L474 472L472 465L464 462M380 505L401 487','line')
  for (const d of ['M291 471L335 499L365 524L370 551L365 550L356 526L327 503Z','M429 358L441 357L477 380L493 397L488 399L468 384Z']) {
    const hatch = node('path',{d,fill:'url(#'+id+'-hatch)',stroke:'none'},mount)
    hatch.setAttribute('aria-hidden','true')
  }
  const notes=node('g',{class:'vs-notes'},pan)
  pin(notes,274,236,99,91,'Лицевая сторона','end')
  pin(notes,438,463,535,565,'Крепления','start')
}

const views = [
  {label:'Обзор',state:'all'},
  {label:'Лицевая сторона',state:'front',bounds:[82,41,532,328]},
  {label:'Крепления',state:'mount',bounds:[258,325,305,260]},
]

export function mountVenzaStudy(host) {
  if (!host) return () => {}
  const id='venza-study-'+ ++nextStudy
  const root=document.createElement('section')
  root.className='venza-study'
  root.setAttribute('aria-labelledby',id+'-title')
  const heading=document.createElement('strong')
  heading.id=id+'-title'
  heading.className='vs-caption'
  heading.textContent='Контур по фотографии'
  const stage=document.createElement('div')
  stage.className='vs-stage'
  const svg=node('svg',{viewBox:'-52 36 730 700',preserveAspectRatio:'xMidYMid meet',role:'img','aria-labelledby':id+'-alt'},stage)
  const alt=node('title',{id:id+'-alt'},svg)
  drawing(svg,id)
  const control=document.createElement('div')
  control.className='vs-controls'
  control.setAttribute('role','group')
  control.setAttribute('aria-label','Выберите участок контура')
  const buttons=views.map(v=>{
    const button=document.createElement('button')
    button.type='button'; button.textContent=v.label
    control.append(button)
    return button
  })
  const descriptions=['На контуре показаны гладкая крышка и нижняя деталь с рёбрами и креплениями.','Крупный план гладкой лицевой поверхности и её кромки.','Крупный план обратной стороны. Видны перемычки, центральная защёлка и точки крепления.']
  const pan=svg.querySelector('.vs-pan')
  let active=0
  function frame() {
    const bounds=views[active].bounds
    const {width,height}=stage.getBoundingClientRect()
    if (!bounds || !width || !height) { pan.style.transform='none'; return }
    const [x,y,w,h]=bounds
    const overviewScale=Math.min(width/730,height/700)
    const zoom=Math.min(width/w,height/h)/overviewScale
    // Centre the photographed feature on the centre of viewBox (-52, 36, 730, 700).
    const dx=313-(x+w/2)*zoom
    const dy=386-(y+h/2)*zoom
    pan.style.transform='matrix('+[zoom,0,0,zoom,dx,dy].join(',')+')'
  }
  function show(i) {
    active=i
    root.dataset.view=views[i].state
    frame()
    alt.textContent=descriptions[i]
    buttons.forEach((b,k)=>b.setAttribute('aria-pressed',String(k===i)))
  }
  const events=new AbortController()
  buttons.forEach((b,i)=>{
    b.addEventListener('click',()=>show(i),{signal:events.signal})
    b.addEventListener('keydown',e=>{
      if (!['ArrowLeft','ArrowRight','Home','End'].includes(e.key)) return
      e.preventDefault()
      const next=e.key==='Home'?0:e.key==='End'?2:(i+views.length+(e.key==='ArrowRight'?1:-1))%views.length
      buttons[next].focus()
      show(next)
    },{signal:events.signal})
  })
  root.append(heading,stage,control)
  host.replaceChildren(root)
  show(0)
  const observer=new ResizeObserver(frame)
  observer.observe(stage)
  return ()=>{events.abort();observer.disconnect();root.remove()}
}
