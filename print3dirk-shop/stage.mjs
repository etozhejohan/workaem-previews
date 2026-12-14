const models={
 gear:{color:0xfc5513,rough:.4,metal:.14,angle:.61,pan:-.15,size:1.02,lift:.144,load:()=>import('./piece-gear.mjs')},
 car:{color:0xe9b358,rough:.28,metal:.77,angle:.305,pan:-.83,size:1.20,load:()=>import('./piece-auto.mjs')},
 fan:{color:0x24bcb1,rough:.36,metal:.24,angle:.72,pan:.1,size:1.06,lift:.102,load:()=>import('./piece-fan.mjs')},
 lamp:{color:0xff7016,rough:.46,metal:.04,angle:.12,pan:.19,size:.91,load:()=>import('./piece-lamp.mjs')}
}
const mod=(n,len)=>(n%len+len)%len,clamp=(n,a,b)=>Math.max(a,Math.min(b,n))
const speed=8400
function studio(T,renderer){
 const scene=new T.Scene()
 scene.background=new T.Color('#14141a')
 const add=(x,y,z,sx,sy,light,tone)=>{
   const panel=new T.Mesh(new T.PlaneGeometry(sx,sy),new T.MeshBasicMaterial({color:new T.Color(tone).multiplyScalar(light),side:T.DoubleSide}))
   panel.position.set(x,y,z);panel.lookAt(0,0,0);scene.add(panel)
 }
 add(-4,5,3,7,3,5,'#fff5ed')
 add(3,3,-4,3.8,5,5,'#e1efff')
 add(5,2,1,1.3,5,3,'#ffffff')
 add(.2,6,0,5,2.4,4,'#ffffff')
 add(-4,0,-1,1,7,1.7,'#fff5f0')
 add(0,-4,0,8,7,.55,'#acb8d5')
 const builder=new T.PMREMGenerator(renderer)
 const map=builder.fromScene(scene,.035,.15,26,{size:128})
 builder.dispose();scene.children.forEach(o=>{o.geometry.dispose();o.material.dispose()})
 return map
}
export function mountStage(settings){
 const items=settings.pieces.filter(p=>p.visible&&Object.hasOwn(models,p.id))
 if(!items.length)return
 const host=document.getElementById('showpiece'),wrap=host.closest('figure')
 const get=s=>wrap.querySelector(s)
 const back=get('.ex-back'),forward=get('.ex-next'),play=get('.ex-play'),track=get('.ex-track'),title=get('#ex-title'),poster=get('#static-piece')
 const reduce=matchMedia('(prefers-reduced-motion: reduce)'),mobile=matchMedia('(pointer:coarse)')
 let playing=!!settings.autoplay&&!reduce.matches,visible=true,active=0,stopped=false,loading=0,fallback=false,ready=false
 let renderer,scene,camera,local,env,T,frame=0,last=0,elapsed=0,drag=null,spinX=0,spinY=0,velocity=0,hoverX=0,hoverY=0,tiltX=0,tiltY=0,transition=0,direction=1,scrolling=0
 const cache=new Map()
 const beam={value:0}
 // One light sweep across the actual surfaces during the entrance. No additional pass.
 function finish(material){
   if(!material?.isMeshStandardMaterial || material.onBeforeCompile===lightSweep)return
   material.onBeforeCompile=lightSweep
   material.needsUpdate=true
 }
 function lightSweep(shader){
   shader.uniforms.azBeam=beam
   shader.vertexShader='varying vec2 azPosition;\n'+shader.vertexShader.replace('#include <project_vertex>','#include <project_vertex>\n azPosition=mvPosition.xy;')
   shader.fragmentShader='varying vec2 azPosition; uniform float azBeam;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
     if(azBeam>0.0){
       float line=abs(azPosition.x - azPosition.y*.36 - mix(2.05,-1.9,azBeam));
       float glint=1.0-smoothstep(.02,.24,line);
       outgoingLight+=glint*(.10+.56*pow(1.0-abs(normal.z),2.0))*(vec3(.69,.75,.9)+diffuseColor.rgb);
     }
     #include <opaque_fragment>
   `)
 }
 const dots=items.map(()=>{const n=document.createElement('i');track.append(n);return n})
 if(items.length===1){back.hidden=forward.hidden=track.hidden=true}
 function syncPlay(){
   play.innerHTML=playing?'<svg class="ic" viewBox="0 0 24 24"><path d="M8 5v14m8-14v14"/></svg>':'<svg class="ic" viewBox="0 0 24 24"><path fill="currentColor" d="M7 5v14l11-7z"/></svg>'
   play.title=playing?'Остановить анимацию':'Запустить анимацию'
   play.setAttribute('aria-label',play.title)
 }
 function update(){
   const p=items[active]
   title.textContent=p.title
   wrap.dataset.piece=p.id
   wrap.style.setProperty('--light','#'+models[p.id].color.toString(16).padStart(6,'0'))
   for(const [i,dot] of dots.entries())dot.classList.toggle('active',i===active)
   track.style.setProperty('--part',playing?'0':'1')
   if(!reduce.matches&&title.animate)title.animate([{opacity:.38,transform:'translateY(5px)'},{opacity:1,transform:'none'}],{duration:320})
   if(fallback){
     poster.src='./assets/stage-'+p.id+'.webp';poster.alt=p.title;poster.hidden=false
   }
 }
 function staticMode(){
   fallback=true;host.querySelector('canvas')?.remove()
   host.style.cursor='auto';host.removeAttribute('tabindex');host.removeAttribute('aria-label')
   get('#ex-hint').hidden=true
   if(items.length<2)play.hidden=true
   ready=true;update();request()
 }
 function fit(){
   if(!renderer||fallback)return
   const w=host.clientWidth,h=host.clientHeight
   if(w<1||h<1)return
   const ratio=Math.min(devicePixelRatio||1,mobile.matches?1.55:1.65,1200/Math.max(w,h))
   renderer.setSize(Math.round(w*ratio),Math.round(h*ratio),false)
   camera.aspect=w/h;camera.updateProjectionMatrix();request()
 }
 function render(){
   const {id}=items[active],config=models[id]
   if(!fallback&&renderer&&local){
     const u=clamp(transition,0,1),t=u*u*u
     const auto=playing&&!drag&&!reduce.matches
     const drift=auto?Math.sin(elapsed*.00085)*.31:0
     const angle=config.angle+spinX+(auto?Math.sin(elapsed*.0013)*.056:0)+tiltY
     const yaw=config.pan+spinY+(id==='gear'||id==='fan'?drift*2.52:drift)+tiltX
     local.rotation.set(angle+t*.28,yaw+direction*t*1.32,auto?Math.sin(elapsed*.00083)*.026:0,'XYZ')
     const scale=Math.min(1,camera.aspect/(id==='car'?1.5:1.16))
     local.scale.setScalar(config.size*scale*(1-.27*t))
     local.position.set(t*direction*.31,(config.lift||0)*scale+(auto ? .027*Math.sin(elapsed*.0015) : 0)-.12*t,0)
     beam.value=reduce.matches?0:u
     renderer.render(scene,camera)
     poster.hidden=true
   }
   if(playing)track.style.setProperty('--part',String(Math.min(1,elapsed/speed)))
 }
 function request(){
   if(frame||stopped||!ready||!visible||document.hidden||scrolling)return
   frame=requestAnimationFrame(tick)
 }
 function tick(time){
   frame=0
   if(stopped||!ready||!visible||document.hidden||scrolling)return
   if(time-last<29&&!drag&&playing){request();return}
   const dt=last?Math.min(time-last,105):16
   last=time
   transition=Math.max(0,transition-dt/880)
   if(playing&&!drag)elapsed+=dt
   if(!drag&&Math.abs(velocity)>.00008&&!reduce.matches){spinY+=velocity*dt;velocity*=Math.exp(-dt/205)}
   else velocity=0
   tiltX+=(hoverX-tiltX)*.135;tiltY+=(hoverY-tiltY)*.135
   if(playing&&elapsed>=speed&&items.length>1){elapsed=0;select(active+1);return}
   render()
   if(playing||velocity||transition>0||Math.abs(hoverX-tiltX)+Math.abs(hoverY-tiltY)>.001)request()
 }
 function pause(){
   if(playing&&local&&!fallback){
     spinX=local.rotation.x-models[items[active].id].angle-tiltY
     spinY=local.rotation.y-models[items[active].id].pan-tiltX
   }
   playing=false;syncPlay();track.style.setProperty('--part','1')
 }
 async function select(n){
   const key=++loading
   direction=n>=active?1:-1
   const idx=mod(n,items.length),id=items[idx].id,config=models[id]
   if(!fallback&&scene){
     if(!cache.has(id)){
       try{
         const mod=await config.load()
         if(key!==loading||fallback)return
         const mat=new T.MeshStandardMaterial({color:config.color,roughness:config.rough,metalness:config.metal,envMapIntensity:.91})
         const group=mod.createPiece(T,mat)
         group.traverse(o=>{if(o.isMesh)[].concat(o.material).forEach(finish)})
         const box=new T.Box3().setFromObject(group)
         const pivot=box.getCenter(new T.Vector3())
         if(id==='car')pivot.set(-2,9,-2)
         group.position.sub(pivot)
         const base=new T.Group();base.add(group)
         const scale=id==='car'?60:box.getSize(new T.Vector3()).x
         const transform=new T.Group();base.scale.setScalar(2/scale);transform.add(base)
         cache.set(id,transform)
       }catch(error){console.warn('Показана резервная визуализация модели.',error);staticMode()}
     }
     if(key!==loading)return
     if(local&&!reduce.matches&&renderer.domElement.animate&&!drag){
       const shift=direction*8
       const fade=renderer.domElement.animate([{opacity:1,transform:'none'},{opacity:0,transform:'translateX('+(-shift)+'%) scale(.86)'}],{duration:190,easing:'ease-in',fill:'forwards'})
       await fade.finished.catch(()=>{})
       fade.cancel()
       if(key!==loading||fallback)return
     }
     if(local)scene.remove(local)
     local=cache.get(id);if(local)scene.add(local)
     if(!reduce.matches)renderer.domElement.animate?.([{opacity:0},{opacity:1}],{duration:290,easing:'ease-out'})
   }
   active=idx;elapsed=last=spinX=spinY=velocity=0;transition=reduce.matches||fallback?0:1
   ready=true;update();request()
 }
 function move(step){if(!ready)return;pause();select(active+step)}
 syncPlay();update()
 poster.src='./assets/stage-'+items[0].id+'.webp';poster.alt=items[0].title;poster.hidden=false
 forward.onclick=()=>move(1);back.onclick=()=>move(-1)
 play.onclick=()=>{if(playing)pause();else{playing=true;spinX=spinY=elapsed=0;syncPlay();request()}}
 const load=async()=>{
   try{
     T=await import('./three.module.mjs')
     const canvas=document.createElement('canvas')
     const gl=canvas.getContext('webgl2',{alpha:true,antialias:true,powerPreference:'low-power'})
     if(!gl){staticMode();return}
     renderer=new T.WebGLRenderer({canvas,context:gl,alpha:true,antialias:true})
     renderer.setClearColor(0,0);renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.15
     scene=new T.Scene();env=studio(T,renderer);scene.environment=env.texture
     camera=new T.PerspectiveCamera(29,1,.1,60);camera.position.set(0,0,4.52)
     const sun=new T.DirectionalLight('#fff5ec',2.45);sun.position.set(-4,6,4)
     const rim=new T.DirectionalLight('#deeaff',2.25);rim.position.set(3,2,-3)
     scene.add(sun,rim,new T.HemisphereLight('#fff8eb','#afa4a5',.66))
     host.append(canvas);fit()
     canvas.addEventListener('webglcontextlost',staticMode,{once:true})
     new ResizeObserver(fit).observe(host)
     await select(0)
   }catch(error){console.warn('Показана резервная визуализация.',error);staticMode()}
 }
 host.addEventListener('pointerdown',e=>{
   if(fallback||e.button!==0||!e.isPrimary||!ready)return
   drag={x:e.clientX,y:e.clientY,a:spinX,b:spinY,last:e.clientX,time:e.timeStamp}
   host.setPointerCapture(e.pointerId)
 })
 host.addEventListener('pointermove',e=>{
   if(fallback||!e.isPrimary)return
   if(!drag){
     if(e.pointerType==='mouse'&&playing&&!reduce.matches){const box=host.getBoundingClientRect();hoverX=.21*((e.clientX-box.x)/box.width-.5);hoverY=.16*((e.clientY-box.y)/box.height-.5);request()}
     return
   }
   const dx=e.clientX-drag.x,dy=e.clientY-drag.y
   if(!drag.grabbed){
     if(Math.abs(dx)+Math.abs(dy)<5||e.pointerType==='touch'&&Math.abs(dx)<Math.abs(dy))return
     pause();transition=0;drag.a=spinX;drag.b=spinY;drag.grabbed=true;wrap.dataset.grabbed=''
   }
   const k=4.5/Math.max(240,Math.min(host.clientWidth,host.clientHeight))
   spinY=drag.b+dx*k;spinX=drag.a+dy*k
   drag.v=clamp((e.clientX-drag.last)*k/Math.max(8,e.timeStamp-drag.time),-.005,.005)
   drag.time=e.timeStamp;drag.last=e.clientX
   request()
 })
 for(const evt of ['pointerup','pointercancel','lostpointercapture'])host.addEventListener(evt,e=>{
   if(drag?.grabbed&&e.timeStamp-drag.time<80&&evt==='pointerup')velocity=drag.v||0
   drag=null;request()
 })
 host.addEventListener('pointerleave',()=>{hoverX=hoverY=0;request()})
 host.onkeydown=e=>{
   if(!['ArrowLeft','ArrowUp','ArrowDown','ArrowRight','Home'].includes(e.key))return
   e.preventDefault();pause();transition=velocity=0
   if(e.key==='Home')spinX=spinY=tiltX=tiltY=hoverX=hoverY=0
   if(e.key==='ArrowRight')spinY+=.22;if(e.key==='ArrowLeft')spinY-=.22
   if(e.key==='ArrowUp')spinX-=.22;if(e.key==='ArrowDown')spinX+=.22
   request()
 }
 reduce.addEventListener('change',()=>{if(reduce.matches){pause();transition=velocity=0;request()}})
 document.addEventListener('visibilitychange',()=>{last=0;request()})
 if('IntersectionObserver' in window)new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;last=0;request()}).observe(host)
 window.addEventListener('scroll',()=>{if(!visible)return;clearTimeout(scrolling);scrolling=setTimeout(()=>{scrolling=0;last=0;request()},140)},{passive:true})
 window.addEventListener('pagehide',e=>{
   if(e.persisted)return
   stopped=true;cancelAnimationFrame(frame);env?.dispose()
   for(const object of cache.values())object.traverse(n=>{if(n.isMesh){n.geometry.dispose();n.material.dispose()}})
   renderer?.dispose()
 })
 load()
}
