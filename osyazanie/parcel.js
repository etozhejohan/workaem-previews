let serial = 0;

// The loops and the two folds of each tail use separate highlights so that the
// narrow satin edges remain visible against the wrapping at small sizes.
function bow(id) {
  return `<svg class="tg-p-bow" viewBox="0 0 202 118" focusable="false">
    <defs>
      <linearGradient id="${id}-silk" x1="0" x2="1" y1=".1" y2=".6">
        <stop stop-color="#84401b"/><stop offset=".18" stop-color="#d37a40"/>
        <stop offset=".4" stop-color="#ffe4a3"/><stop offset=".57" stop-color="#dda05e"/>
        <stop offset=".83" stop-color="#a35125"/><stop offset="1" stop-color="#663018"/>
      </linearGradient>
      <linearGradient id="${id}-back" x1=".2" y1=".8" x2=".8" y2=".2">
        <stop stop-color="#d68142"/><stop offset=".55" stop-color="#713113"/><stop offset="1" stop-color="#52230e"/>
      </linearGradient>
      <linearGradient id="${id}-fold" x1=".1" y1=".05" x2=".5" y2="1">
        <stop stop-color="#894521"/><stop offset=".22" stop-color="#cf7e42"/>
        <stop offset=".48" stop-color="#f8c784"/><stop offset=".78" stop-color="#ab5223"/>
        <stop offset="1" stop-color="#ecaf6a"/>
      </linearGradient>
      <linearGradient id="${id}-knot" x1="0" y1=".5" x2="1" y2=".5">
        <stop stop-color="#803a14"/><stop offset=".23" stop-color="#d4803d"/>
        <stop offset=".49" stop-color="#ffdfa1"/><stop offset=".76" stop-color="#e0a059"/>
        <stop offset="1" stop-color="#91471e"/>
      </linearGradient>
      <g id="${id}-loop">
        <path fill="url(#${id}-back)" d="M98 64C71 71 26 79 11 59C-2 42 21 17 42 22C66 27 88 47 98 64Z"/>
        <path fill="url(#${id}-fold)" d="M100 58C70 36 44 31 18 42C12 46 10 54 16 60C32 77 78 57 99 59L104 68C66 80 13 83 7 59C3 40 22 17 41 16C65 13 91 40 100 58Z"/>
        <path fill="url(#${id}-silk)" d="M99 62C73 23 43 -2 23 15C8 28 3 48 9 59C9 42 26 34 44 37C63 40 84 54 99 67Z"/>
        <path fill="none" stroke="#ffe0a2" stroke-width="1.25" opacity=".8" d="M9 55C7 43 23 15 37 14C58 12 78 35 96 59M14 60C25 77 70 62 93 61"/>
        <path fill="none" stroke="#793b21" stroke-width="1" opacity=".42" d="M12 47C21 32 45 21 95 61"/>
      </g>
    </defs>
    <path fill="url(#${id}-fold)" d="M96 60C68 63 58 76 42 85C25 95 14 95 6 94L21 103L12 116C62 117 74 77 104 70Z"/>
    <path fill="url(#${id}-silk)" d="M104 60C139 61 147 84 179 84L197 83L183 95L195 107C148 114 142 78 102 73Z"/>
    <path fill="none" stroke="#ffdc99" stroke-width="1.2" d="M17 114C53 113 69 83 92 75M113 72C146 78 153 108 191 105"/>
    <use href="#${id}-loop"/>
    <use href="#${id}-loop" transform="translate(201 -1) scale(-1 1) rotate(6 100 62)"/>
    <path fill="url(#${id}-knot)" d="M88 51Q98 46 112 50Q118 57 114 74Q102 79 89 74Q85 63 88 51Z"/>
    <path fill="none" stroke="#ffde9e" stroke-width="1" d="M90 52Q99 49 111 51"/>
  </svg>`;
}

function mark() {
  return `<svg class="tg-p-seal" viewBox="0 0 82 44" focusable="false"><path d="M16 16Q35 13 55 16L53 29Q52 36 43 37H29Q19 37 18 30Z M55 19C69 12 71 32 54 31 M11 39Q32 44 62 39 M31 12C26 8 36 6 30 2 M40 12C35 8 45 6 39 2 M36 32C34 30 26 25 30 22Q32 20 36 24Q40 20 42 22C46 25 38 30 36 32Z M67 3V13M62 8H72 M10 8V14M7 11H13"/></svg>`;
}

function faces(isLid) {
  return ['front','right','back','left',isLid?'top':'base'].map(side =>
    `<div class="tg-p-face tg-p-${side}">${!isLid&&side==='front'?mark():''}</div>`
  ).join('');
}

