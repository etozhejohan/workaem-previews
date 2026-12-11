import * as T from './vendor/three.js';
import {mountParcel} from '../parcel.js';
import {makeSoap} from './soap.js';
import {makeCandle} from './candle.js';
import {makeMug} from './mug.js';

const profiles={
  irina:{title:'Три бруска мраморного мыла',buttons:['Разделить бруски','Сложить вместе'],mid:.95,angle:.39,depth:3.37,wide:3.99,yaw:-.31},
  anastasia:{title:'Рельефная свеча в форме тыквы',buttons:['Задуть свечу','Зажечь свечу'],mid:1.04,angle:.31,depth:3.01,wide:3.59,yaw:-.37},
  veronika:{title:'Свеча в деревянной чаше с дольками апельсина',buttons:['Задуть свечу','Зажечь свечу'],mid:.71,angle:.58,depth:2.99,wide:3.8,yaw:-.12},
  sofia:{title:'Керамическая кружка с мишкой',buttons:['Налить какао','Убрать какао'],mid:1.01,angle:.39,depth:3.25,wide:3.78,yaw:-.21}
};
function makeButton(){
  const button=document.createElement('button');
  button.type='button';
  button.style.cssText='position:absolute;left:50%;bottom:3px;transform:translateX(-50%);white-space:nowrap;display:flex;align-items:center;justify-content:center;min-height:44px;padding:0 22px;background:var(--pine,#163b3f);color:#fff8ee;border-radius:32px;font:inherit;font-weight:650;font-size:14px;cursor:pointer;box-shadow:0 4px 12px #163b3f21';
  return button;
}
function fallback(stage,products){
  const button=makeButton(), host=document.createElement('div');
  host.style.cssText='position:relative;width:100%;height:calc(100% - 48px);cursor:pointer';
  const heading=stage.closest('#panel')?.querySelector('h2');
  if(heading){
    heading.textContent='Подарок с сюрпризом';
    const intro=heading.nextElementSibling;
    if(intro?.matches('p'))intro.textContent='Откройте коробку, чтобы увидеть работы мастера.';
  }
  stage.replaceChildren(host,button);
  const parcel=mountParcel(host);
  const images=products.filter(p=>p.image).map(p=>p.image);
  let open=false,cursor=0;
  function refresh(){
    button.textContent=open?'Закрыть коробку':'Открыть коробку';
    button.setAttribute('aria-pressed',String(open));
  }
  button.onclick=host.onclick=()=>{
    open=!open;
    if(open){
      const picks=images.concat(images).slice(cursor,cursor+Math.min(3,images.length));
      parcel.open(picks);
      cursor=(cursor+3)%Math.max(1,images.length);
    }else parcel.reset();
    refresh();
  };
  refresh();
  return ()=>{button.onclick=host.onclick=null;parcel.destroy()};
}
function shadow(){
  const c=document.createElement('canvas');
  c.width=c.height=128;
  const ctx=c.getContext('2d'),g=ctx.createRadialGradient(64,64,0,64,64,64);
  g.addColorStop(0,'#2f1e13b0');g.addColorStop(.48,'#49301e64');g.addColorStop(1,'#53331500');
  ctx.fillStyle=g;ctx.fillRect(0,0,128,128);
  const image=new T.CanvasTexture(c);image.colorSpace=T.SRGBColorSpace;
  const patch=new T.Mesh(new T.PlaneGeometry(3.75,3.54),new T.MeshBasicMaterial({map:image,transparent:true,depthWrite:false}));
  patch.rotation.x=-Math.PI/2;
  patch.position.set(.03,-.01,-.05);
  return patch;
}

