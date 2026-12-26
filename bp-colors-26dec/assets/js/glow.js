(() => {
  'use strict';
  const page = document.documentElement;
  const hero = document.querySelector('[data-studio-hero]');
  const gallery = hero?.querySelector('.showroom');
  if (!gallery) return;
  const modes = [
    ['both','Оба устройства','M3 16V5h15v3M3 16h8m-3 0v3m-3 0h6M16 10h4q1 0 1 1v9q0 1-1 1h-5q-1 0-1-1v-9q0-1 1-1Z'],
    ['desktop','Только компьютер','M4 4h16q1 0 1 1v11H3V5q0-1 1-1ZM12 16v4m-4 0h8'],
    ['phone','Только телефон','M8 2.5h8q1.5 0 1.5 1.5v16q0 1.5-1.5 1.5H8q-1.5 0-1.5-1.5V4Q6.5 2.5 8 2.5ZM11 18.5h2']
  ];
  const control = document.createElement('div');
  control.className='bp-devices';
  control.setAttribute('role','group');
  control.setAttribute('aria-label','Вид макета');
  const controls = modes.map(([key,label,shape],index)=>{
    const btn=document.createElement('button');
    btn.type='button';
    btn.title=label;
    btn.setAttribute('aria-label',label);
    btn.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="'+shape+'"/></svg>';
    btn.addEventListener('click',()=>select(index));
    control.append(btn);
    return btn;
  });
  function select(index){
    gallery.dataset.heroDevice=modes[index][0];
    control.style.setProperty('--pos',index);
    controls.forEach((b,i)=>b.setAttribute('aria-pressed',String(i===index)));
  }
  select(0);
  control.addEventListener('keydown',e=>{
    if(e.altKey||e.ctrlKey||e.metaKey||e.shiftKey)return;
    const i=controls.indexOf(e.target);
    if(i===-1)return;
    const next={ArrowLeft:(i+2)%3,ArrowRight:(i+1)%3,Home:0,End:2}[e.key];
    if(next===undefined)return;
    e.preventDefault();e.stopPropagation();
    select(next);controls[next].focus({preventScroll:true});
  });
  gallery.prepend(control);
  const reduce=matchMedia('(prefers-reduced-motion: reduce)');
  let seen=false;
  const available=()=>page.dataset.palette==='orange'&&page.dataset.motion!=='less'&&!reduce.matches&&!document.hidden&&seen;
  const refresh=()=>{
    hero.classList.toggle('bp-visible',available());
    if(!available()) hero.querySelectorAll('.bp-flash').forEach(el=>el.classList.remove('bp-flash'));
  };
  if('IntersectionObserver' in window){
    new IntersectionObserver(([entry])=>{seen=entry.isIntersecting;refresh()}).observe(hero);
  } else {seen=true;refresh()}
  new MutationObserver(refresh).observe(page,{attributes:true,attributeFilter:['data-motion','data-palette']});
  reduce.addEventListener('change',refresh);
  document.addEventListener('visibilitychange',refresh);
  gallery.addEventListener('animationend',e=>{
    if(e.animationName==='bp-glint')e.target.classList.remove('bp-flash');
  });
  const switchSlide=new MutationObserver(mutations=>{
    if(!available())return;
    for(const {target} of mutations)if(!target.hidden)target.querySelector('.showroom__screen')?.classList.add('bp-flash');
  });
  gallery.querySelectorAll('figure[data-studio-slide]').forEach(s=>switchSlide.observe(s,{attributes:true,attributeFilter:['hidden']}));
})();
