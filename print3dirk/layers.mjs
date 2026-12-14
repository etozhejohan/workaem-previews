// The scrubber changes a clipping plane in model coordinates, never the geometry.
export function layerControl(stage, getViewer) {
  const panel=stage.querySelector('#layer-tools');
  const range=panel.querySelector('input');
  const value=panel.querySelector('output');
  const play=panel.querySelector('button');
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  let visible=true,active=false,playing=false,progress=0,frame=0,last=0;
  function show(n){
    progress=Math.max(.01,Math.min(1,n));
    const pct=Math.round(progress*100);
    range.value=String(pct);
    value.textContent=pct+'%';
    range.setAttribute('aria-valuetext','Напечатано '+pct+' %');
    getViewer()?.setLayer?.(progress);
  }
  function tick(time){
    frame=0;
    if(!playing||!visible||!active||document.hidden)return;
    const passed=last?Math.min(time-last,120):0;
    if(!last||passed>=40){
      last=time;show(progress+passed/7600);
      if(progress>=1){setPlaying(false);return}
    }
    frame=requestAnimationFrame(tick);
  }
  function sync(){
    if(frame)cancelAnimationFrame(frame);
    frame=last=0;
    if(active&&playing&&visible&&!document.hidden)frame=requestAnimationFrame(tick);
  }
  function setPlaying(next){
    playing=next;
    const label=playing?'Приостановить показ печати':(progress>=1?'Повторить печать':'Продолжить показ печати');
    play.title=label;
    play.setAttribute('aria-label',label);
    play.dataset.playing=String(next);
    sync();
  }
  play.onclick=()=>{if(progress>=1)show(.01);setPlaying(!playing)};
  range.addEventListener('pointerdown',()=>setPlaying(false));
  range.oninput=()=>{setPlaying(false);show(Number(range.value)/100)};
  reduced.addEventListener('change',()=>{if(reduced.matches)setPlaying(false)});
  document.addEventListener('visibilitychange',sync);
  if('IntersectionObserver' in window)new IntersectionObserver(items=>{
    visible=items[0].isIntersecting;sync()
  }).observe(stage);
  return showPanel=>{
    if(active===showPanel)return;
    active=showPanel;
    panel.hidden=!active;
    if(active){show(reduced.matches ? .57 : .035);setPlaying(!reduced.matches)}
    else {setPlaying(false);getViewer()?.setLayer?.(null)}
  };
}