function photoUrls(items) {
  if(!Array.isArray(items))return [];
  const urls=[];
  for(const item of items) {
    if(typeof item!=='string'||!item.trim()) continue;
    try {
      const url=new URL(item,document.baseURI);
      if(url.origin===location.origin && /^https?:$/.test(url.protocol))urls.push(url.href);
    } catch { /* Invalid URLs are omitted from this decorative preview. */ }
    if(urls.length===3)break;
  }
  return urls;
}

export function mountParcel(host, images=[]) {
  const id='tp'+(++serial);
  const scene=document.createElement('div');
  scene.className='tg-parcel';
  scene.setAttribute('aria-hidden','true');
  scene.innerHTML=`
    <div class="tg-p-stage">
      <div class="tg-p-shadow"></div>
      <div class="tg-p-pose">
        <div class="tg-p-rig">
          <div class="tg-p-crate">${faces(false)}</div>
          <div class="tg-p-cap">${faces(true)}${bow(id)}</div>
        </div>
      </div>
      <div class="tg-p-light"></div>
      <div class="tg-p-flurry"></div>
      <div class="tg-p-photos"></div>
    </div>`;
  host.append(scene);
  const cards=scene.querySelector('.tg-p-photos');
  const sparkles=scene.querySelector('.tg-p-flurry');
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  let last=images,dead=false;
  for(let i=0;i<17;i++){
    const spark=document.createElement('i');
    const angle=(i*.618+.07)%1*Math.PI;
    const distance=130+(i%5)*14;
    const x=Math.cos(angle)*distance, y=-Math.sin(angle)*distance*.89;
    spark.style.setProperty('--sx',x.toFixed(2)+'px');
    spark.style.setProperty('--sy',(y-20).toFixed(2)+'px');
    spark.style.setProperty('--delay',(200+i*34)+'ms');
    spark.style.setProperty('--star',(i%3===0?17:i%3===1?10:6)+'px');
    sparkles.append(spark);
  }
  let projectionChecked=false;
  const resize=new ResizeObserver(([entry])=>{
    const {width,height}=entry.contentRect;
    scene.style.setProperty('--parcel-scale',String(Math.min(width/440,height/350)));
    if(!projectionChecked && width>0 && height>0){
      // Some compositors flatten nested preserve-3d layers into a single
      // plane. In that case the projected side is exactly zero pixels wide.
      const side=scene.querySelector('.tg-p-crate .tg-p-right').getBoundingClientRect();
      if(side.height>0){
        projectionChecked=true;
        if(side.width<1)scene.classList.add('tg-p-flat');
      }
    }
  });
  resize.observe(scene);
  function settle(){
    scene.style.setProperty('--turn','0deg');
    scene.style.setProperty('--lean','0deg');
  }
  function hover(e){
    if(reduced.matches||e.pointerType==='touch'||scene.classList.contains('tg-p-open'))return;
    const rect=scene.getBoundingClientRect();
    if(!rect.width||!rect.height)return;
    const u=(e.clientX-rect.left)/rect.width-.5, v=(e.clientY-rect.top)/rect.height-.5;
    scene.style.setProperty('--turn',(-u*21).toFixed(2)+'deg');
    scene.style.setProperty('--lean',(v*11).toFixed(2)+'deg');
  }
  scene.addEventListener('pointermove',hover);
  scene.addEventListener('pointerleave',settle);

  function open(items=last) {
    if(dead)return;
    last=items;
    settle();
    const urls=photoUrls(items);
    const photos=urls.map((url,i)=>{
      const tile=document.createElement('div');
      tile.className='tg-p-tile';
      const offset=i-(urls.length-1)/2;
      const side=Math.abs(offset);
      tile.style.setProperty('--dx',(offset*113)+'px');
      tile.style.setProperty('--dy',(urls.length===1 ? 10 : side*30)+'px');
      tile.style.setProperty('--roll',(offset*15)+'deg');
      tile.style.setProperty('--delay',(360+side*110+i*68)+'ms');
      tile.style.setProperty('--card-scale',urls.length===1?'1.16':urls.length===2?'1.07':'1');
      tile.style.zIndex=String(3-Math.round(side));
      const img=new Image();
      img.alt='';
      img.decoding='async';
      img.draggable=false;
      img.addEventListener('error',()=>tile.remove(),{once:true});
      img.src=url;
      tile.append(img);
      return tile;
    });
    cards.replaceChildren(...photos);
    if(scene.classList.contains('tg-p-open')){
      // A repeated recommendation replaces the fan while the lid stays open.
      for(const effect of sparkles.getAnimations?.({subtree:true})??[])effect.currentTime=0;
    }
    scene.classList.add('tg-p-open');
  }
  function reset(){
    if(dead)return;
    scene.classList.remove('tg-p-open');
    cards.replaceChildren();
    settle();
  }
  function destroy(){
    if(dead)return;
    dead=true;
    resize.disconnect();
    scene.removeEventListener('pointermove',hover);
    scene.removeEventListener('pointerleave',settle);
    scene.remove();
  }
  return {open, reset, destroy};
}
