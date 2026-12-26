(() => {
  'use strict';
  const root = document.querySelector('[data-lab-neon]');
  if (!root) return;
  const paints = [
    { name: 'Бирюзовый', glass: '#40ffeb', light: '#00e8e1', halo: '#00aec5' },
    { name: 'Розовый', glass: '#ff75c7', light: '#ff2994', halo: '#f9006b' },
    { name: 'Янтарный', glass: '#ffcf5f', light: '#ff9930', halo: '#ff6200' }
  ];
  const svg = path => '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="' + path + '"/></svg>';
  root.setAttribute('role', 'group');
  root.setAttribute('aria-label', 'Конструктор неоновой вывески');
  root.innerHTML = '<canvas role="img"></canvas><div class="n-sign-bar">' +
    '<label class="n-sign-label"><span>Текст вывески</span><input type="text" maxlength="20" autocomplete="off" spellcheck="false" placeholder="Ваше название" value="BlackPromt"></label>' +
    '<div class="n-sign-paint" role="group" aria-label="Цвет неона"><span>Цвет</span><div class="n-sign-options">' +
    paints.map(p => '<button type="button" aria-label="' + p.name + '" title="' + p.name + '" style="--paint:' + p.glass + '"></button>').join('') +
    '</div></div><button type="button" class="n-sign-switch" aria-label="Питание вывески">' + svg('M12 2v10 M6.2 5.65a9 9 0 1 0 11.6 0') + '<span></span></button>' +
    '<button type="button" class="n-sign-reset" aria-label="Сбросить настройки вывески" title="Сбросить настройки">' + svg('M3 4v6h6M3.3 10A9 9 0 1 1 6 19') + '</button></div>';
  const input = root.querySelector('input');
  const buttons = root.querySelectorAll('.n-sign-options button');
  const power = root.querySelector('.n-sign-switch');
  const canvas = root.querySelector('canvas');
  const ctx = canvas.getContext('2d');
  const wall = document.createElement('canvas');
  const spill = document.createElement('canvas');
  let chosen = 0, on = true, frame;

  // Bent glass centerlines. Measured in a 60-unit cap height.
  const tube = {
    A:[44,'M0 60L21 1Q22 -1 23 1L44 60M10 40H34'],
    B:[39,'M0 60V0H21C42 0 42 28 20 28H5M20 28C45 28 45 60 21 60H5'],
    C:[42,'M40 11C35 -4 0 -7 0 20V40C0 67 35 64 40 49'],
    D:[40,'M0 60V0H18Q40 0 40 22V38Q40 60 18 60H5'],
    E:[36,'M36 0H0V60H36M6 29H30'], F:[34,'M34 0H0V60M6 29H29'],
    G:[42,'M40 10C34 -5 0 -6 0 21V39C0 67 41 67 41 40V32H22'],
    H:[40,'M0 0V60 M40 0V60 M3 30H37'], I:[10,'M5 0V60'],
    J:[35,'M35 0V42C35 66 0 66 0 43'], K:[39,'M0 0V60 M38 0L4 33 M17 23L39 60'],
    L:[33,'M0 0V60H33'], M:[50,'M0 60V1L25 43L50 1V60'], N:[42,'M0 60V0L42 60V0'],
    O:[43,'M18 0Q0 1 0 21V39C0 67 43 67 43 39V21Q43 1 24 0'],
    P:[39,'M0 60V0H21C45 0 45 34 21 34H5'],
    Q:[44,'M18 0Q0 1 0 21V39C0 67 43 67 43 39V21Q43 1 24 0 M26 42L44 62'],
    R:[40,'M0 60V0H21C45 0 45 32 21 32H5M20 33L40 60'],
    S:[39,'M38 10C33 -5 0 -4 1 14C2 34 39 24 39 45C39 64 6 65 0 49'],
    T:[42,'M0 0H42 M21 4V60'], U:[40,'M0 0V40C0 67 40 67 40 40V0'],
    V:[44,'M0 0L22 60L44 0'], W:[58,'M0 0L12 60L29 12L46 60L58 0'],
    X:[41,'M0 0L41 60 M41 0L0 60'], Y:[42,'M0 0L21 34L42 0 M21 38V60'],
    Z:[40,'M0 0H40L0 60H40'],
    Б:[39,'M35 0H0V60H21C44 60 44 26 21 26H5'],
    Г:[34,'M34 0H0V60'], Д:[52,'M0 69V60H52V69M5 56Q13 38 13 0H42V56'],
    Ё:[36,'M36 0H0V60H36M6 29H30M10 -12v1M26 -12v1'],
    Ж:[60,'M30 0V60M0 0L25 30L0 60M60 0L35 30L60 60'],
    З:[38,'M1 9C10 -5 36 -4 36 14Q36 28 16 28M21 28C53 28 36 79 0 51'],
    И:[42,'M0 0V60L42 0V60'], Й:[42,'M0 0V60L42 0V60M12 -12Q21 -3 30 -12'],
    Л:[42,'M0 60Q10 59 10 0H42V60'], П:[40,'M0 60V0H40V60'],
    У:[42,'M0 0L21 38M42 0L16 51Q12 60 1 60'],
    Ф:[52,'M26 -2V62M21 8C-7 8 -7 52 21 52M31 8C59 8 59 52 31 52'],
    Ц:[47,'M0 0V60H47V69M40 0V55'], Ч:[40,'M0 0V17Q0 42 35 33M40 0V60'],
    Ш:[54,'M0 0V60H54V0M27 0V55'], Щ:[62,'M0 0V60H62V69M27 0V55M54 0V55'],
    Ъ:[48,'M0 0H10V60H32C53 60 53 28 32 28H15'],
    Ы:[54,'M0 0V60H22C43 60 43 28 22 28H5M54 0V60'],
    Ь:[38,'M0 0V60H22C43 60 43 28 22 28H5'],
    Э:[41,'M0 10C5 -5 41 -6 41 22V38C41 66 5 65 0 50M15 30H36'],
    Ю:[58,'M0 0V60 M5 30H13M35 0Q18 1 18 21V39C18 67 58 67 58 39V21Q58 1 41 0'],
    Я:[40,'M40 60V0H19C-5 0 -5 32 19 32H35M20 33L0 60'],
    a:[32,'M32 20V60M28 25C21 15 0 18 0 35V45C0 61 19 65 28 55'],
    b:[32,'M0 0V60M4 25C11 15 32 18 32 35V45C32 61 13 65 4 55'],
    c:[31,'M30 27C23 14 0 17 0 36V44C0 62 22 66 30 53'],
    d:[32,'M32 0V60M28 25C21 15 0 18 0 35V45C0 61 19 65 28 55'],
    e:[32,'M3 40H32V36C32 14 0 14 0 36V44C0 61 21 66 30 54'],
    f:[22,'M9 60V13Q9 0 22 0 M0 20H21'],
    g:[32,'M32 20V62C32 78 13 82 3 73M28 25C21 15 0 18 0 35V43C0 59 19 63 28 53'],
    h:[31,'M0 0V60M4 25C14 14 31 19 31 34V60'], i:[3,'M1 20V60M1 4V5'],
    j:[14,'M14 20V64Q14 78 0 78M14 4V5'], k:[30,'M0 0V60M29 20L3 41M13 36L31 60'],
    l:[8,'M0 0V52Q0 60 8 60'], m:[50,'M0 20V60 M4 24C10 17 25 17 25 32V60 M29 24C35 17 50 17 50 32V60'],
    n:[31,'M0 20V60 M4 25C14 14 31 19 31 34V60'],
    o:[33,'M14 20Q0 21 0 36V44C0 66 33 66 33 44V36Q33 21 20 20'],
    p:[32,'M0 20V78M4 25C11 15 32 18 32 35V45C32 61 13 65 4 55'],
    q:[32,'M32 20V78M28 25C21 15 0 18 0 35V45C0 61 19 65 28 55'],
    r:[20,'M0 20V60M4 27Q10 20 20 20'],
    s:[28,'M27 26C21 16 0 18 1 30C2 42 28 35 28 49C28 61 7 64 0 54'],
    t:[23,'M0 20H21M9 4V47Q9 60 22 60'],
    u:[31,'M31 20V60M27 55C17 66 0 61 0 46V20'],
    v:[32,'M0 20L16 60L32 20'], w:[48,'M0 20L11 60L24 25L37 60L48 20'],
    x:[31,'M0 20L31 60 M31 20L0 60'], y:[32,'M0 20L15 58M32 20L13 69Q9 78 1 78'],
    z:[31,'M0 20H31L0 60H31'],
    1:[17,'M0 12L16 0V60'], 2:[35,'M0 13C4 -7 37 -4 35 16Q35 24 0 60H35'],
    3:[35,'M0 0H34L12 25C47 17 39 75 0 56'], 4:[40,'M25 0L0 42H40M30 22V60'],
    5:[35,'M34 0H3L0 30C43 7 49 75 0 56'],
    6:[35,'M30 0Q0 7 0 42C0 66 35 66 35 42C35 24 15 20 5 31'],
    7:[35,'M0 0H35L10 60'], 8:[36,'M18 28C-4 28 -4 0 18 0C40 0 40 28 18 28C-6 28 -6 60 18 60C42 60 42 28 18 28'],
    9:[35,'M5 60Q35 53 35 18C35 -6 0 -6 0 18C0 36 20 40 30 29'],
    ' ':[14,''], '-':[20,'M0 37H20'], '.':[3,'M1 59V60'], ',':[5,'M5 57L0 67'],
    '!':[3,'M1 0V43M1 59V60'], '?':[33,'M0 12C3 -6 34 -4 33 14C33 28 16 27 16 42M16 59V60'],
    '+':[28,'M14 18V46M0 32H28'], ':':[3,'M1 22V23M1 50V51'], '/':[24,'M24 0L0 60'],
    '♥':[52,'M26 56C-30 15 9 -10 26 15C43 -10 82 15 26 56Z']
  };
  const shared = {А:'A',В:'B',Е:'E',К:'K',М:'M',Н:'H',О:'O',Р:'P',С:'C',Т:'T',Х:'X',а:'a',е:'e',с:'c',о:'o',р:'p',у:'y',х:'x',0:'O','❤':'♥','–':'-','—':'-'};
  function lettering(text) {
    const path = new Path2D(), extra = [];
    let left = 0;
    for (const ch of text) {
      if (/\p{Cf}|\uFE0F/u.test(ch)) continue;
      const cap = ch.toUpperCase();
      const direct = tube[shared[ch] || ch];
      const glyph = direct || tube[shared[cap] || cap];
      if (!glyph) {
        ctx.font = '56px Manrope, sans-serif';
        extra.push([ch, left]);
        left += ctx.measureText(ch).width + 12;
        continue;
      }
      const size = direct ? 1 : .68;
      path.addPath(new Path2D(glyph[1]), new DOMMatrix([size, 0, 0, size, left, 60 * (1-size)]));
      left += glyph[0] * size + 13;
    }
    return {path, extra, width: Math.max(0, left-13)};
  }

  // Cache a deterministic masonry texture. Only the light and tubing change while typing.
  function makeWall(width, height) {
    const w = wall.width = width, h = wall.height = height;
    const c = wall.getContext('2d');
    let seed = 87;
    const random = () => (seed = Math.imul(1664525, seed) + 1013904223 >>> 0) / 4294967296;
    const row = Math.min(h * .14, w * .095);
    c.fillStyle = '#303036'; c.fillRect(0,0,w,h);
    for (let y = -row*.42, n = 0; y < h; y += row, n++) {
      for (let x = n % 2 ? -1.7*row : -row*.25; x < w;) {
        const length = (2.9 + random()*.44)*row;
        const value = 96 + Math.round(random()*34);
        const shade = c.createLinearGradient(0,y,0,y+row);
        for (const [stop, offset] of [[0,-42],[.045,24],[.085,0],[.85,-10],[.92,-43],[1,-56]]) {
          const k = value + offset; shade.addColorStop(stop,'rgb('+k+','+k+','+(k+3)+')');
        }
        c.fillStyle = shade; c.beginPath();
        c.roundRect(x, y, length-row*.08, row*.91, row*(.04+random()*.045)); c.fill();
        x += length;
      }
    }
    const grain = document.createElement('canvas');
    for (const [s,intensity] of [[15,.3],[4,.3],[1,.47]]) {
      const area = (grain.width=Math.ceil(w/s)) * (grain.height=Math.ceil(h/s));
      const noise = grain.getContext('2d'), pixels = noise.createImageData(grain.width,grain.height);
      for (let i=0; i<area*4; i+=4) {
        const k = random()*255;
        pixels.data.set([k,k,k,255],i);
      }
      noise.putImageData(pixels,0,0);
      c.globalCompositeOperation = 'overlay'; c.globalAlpha = intensity;
      c.drawImage(grain,0,0,w,h);
    }
  }

  function paint() {
    frame = null;
    const bounds = canvas.getBoundingClientRect();
    if (!bounds.width || !bounds.height) return;
    const dpr = Math.min(1.7, devicePixelRatio || 1, 1800 / bounds.width);
    const w = Math.round(bounds.width * dpr), h = Math.round(bounds.height * dpr);
    if (canvas.width !== w || canvas.height !== h || !wall.width) {
      canvas.width = w; canvas.height = h; makeWall(w,h);
    }
    const tint = paints[chosen];
    const text = input.value.trim(), word = lettering(text);
    const top = /[ЁЙ]/.test(text) ? -12 : 0;
    const bottom = /[gjpqyру]/.test(text) ? 78 : /[ДЦЩдцщ,]/.test(text) ? 69 : 60;
    const span = bottom - top + 30;
    const size = Math.min(w * .77 / Math.max(word.width,1), h*.7/span);
    const width = Math.max(word.width*size + .1*w, w*.43);
    const height = Math.max(h*.31, size*span);
    const scale = Math.min(w/1100, h/410);
    const stroke = Math.min(size*4.6, scale*11);
    const angle = -.055;
    const plate = new Path2D();
    plate.roundRect(-width/2,-height/2,width,height,scale*16);
    function scene(c, ratio=1) {
      c.setTransform(ratio,0,0,ratio,w*ratio/2,h*ratio*.494);
      c.rotate(angle);
    }
    function tubes(c, color, thickness, shift=0) {
      c.save();
      c.translate(-word.width*size/2+size*5,-size*(top+bottom)/2+shift);
      c.transform(size,0,-.16*size,size,0,0);
      c.lineCap=c.lineJoin='round';
      c.strokeStyle=c.fillStyle=color;
      c.lineWidth=thickness/size;
      c.stroke(word.path);
      c.font='56px Manrope, sans-serif';
      for(const [ch,x] of word.extra) c.fillText(ch,x,60);
      c.restore();
    }
    const room=ctx.createRadialGradient(w/2,h/2,0,w/2,h/2,w*.68);
    room.addColorStop(0,'#414857'); room.addColorStop(1,'#0e111a');
    ctx.fillStyle=room; ctx.fillRect(0,0,w,h);
    // Diffuse spill on the rough bricks is rendered at quarter scale.
    if(on) {
      spill.width=Math.ceil(w/4); spill.height=Math.ceil(h/4);
      const c=spill.getContext('2d');
      scene(c,.25);
      c.shadowColor=tint.halo; c.shadowBlur=scale*30;
      for(let n=0;n<3;n++) tubes(c,tint.light,stroke*3);
      c.shadowBlur=scale*11; c.shadowColor=tint.light;
      tubes(c,tint.light,stroke*2);
      ctx.drawImage(spill,0,0,w,h);
    }
    ctx.globalCompositeOperation='multiply'; ctx.drawImage(wall,0,0);
    ctx.globalCompositeOperation='source-over';
    ctx.save(); scene(ctx);
    const x=-width*.424, y=height*.5;
    const cord=new Path2D();
    cord.moveTo(x,y-10*scale);
    cord.bezierCurveTo(x,y+100*scale,x+width*.088,y+85*scale,x+width*.064,h*.6);
    ctx.shadowColor='#000d'; ctx.shadowBlur=7*scale; ctx.shadowOffsetY=7*scale;
    ctx.lineWidth=6*scale; ctx.strokeStyle='#040609'; ctx.stroke(cord);
    ctx.fillStyle='#07121a57'; ctx.fill(plate);
    ctx.shadowColor='transparent';ctx.shadowOffsetY=0;
    ctx.lineWidth=scale;ctx.strokeStyle='#d3ecf953';ctx.stroke(cord);
    ctx.fillStyle='#161922';ctx.fillRect(x-6*scale,y-5*scale,12*scale,15*scale);
    const edge=ctx.createLinearGradient(0,-height/2,0,height/2);
    edge.addColorStop(0,'#def7ff64');edge.addColorStop(.52,'#d7f0ff08');edge.addColorStop(1,'#a2c2d748');
    ctx.strokeStyle=edge;ctx.lineWidth=2*scale;ctx.stroke(plate);
    for(const i of [-1,1]) for(const j of [-1,1]) {
      const cx=(width/2-18*scale)*i, cy=(height/2-18*scale)*j;
      ctx.beginPath();ctx.arc(cx,cy,6.6*scale,0,Math.PI*2);
      const bolt=ctx.createLinearGradient(cx-4*scale,cy-5*scale,cx+3*scale,cy+6*scale);
      bolt.addColorStop(0,'#bec9d2');bolt.addColorStop(.45,'#3f4950');bolt.addColorStop(.62,'#171c23');bolt.addColorStop(1,'#727882');
      ctx.fillStyle=bolt;ctx.fill();ctx.strokeStyle='#080b10';ctx.lineWidth=scale*1.6;ctx.stroke();
      ctx.fillStyle='#020308'; ctx.fillRect(cx-3*scale,cy-scale,6*scale,2*scale);
    }
    ctx.shadowColor='#000b';ctx.shadowBlur=7*scale;ctx.shadowOffsetY=9*scale;
    tubes(ctx,'#080c12',stroke*1.3,stroke*.42);
    ctx.shadowOffsetY=0;
    if (on) {
      ctx.shadowColor=tint.light;
      for (const blur of [4,1.8,.7]) {
        ctx.shadowBlur=stroke*blur; tubes(ctx,tint.light,stroke*1.05);
      }
      ctx.shadowColor='transparent';
      tubes(ctx,tint.glass,stroke*.9);tubes(ctx,'#fffefa',stroke*.54);
    } else {
      ctx.shadowColor='transparent';
      tubes(ctx,'#4d515b',stroke*1.04);tubes(ctx,'#80828b',stroke*.7,-stroke*.1);
      tubes(ctx,'#c0c6d1',stroke*.16,-stroke*.23);
    }
    ctx.restore();
  }

  function update() {
    const p = paints[chosen];
    root.style.setProperty('--n-color',p.glass);
    buttons.forEach((b,i) => b.setAttribute('aria-pressed',String(i===chosen)));
    power.setAttribute('aria-pressed',String(on));
    power.querySelector('span').textContent = on ? 'Выключить' : 'Включить';
    canvas.setAttribute('aria-label',(input.value.trim() ? 'Вывеска «'+input.value.trim()+'»' : 'Вывеска без текста') +
      (on ? '. Цвет неона — '+p.name.toLowerCase() : '. Свет выключен'));
    if(!frame) frame=requestAnimationFrame(paint);
  }
  input.addEventListener('input',update);
  buttons.forEach((b,i) => b.addEventListener('click',() => {chosen=i; update();}));
  power.addEventListener('click',()=>{on=!on; update();});
  root.querySelector('.n-sign-reset').addEventListener('click',()=>{
    input.value=input.defaultValue; on=true; chosen=0; update();
  });
  if (window.ResizeObserver) new ResizeObserver(update).observe(canvas);
  else window.addEventListener('resize',update);
  update();
})();
