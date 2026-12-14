const reduced=matchMedia('(prefers-reduced-motion: reduce)')
export function setupShelf(grid){
 const prev=document.getElementById('rail-prev'),next=document.getElementById('rail-next')
 grid.setAttribute('role','region');grid.setAttribute('aria-label','Лента готовых изделий')
 grid.tabIndex=0
 const reflect=()=>{
   prev.disabled=grid.scrollLeft<2
   next.disabled=grid.scrollLeft+grid.clientWidth>=grid.scrollWidth-2
 }
 const move=step=>{
   const dx=grid.children[1]?.offsetLeft-grid.children[0]?.offsetLeft
   if(dx>0)grid.scrollBy({left:step*dx,behavior:reduced.matches?'instant':'smooth'})
 }
 prev.onclick=()=>move(-1);next.onclick=()=>move(1)
 grid.addEventListener('keydown',e=>{
   if(['ArrowRight','ArrowLeft'].includes(e.key)){e.preventDefault();move(e.key==='ArrowRight'?1:-1)}
 })
 grid.addEventListener('scroll',reflect,{passive:true})
 if('ResizeObserver' in window)new ResizeObserver(reflect).observe(grid)
 else addEventListener('resize',reflect)
 return ()=>requestAnimationFrame(reflect)
}

// Cross sections of an undulating printed ribbon. SVG keeps the stationary geometry
// crisp, and the light band moves without a canvas or an animation loop.
export function animateCatalog(){
 const host=document.querySelector('.cat-sculpture')
 if(!host)return
 const group=[]
 for(let k=0;k<34;k++){
   let d=''
   for(let x=0;x<=670;x+=5){
     const u=x/670,t=k/33
     const y=95+Math.sin(7.5*u-1.6+t*3.1)*34+Math.cos(14*u+.65-t*2.7)*19+(t-.5)*67
     d+=(x?' L':'M')+x+' '+y.toFixed(2)
   }
   group.push('<path style="--phase:-'+(k*.185).toFixed(3)+'s" d="'+d+'"/>')
 }
 host.innerHTML='<svg viewBox="0 0 670 190" preserveAspectRatio="none" fill="none" stroke="currentColor"><defs><g id="az-lines">'+group.join('')+'</g><linearGradient id="az-glow"><stop stop-color="white" stop-opacity="0"/><stop offset=".5" stop-color="#fff5c3"/><stop offset="1" stop-color="white" stop-opacity="0"/></linearGradient><clipPath id="az-burst"><rect class="cat-sun" x="-185" y="0" width="170" height="190"/></clipPath></defs><use href="#az-lines" opacity=".8" stroke-width="1.25"/><use href="#az-lines" clip-path="url(#az-burst)" opacity=".8" stroke="url(#az-glow)" stroke-width="1.65"/></svg>'
 const box=host.closest('.catalog-banner')
 const clear=()=>{host.style.setProperty('--shift-y','0px');host.style.setProperty('--shift-x','0px')}
 if(matchMedia('(hover:hover)').matches){
   box.addEventListener('pointermove',e=>{
     if(reduced.matches)return
     const b=box.getBoundingClientRect()
     host.style.setProperty('--shift-y',((e.clientY-b.top)/b.height-.5)*16+'px')
     host.style.setProperty('--shift-x',((e.clientX-b.left)/b.width-.5)*22+'px')
   },{passive:true})
   box.addEventListener('pointerleave',clear)
 }
 if('IntersectionObserver' in window)new IntersectionObserver(([e])=>host.classList.toggle('is-out',!e.isIntersecting)).observe(box)
}