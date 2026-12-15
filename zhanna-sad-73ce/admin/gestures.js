// Dragging is optional. Buttons and Alt + the arrow keys perform the same operation.
export function setupReorder(page, move) {
  let drag, frame
  function mark() {
    if(!drag?.handle.isConnected){finish();return}
    const {rows,from,x,y,grid}=drag
    const edge=document.querySelector('.sticky').getBoundingClientRect().bottom+32
    const dy=y<edge?-10:y>innerHeight-52?10:0
    if(dy)scrollBy(0,dy)
    let target=-1
    if(grid){
      let nearest=Infinity
      rows.forEach((row,i)=>{
        const rect=row.querySelector('.grip').getBoundingClientRect()
        const distance=(x-rect.left-rect.width/2)**2+(y-rect.top-rect.height/2)**2
        if(distance<nearest){nearest=distance;target=i}
      })
    }else target=rows.findIndex(row=>y<row.querySelector('.rowbar').getBoundingClientRect().bottom)
    const to=target<0?rows.length-1:target
    if(drag.to!==to){
      rows[drag.to].classList.remove('drop-before','drop-after')
      if(to!==from)rows[to].classList.add(to<from?'drop-before':'drop-after')
      drag.to=to
    }
    if(dy)frame=requestAnimationFrame(mark)
  }
  function finish(commit=false) {
    if(!drag)return
    cancelAnimationFrame(frame)
    const {handle,id,rows,from,to}=drag
    drag=null
    if(handle.hasPointerCapture(id))handle.releasePointerCapture(id)
    rows[from].classList.remove('dragging')
    rows[to].classList.remove('drop-before','drop-after')
    if(commit&&handle.isConnected&&from!==to)move(from,to)
  }
  page.addEventListener('pointerdown',e=>{
    const handle=e.target.closest('.grip')
    if(!handle||!e.isPrimary||e.button!==0||handle.disabled)return
    const rows=[...page.querySelectorAll('li[data-row]')]
    const from=Number(handle.closest('li').dataset.row)
    handle.setPointerCapture(e.pointerId)
    drag={from,to:from,rows,handle,x:e.clientX,y:e.clientY,id:e.pointerId,grid:!!handle.closest('.tiles')}
    rows[from].classList.add('dragging')
  })
  page.addEventListener('pointermove',e=>{
    if(drag?.id!==e.pointerId)return
    drag.x=e.clientX
    drag.y=e.clientY
    cancelAnimationFrame(frame)
    frame=requestAnimationFrame(mark)
  })
  page.addEventListener('pointerup',e=>{if(drag?.id===e.pointerId)finish(true)})
  for(const name of ['pointercancel','lostpointercapture'])page.addEventListener(name,()=>finish())
  window.addEventListener('blur',()=>finish())
  document.addEventListener('keydown',e=>{if(e.key==='Escape')finish()})
  page.addEventListener('keydown',e=>{
    if(!e.altKey||!['ArrowUp','ArrowDown'].includes(e.key))return
    const row=e.target.closest('li[data-row] .rowbar')?.closest('li')
    if(!row)return
    e.preventDefault()
    const from=Number(row.dataset.row)
    move(from,from+(e.key==='ArrowDown'?1:-1))
  })
}

// Avoid a browser navigation if a file is dropped just outside its target.
export function setupDrop(page, upload) {
  const hasFiles=e=>Array.from(e.dataTransfer?.types||[]).includes('Files')
  const target=e=>e.target.closest?.('.upload')
  document.addEventListener('dragover',e=>{
    if(!hasFiles(e))return
    e.preventDefault()
    const zone=target(e)
    e.dataTransfer.dropEffect=zone?'copy':'none'
    zone?.classList.add('over')
  })
  page.addEventListener('dragleave',e=>{
    const zone=target(e)
    if(zone&&!zone.contains(e.relatedTarget))zone.classList.remove('over')
  })
  document.addEventListener('drop',e=>{
    if(!hasFiles(e))return
    e.preventDefault()
    const zone=target(e)
    if(!zone)return
    zone.classList.remove('over')
    const [file]=e.dataTransfer.files
    if(file)upload(zone.querySelector('input'),file)
  })
}