export function mountShowcase(container,brandKey,products=[]){
  const cfg=profiles[brandKey]||profiles.anastasia;
  const stage=document.createElement('div');
  stage.style.cssText='position:relative;width:100%;height:100%;isolation:isolate;overflow:hidden';
  container.replaceChildren(stage);
  const surface=document.createElement('canvas');
  surface.style.cssText='display:block;width:100%;height:calc(100% - 48px);touch-action:pan-y;cursor:grab';
  surface.setAttribute('role','img');
  surface.setAttribute('aria-label',cfg.title+'. Вращайте пальцем, мышью или клавишами со стрелками.');
  surface.tabIndex=0;
  let disposed=false,disposeScene=()=>{};
  function cleanup(){if(disposed)return;disposed=true;disposeScene();stage.remove()}
  function alternative(){
    if(disposed)return;
    disposeScene();
    disposeScene=fallback(stage,products);
  }
  let renderer,gl;
  try{
    gl=surface.getContext('webgl2',{alpha:true,antialias:true,powerPreference:'low-power'});
    if(!gl){alternative();return cleanup}
    renderer=new T.WebGLRenderer({canvas:surface,context:gl,alpha:true,antialias:true});
  }catch{alternative();return cleanup}
  const camera=new T.OrthographicCamera(-2,2,2,-2,.1,45);
  const scene=new T.Scene(),group=new T.Group();
  scene.add(group,shadow());
  const light=new T.DirectionalLight(0xffead1,1.92);
  light.position.set(-4,7,4.4);
  light.target.position.set(0,1.25,0);
  light.castShadow=true;
  light.shadow.mapSize.set(768,768);
  Object.assign(light.shadow.camera,{left:-2.2,right:2.2,top:2.5,bottom:-2.5,near:.35,far:16});
  light.shadow.bias=-.00032;light.shadow.normalBias=.009;
  const rim=new T.DirectionalLight(0xffe6c6,1.65),fill=new T.DirectionalLight(0xbde0ff,.83);
  rim.position.set(3,4,-3.85);fill.position.set(4.5,2.1,4.8);
  scene.add(light,light.target,rim,fill,new T.HemisphereLight(0xfff8ef,0xe2c8bc,1.59));
  renderer.setClearColor(0,0);
  renderer.shadowMap.enabled=true;
  renderer.shadowMap.type=T.PCFSoftShadowMap;
  const model=brandKey==='irina'?makeSoap(group):brandKey==='sofia'?makeMug(group):makeCandle(group,brandKey);
  const button=makeButton();
  stage.append(surface,button);
  const motion=window.matchMedia('(prefers-reduced-motion: reduce)');
  const events=new AbortController();
  const on=(el,type,fn)=>el.addEventListener(type,fn,{signal:events.signal});
  let awake=true,drag,frame=0,last=0,age=0,idle=0,w=1,h=1,yaw=cfg.yaw,tilt=cfg.angle,amount=0,active=false,dwell=0;
  function refreshButton(){
    button.textContent=cfg.buttons[Number(active)];
    button.setAttribute('aria-pressed',String(active));
  }
  function schedule(){
    if(!frame&&awake&&!disposed&&!document.hidden)frame=requestAnimationFrame(draw);
  }
  function draw(now){
    frame=0;
    if(!awake||disposed||document.hidden)return;
    if(!motion.matches&&!drag&&now-last<31){schedule();return}
    const dt=last?Math.min(.082,(now-last)/1000):.016;last=now;
    const target=Number(active);
    amount=motion.matches||Math.abs(target-amount)<.001?target:amount+(target-amount)*(1-Math.exp(-5.4*dt));
    if(!motion.matches){
      age+=dt;
      if(!drag){dwell+=dt;if(dwell>2)idle+=dt}
    }
    const turn=motion.matches||drag?0:-.51*Math.max(0,1-age/1.26)**3+.18*Math.sin(idle*.64);
    group.rotation.y=yaw+turn;
    const mug=brandKey==='sofia',soap=brandKey==='irina';
    const focus=cfg.mid+(soap ? .352*amount : 0);
    const alpha=tilt+(mug ? .161*amount : 0);
    const midX=mug ? .24*Math.cos(group.rotation.y) : 0;
    const steep=T.MathUtils.smoothstep(alpha,.45,1.05);
    const span=Math.max(cfg.depth+(soap ? .648*amount : 0)+steep*(mug ? .25 : .69),cfg.wide*h/w);
    camera.left=-span*w/h/2;camera.right=-camera.left;
    camera.top=span/2;camera.bottom=-camera.top;
    camera.position.set(midX,focus+10*Math.sin(alpha),10*Math.cos(alpha));
    camera.lookAt(midX,focus,0);
    camera.updateProjectionMatrix();
    model.update(amount,motion.matches?0:age);
    renderer.render(scene,camera);
    if(!motion.matches)schedule();
  }
  function resize(){
    w=Math.max(1,surface.clientWidth);h=Math.max(1,surface.clientHeight);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,2,1200/Math.max(w,h)));
    renderer.setSize(w,h,false);schedule();
  }
  function takeControl(){yaw=group.rotation.y;age=Math.max(1.3,age);idle=dwell=0}
  function toggle(){active=!active;refreshButton();schedule()}
  function setTilt(a){tilt=T.MathUtils.clamp(a,.11,1.08);schedule()}
  on(button,'click',toggle);
  on(surface,'pointerdown',e=>{
    if(!e.isPrimary||e.button!==0)return;
    takeControl();surface.setPointerCapture(e.pointerId);
    drag={id:e.pointerId,x:e.clientX,y:e.clientY,yaw,tilt,moved:false};
    surface.style.cursor='grabbing';
  });
  on(surface,'pointermove',e=>{
    if(!drag||drag.id!==e.pointerId)return;
    const dx=e.clientX-drag.x,dy=e.clientY-drag.y;
    if(Math.hypot(dx,dy)>5)drag.moved=true;
    if(!drag.moved)return;
    yaw=drag.yaw+dx*5.9/w;setTilt(drag.tilt+dy*1.6/h);
  });
  function release(){drag=null;surface.style.cursor='grab'}
  on(surface,'pointerup',e=>{if(drag?.id===e.pointerId){if(!drag.moved)toggle();release()}});
  on(surface,'pointercancel',release);
  on(surface,'lostpointercapture',release);
  on(surface,'keydown',e=>{
    if(!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','Enter',' '].includes(e.key))return;
    takeControl();e.preventDefault();
    if(e.key==='ArrowLeft')yaw-=.31;
    if(e.key==='ArrowRight')yaw+=.31;
    if(e.key==='ArrowUp')setTilt(tilt+.11);
    if(e.key==='ArrowDown')setTilt(tilt-.11);
    if((e.key==='Enter'||e.key===' ')&&!e.repeat)toggle();
    schedule();
  });
  on(surface,'webglcontextlost',alternative);
  on(motion,'change',schedule);
  on(document,'visibilitychange',schedule);
  const ro=new ResizeObserver(resize);
  ro.observe(stage);
  const io=new IntersectionObserver(([entry])=>{awake=entry.isIntersecting;schedule()});
  io.observe(stage);
  disposeScene=()=>{
    cancelAnimationFrame(frame);events.abort();ro.disconnect();io.disconnect();
    const res=new Set();
    scene.traverse(o=>{
      if(o.geometry)res.add(o.geometry);
      if(o.isInstancedMesh)res.add(o);
      const mats=Array.isArray(o.material)?o.material:[o.material];
      for(const m of mats)if(m){res.add(m);for(const v of Object.values(m))if(v?.isTexture)res.add(v)}
    });
    res.forEach(v=>v.dispose());
    light.shadow.dispose();renderer.dispose();
    if(!gl.isContextLost())renderer.forceContextLoss();
  };
  refreshButton();resize();
  return cleanup;
}
