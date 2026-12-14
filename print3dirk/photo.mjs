import { estimate, defaultPricing } from './pricing.mjs';

const MiB = 1024 * 1024;
const MAX_PIXELS = 52_000_000;
const priceFormat = new Intl.NumberFormat('ru-RU', { maximumFractionDigits: 0 });
const quantityFormat = new Intl.NumberFormat('ru-RU', { maximumFractionDigits: 1 });
const mm = value => quantityFormat.format(value);
const labels = {
  auto: 'Силуэт с фото', box: 'Прямоугольник',
  cylinder: 'Круг или овал', ellipsoid: 'Объёмная фигура',
};
const installed = new WeakMap();
const percent = n => Math.round(n * 100) + ' %';
const dimensionsError = 'Укажите три размера от 0,1 до 1 000 мм. Для более крупных изделий нужен расчёт мастера.';

function inspectHeader(bytes) {
  if (bytes.length < 12) return;
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const name = (i, n) => String.fromCharCode(...bytes.subarray(i, i + n));
  const little = i => view.getUint16(i, true);
  const big = i => view.getUint16(i);
  if (name(1, 3) === 'PNG' && bytes.length >= 24) {
    return [view.getUint32(16), view.getUint32(20)];
  }
  if (name(0, 3) === 'GIF') return [little(6), little(8)];
  if (name(0, 2) === 'BM' && bytes.length >= 26 && view.getUint32(14, true) >= 40) {
    return [view.getUint32(18, true), Math.abs(view.getInt32(22, true))];
  }
  if (name(0, 4) === 'RIFF' && name(8, 4) === 'WEBP') {
    if (name(12, 4) === 'VP8X' && bytes.length >= 30) return [little(24) + 65536 * bytes[26] + 1, little(27) + 65536 * bytes[29] + 1];
    if (name(12, 4) === 'VP8 ' && bytes.length >= 30) return [little(26) & 16383, little(28) & 16383];
    if (name(12, 4) === 'VP8L' && bytes.length >= 25) {
      const packed = view.getUint32(21, true);
      return [(packed & 16383) + 1, ((packed >>> 14) & 16383) + 1];
    }
    return [];
  }
  if (big(0) === 0xffd8) {
    for (let i = 2; i + 8 < bytes.length;) {
      if (bytes[i++] !== 0xff) break;
      while (i < bytes.length && bytes[i] === 0xff) i++;
      if (i + 8 > bytes.length) break;
      const marker = bytes[i++];
      if (marker === 0xda || marker === 0xd9) break;
      if (marker >= 0xc0 && marker <= 0xcf && ![0xc4,0xc8,0xcc].includes(marker)) {
        return [big(i + 5),big(i + 3)];
      }
      const skip = big(i);
      if (skip < 2) break;
      i += skip;
    }
    return [];
  }
  if (name(4,4) === 'ftyp' && /avif|avis|heic|heix|heim|heis|hevc|hevx|mif1|msf1/.test(name(8,32))) return [];
}

function checkSize(w, h) {
  if (w * h > MAX_PIXELS || Math.max(w, h) > 24_000) {
    throw new Error('Слишком большое разрешение. Уменьшите снимок до 52 Мп или выберите другое фото.');
  }
  if (!w || !h) throw new Error('Не удалось определить размер изображения. Выберите другое фото.');
}

async function decode(file, signal) {
  if (!file || !file.size) throw new Error('Файл пуст. Выберите другое фото.');
  if (file.size > 20 * MiB) throw new Error('Фото больше 20 МиБ. Сожмите его или выберите другой файл.');
  const bytes = new Uint8Array(await file.slice(0, 256 * 1024).arrayBuffer());
  const size = inspectHeader(bytes);
  if (!size) throw new Error('Нужна фотография. Подойдут JPG, PNG или WebP. Для 3D-файла выберите расчёт по модели.');
  if (size.length) checkSize(...size);
  if (signal.aborted) return;
  const img = new Image();
  const url = URL.createObjectURL(file);
  const cancel = () => { img.removeAttribute('src'); };
  signal.addEventListener('abort',cancel,{once:true});
  try {
    img.src = url;
    await img.decode().catch(() => { throw new Error('Браузер не смог открыть снимок. Попробуйте сохранить его в JPG или PNG.'); });
    if (signal.aborted) return;
    checkSize(img.naturalWidth, img.naturalHeight);
    const scale = Math.min(1, 1400 / Math.max(img.naturalWidth, img.naturalHeight));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(img.naturalWidth * scale));
    canvas.height = Math.max(1, Math.round(img.naturalHeight * scale));
    canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
    return canvas;
  } finally {
    signal.removeEventListener('abort',cancel);
    URL.revokeObjectURL(url);
    cancel();
  }
}

function quantile(values, q) {
  values.sort((a,b) => a-b);
  return values[Math.floor((values.length-1) * q)];
}

// A per-channel median on the rim withstands small objects at the edge.
// Only retain the largest connected island. Reject clutter, ambiguous
// backgrounds and near-empty masks instead of inventing a precise outline.
export function detectProfile(rgba, w, h) {
  const fallback = { found:false, aspect:w/h, fraction:0.65 };
  if (Math.min(w,h)<8) return fallback;
  const rim = [], size = w*h;
  for (let x=0;x<w;x++) rim.push(x, (h-1)*w+x);
  for (let y=1;y<h-1;y++) rim.push(y*w, (y+1)*w-1);
  const bg = [0,1,2,3].map(channel=>quantile(rim.map(p=>rgba[4*p+channel]),0.5));
  const dist = p => {
    const alpha = rgba[4*p+3];
    const rgb = Math.max(...[0,1,2].map(c=>Math.abs(rgba[4*p+c]-bg[c])));
    return Math.max(Math.abs(alpha-bg[3]), rgb * Math.min(alpha,bg[3])/255);
  };
  const noise = quantile(rim.map(dist),0.8);
  if (noise>68) return fallback;
  const threshold = Math.max(25, noise*1.65+9);
  const mask = new Uint8Array(size);
  let total=0;
  for(let i=0;i<size;i++) if (dist(i)>threshold) {mask[i]=1; total++;}
  if (total < size*0.008) return fallback;
  const queue=new Int32Array(size);
  let best=0, box;
  for(let start=0;start<size;start++) {
    if(!mask[start]) continue;
    let tail=1, x0=w, y0=h, x1=0, y1=0;
    queue[0]=start; mask[start]=0;
    const add = p => { if(mask[p]){queue[tail++]=p;mask[p]=0;} };
    for(let i=0;i<tail;i++) {
      const p=queue[i], x=p%w, y=(p-x)/w;
      x0=Math.min(x,x0);x1=Math.max(x,x1);y0=Math.min(y,y0);y1=Math.max(y,y1);
      if(x) add(p-1);
      if(x<w-1) add(p+1);
      if(y) add(p-w);
      if(y<h-1) add(p+w);
    }
    if(tail>best) { best=tail;box={x0,y0,x1,y1}; }
  }
  if(best<0.6*total || best<size*0.008 || best>size*0.94) return fallback;
  const {x0,y0,x1,y1}=box, width=x1-x0+1, height=y1-y0+1;
  const fraction = best/(width*height);
  if(fraction<0.08 || Math.min(width,height)<3 || (x0===0 && x1===w-1 && y0===0 && y1===h-1)) return fallback;
  return {found:true,aspect:width/height,fraction,frame:[x0/w,y0/h,width/w,height/h]};
}

function analyse(canvas) {
  const sample=document.createElement('canvas');
  const scale=Math.min(1,256/Math.max(canvas.width,canvas.height));
  const w=sample.width=Math.max(1,Math.round(canvas.width*scale));
  const h=sample.height=Math.max(1,Math.round(canvas.height*scale));
  const context=sample.getContext('2d',{willReadFrequently:true});
  context.drawImage(canvas,0,0,w,h);
  return detectProfile(context.getImageData(0,0,w,h).data,w,h);
}

function geometry(w,h,d,shape,fraction) {
  const x=w/10,y=h/10,z=d/10;
  if (shape==='ellipsoid') {
    const a=x/2,b=y/2,c=z/2,p=1.6075;
    return {volumeCm3:4*Math.PI*a*b*c/3,areaCm2:4*Math.PI*((((a*b)**p+(b*c)**p+(a*c)**p)/3)**(1/p))};
  }
  if (shape==='cylinder') {
    const a=x/2,b=y/2,base=Math.PI*a*b;
    const perimeter=Math.PI*(3*(a+b)-Math.sqrt((3*a+b)*(a+3*b)));
    return {volumeCm3:base*z,areaCm2:2*base+perimeter*z};
  }
  const f=shape==='box'?1:fraction;
  return {volumeCm3:x*y*z*f,areaCm2:2*x*y*f+2*(x+y)*Math.sqrt(f)*z};
}

// Compare two material scenarios. The same setup, minimum, wall model, feed
// rate and per-gram rates as the file calculator apply to the entire batch.
export function photoEstimate({width,height,depth,shape,material,quantity},profile,pricing=defaultPricing){
  if (![width,height,depth].every(n=>Number.isFinite(n)&&n>=0.1&&n<=1000)) throw new RangeError(dimensionsError);
  if (!Number.isInteger(quantity)||quantity<1||quantity>100) throw new RangeError('Тираж — целое число от 1 до 100 штук.');
  if (!Object.hasOwn(labels,shape)) throw new RangeError('Выберите форму детали.');
  const auto=shape==='auto', ratio=profile.fraction;
  const fractions=auto?(profile.found?[ratio*0.65,Math.min(1,ratio*1.3)]:[0.35,1]):[1,1];
  const calculate=(infill,fraction)=>estimate(geometry(width,height,depth,shape,fraction),{material,quantity,infill},pricing);
  const low=calculate(10,fractions[0]), high=calculate(40,fractions[1]);
  return {low,high,fractions};
}

function paint(canvas, source, profile) {
  canvas.width=source.width;canvas.height=source.height;
  const ctx=canvas.getContext('2d');
  ctx.drawImage(source,0,0);
  if(!profile.found) return;
  const [a,b,c,d]=profile.frame,[x,y,w,h]=[a*canvas.width,b*canvas.height,c*canvas.width,d*canvas.height];
  ctx.strokeStyle='#ff702e';ctx.lineWidth=Math.max(1,Math.max(canvas.width,canvas.height)/250);
  ctx.shadowBlur=ctx.lineWidth*1.5;ctx.shadowColor='#202124aa';
  const len=Math.min(w/4,h/4,Math.max(canvas.width,canvas.height)*0.065);
  for(const [px,py,dx,dy] of [[x,y,1,1],[x+w,y,-1,1],[x,y+h,1,-1],[x+w,y+h,-1,-1]]){
    ctx.beginPath();ctx.moveTo(px+dx*len,py);ctx.lineTo(px,py);ctx.lineTo(px,py+dy*len);ctx.stroke();
  }
}

const markup = `
<section class="photo-estimator" aria-label="Предварительная стоимость по фотографии">
  <input data-photo="file" type="file" accept="image/jpeg,image/png,image/webp,image/gif,image/bmp,image/avif,image/heic,image/heif,.heic,.heif" hidden>
  <div class="pe-start" data-photo="start">
    <div class="pe-start-copy">
      <h3>Сколько будет стоить печать?</h3>
      <p>Положите деталь на однотонный фон и снимите прямо сверху. По пропорциям на фото покажем примерную цену, а вы сможете уточнить размеры.</p>
      <div class="pe-actions">
        <button class="pe-primary" data-photo="choose" type="button"><svg aria-hidden="true" viewBox="0 0 24 24"><path d="M12 16V4m-5 5 5-5 5 5M4 15v4a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-4"/></svg>Загрузить фото</button>
        <button class="pe-example" data-photo="example" type="button">Попробовать на примере</button>
      </div>
      <p class="pe-tip">Или перетащите снимок сюда · до 20 МиБ</p>
      <p class="pe-format">JPG, PNG, WebP и другие форматы, которые поддерживает браузер. Фото остаётся на устройстве.</p>
    </div>
    <svg class="pe-guide" viewBox="0 0 360 245" fill="none" aria-hidden="true">
      <g stroke="currentColor" stroke-width="2"><path d="M29 52V24h28M303 24h28v28M331 193v28h-28M57 221H29v-28"/></g>
      <g transform="translate(178 115) rotate(-17)">
        <path d="M-89 16a18 18 0 0 1-18-18v-19a18 18 0 0 1 18-18h40a63 63 0 0 1 98 0h40a18 18 0 0 1 18 18v19a18 18 0 0 1-18 18H62a64 64 0 0 1-124 0Z" fill="#4a505b" stroke="#828b95" stroke-width="2" transform="translate(0 11)"/>
        <path d="M-89 16a18 18 0 0 1-18-18v-19a18 18 0 0 1 18-18h40a63 63 0 0 1 98 0h40a18 18 0 0 1 18 18v19a18 18 0 0 1-18 18H62a64 64 0 0 1-124 0Z" fill="#313842" stroke="#a9b5c2" stroke-width="2"/>
        <g stroke="#aebbc9" stroke-width="2" fill="#151a20"><circle r="41"/><circle cx="-85" cy="-12" r="10"/><circle cx="85" cy="-12" r="10"/></g>
        <path d="M-40 7a41 41 0 0 1 80 0M-94-9a9 9 0 0 1 18 0m152 0a9 9 0 0 1 18 0" stroke="#525c68" stroke-width="5"/>
        <path d="M-119-12h238M0-77V79" stroke="currentColor" stroke-dasharray="14 5 2 5"/>
      </g>
      <path d="M77 179v23m206-59v59M77 197h206m-199-4-7 4 7 4m192-8 7 4-7 4" stroke="currentColor" stroke-width="1.5"/>
    </svg>
  </div>
  <div class="pe-result" data-photo="result" hidden>
    <div class="pe-image">
      <div class="pe-image-well"><canvas data-photo="preview" role="img" aria-label="Загруженное фото детали"></canvas></div>
      <div class="pe-tools"><span data-photo="filename"></span><button type="button" class="pe-text" data-photo="change">Заменить</button><button type="button" class="pe-text" data-photo="remove">Убрать</button></div>
      <p class="pe-status" data-photo="analysis"></p>
    </div>
    <div class="pe-quote" role="status" aria-live="polite" aria-atomic="true">
      <span data-photo="label">Ориентир за тираж</span>
      <strong data-photo="price"></strong>
      <span data-photo="explanation"></span>
    </div>
    <div class="pe-options">
      <p data-photo="scale" class="pe-note"></p>
      <div class="pe-dimensions">
        <label>Ширина, мм<input type="text" inputmode="decimal" autocomplete="off" maxlength="9" data-photo="width"></label>
        <label>Высота, мм<input type="text" inputmode="decimal" autocomplete="off" maxlength="9" data-photo="height"></label>
        <label>Глубина, мм<input type="text" inputmode="decimal" autocomplete="off" maxlength="9" data-photo="depth"></label>
      </div>
      <label class="pe-lock"><input type="checkbox" data-photo="lock" checked>Сохранять пропорции ширины и высоты</label>
      <div class="pe-selects">
        <label>Форма<select data-photo="shape"></select></label>
        <label>Материал<select data-photo="material"></select></label>
        <label>Тираж, шт.<input type="number" step="1" min="1" max="100" inputmode="numeric" data-photo="quantity" value="1"></label>
      </div>
      <p data-photo="warning" class="pe-warning" hidden></p>
      <p class="pe-running" data-photo="running" aria-hidden="true"></p>
      <details class="pe-method"><summary>Как получилась эта цена?</summary><p data-photo="formula"></p>
        <p>Один снимок не показывает внутренние полости, обратную сторону и масштаб. Перспектива и тени влияют на силуэт. Оценка не учитывает моделирование, поддержки и отделку.</p>
      </details>
      <a class="pe-primary" data-photo="contact" target="_blank" rel="noopener noreferrer" hidden>Уточнить в Telegram <svg aria-hidden="true" viewBox="0 0 24 24"><path d="M6 18 18 6M6 6h12v12"/></svg></a>
      <p data-photo="privacy" class="pe-format">В черновик попадут параметры и цена. Само фото можно прикрепить в Telegram вручную.</p>
    </div>
  </div>
  <p class="pe-feedback" data-photo="feedback" role="status" aria-live="polite" hidden></p>
</section>`;

const numeric=field=>{
  const text=field.value.trim();
  return /^(?:\d+(?:[.,]\d+)?|[.,]\d+)$/.test(text)?Number(text.replace(',','.')):NaN;
};
const round=n=>Math.round(n*10)/10;
const isDim=n=>Number.isFinite(n)&&n>=0.1&&n<=1000;

// A gallery click may only select an existing pair from the current catalogue.
// Never use event data by itself as a fetch destination.
function galleryPhoto(works, detail) {
  if (!Array.isArray(works) || !detail || typeof detail.title!=='string' || !detail.title.trim() ||
      typeof detail.image!=='string' || !detail.image) return;
  const work=works.find(item=>item?.title===detail.title && item.image===detail.image);
  if (!work) return;
  let url;
  try {url=new URL(work.image,import.meta.url);} catch {return;}
  if(url.origin!==location.origin || url.username || url.password || url.search || url.hash) return;
  if(url.protocol==='blob:'){
    if(location.origin==='null' || !url.href.startsWith('blob:'+location.origin+'/')) return;
  }else{
    if(!['http:','https:'].includes(url.protocol)) return;
    const dir=new URL('./assets/',import.meta.url).pathname;
    const approved=[dir,'/uploads/'].some(prefix=>url.pathname.startsWith(prefix) &&
      /^[\w.-]+$/.test(url.pathname.slice(prefix.length)));
    if(!approved) return;
  }
  return {url,title:work.title};
}

function draftLink(telegram, title, intro, lines){
  const href=new URL(telegram);
  // Telegram rejects long request lines. Bound the encoded URL, not the
  // source string. Cut whole Unicode characters and retain measurements.
  const name=Array.from(title.replace(/\s+/g,' ').trim()).slice(0,200);
  const setText=n=>{
    const first=title?'Здравствуйте! Интересует печать по примеру из портфолио «'+
      name.slice(0,n).join('')+(n<title.length?'…':'')+'».':intro;
    href.searchParams.set('text',[first,...lines].join('\n'));
    return href.href;
  };
  let n=name.length;
  while(setText(n).length>1800 && n>0) n=Math.max(0,n-8);
  if(href.href.length>1800) href.searchParams.set('text',['Здравствуйте! Хочу уточнить стоимость печати.',lines[0],lines[2]].join('\n'));
  return href.href;
}

export function mountPhoto(host,content={}) {
  installed.get(host)?.();
  const events=new AbortController(), {signal}=events;
  host.innerHTML=markup;
  const root=host.firstElementChild;
  const ui=Object.fromEntries([...root.querySelectorAll('[data-photo]')].map(e=>[e.dataset.photo,e]));
  const pricing=content.pricing??defaultPricing;
  const telegram=content.contact?.telegram;
  const hasChat=typeof telegram==='string' && /^https:\/\/t\.me\/[a-z\d_]+\/?$/i.test(telegram);
  const listen=(el,name,fn)=>el.addEventListener(name,fn,{signal});
  let profile,job,isExample=false,workTitle='';
  const measured=new Set();
  for(const [value,name] of Object.entries(labels)) ui.shape.add(new Option(name,value));
  for(const material of pricing.materials??[]) ui.material.add(new Option(material.name,material.name));
  const message=(text='',error=false)=>{
    ui.feedback.textContent=text;
    ui.feedback.hidden=!text;
    ui.feedback.classList.toggle('pe-error',error);
  };
  function hideContact() {
    ui.contact.hidden=true;
    ui.contact.removeAttribute('href');
    ui.privacy.hidden=true;
  }
  function recalculate() {
    if(!profile) return;
    const width=numeric(ui.width),height=numeric(ui.height),depth=numeric(ui.depth);
    const shape=ui.shape.value,material=ui.material.value,quantity=numeric(ui.quantity);
    for(const key of ['width','height','depth']) ui[key].setAttribute('aria-invalid',String(!isDim(numeric(ui[key]))));
    ui.quantity.setAttribute('aria-invalid',String(!Number.isInteger(quantity)||quantity<1||quantity>100));
    const planar=measured.has('width')&&measured.has('height');
    ui.scale.textContent=!measured.size?'Для первого расчёта приняли длинную сторону за 100 мм, глубину за 30 мм. Введите реальные размеры.':
      !measured.has('depth')?'Глубина пока условная — 30 мм. Измерьте расстояние от лицевой стороны до задней.':
      !planar?'Проверьте ширину и высоту. Размеры на снимке могут быть искажены перспективой.':
      'Сверьте размеры с реальным предметом. Глубина — расстояние от лицевой стороны до задней.';
    if(workTitle) ui.scale.textContent=measured.size?
      'Размеры оценочные. Укажите, какой размер нужен вам. Оригинал на фото может отличаться.':
      'Размеры оценочные. Для примера приняты 100 мм по длинной стороне и 30 мм в глубину. Задайте размеры своего изделия.';
    hideContact();
    ui.warning.hidden=true;
    ui.formula.textContent='';
    try {
      const {low,high,fractions}=photoEstimate({width,height,depth,shape,material,quantity},profile,pricing);
      const range=low.total===high.total?priceFormat.format(low.total)+' ₽':priceFormat.format(low.total)+' – '+priceFormat.format(high.total)+' ₽';
      ui.label.textContent='Ориентир за '+quantity+' шт. · демонстрационные тарифы';
      ui.price.textContent=range;
      ui.explanation.textContent=high.minimumApplied?'По обоим сценариям действует минимальная цена заказа.':'Точную стоимость мастер уточнит после проверки детали.';
      const formula=shape==='auto'?'Сечение занимает от '+percent(fractions[0])+' до '+percent(fractions[1])+' прямоугольника по заданным размерам. ':shape==='box'?'Считаем прямоугольный блок по заданным размерам. ':shape==='cylinder'?'Считаем цилиндр с овальным основанием. ':'Считаем эллипсоид по трём размерам. ';
      ui.formula.textContent=formula+'Сравниваем заполнение 10 % и 40 %. Для всего тиража это примерно '+mm(low.massGrams)+'–'+mm(high.massGrams)+' г пластика. Подготовка — '+mm(pricing.setup)+' ₽, печать — '+mm(pricing.hourly)+' ₽/ч, минимум за заказ — '+mm(pricing.minimum)+' ₽.';
      if(Math.max(width,height,depth)>300){
        ui.warning.hidden=false;
        ui.warning.textContent='Для крупного изделия мастер проверит ориентацию или предложит печать по частям.';
      }
      if(hasChat){
        const intro=isExample?'Здравствуйте! Хочу обсудить печать шестерни по примеру с сайта.':'Здравствуйте! Хочу уточнить стоимость печати по фото.';
        ui.contact.href=draftLink(telegram,workTitle,intro,[
          'Размеры '+[width,height,depth].map(mm).join(' × ')+' мм'+(!workTitle && measured.size===3?'':' (примерные)'),
          'Форма — '+ui.shape.selectedOptions[0].textContent.toLocaleLowerCase('ru')+', материал — '+material+', тираж — '+quantity+' шт.',
          'Ориентир по калькулятору — '+range+'.'+(isExample||workTitle?'':' Фото приложу отдельно.')]);
        ui.contact.hidden=false;
        ui.privacy.textContent=workTitle?'В черновик попадут название работы, параметры и ориентир стоимости.':isExample?'В черновик попадут параметры примера и цена.':'В черновик попадут параметры и цена. Само фото можно прикрепить в Telegram вручную.';
        ui.privacy.hidden=false;
      }
    } catch(error) {
      ui.label.textContent='Проверьте параметры';
      ui.price.textContent='';
      ui.explanation.textContent=error instanceof RangeError?error.message:'Не удалось получить цену. Проверьте параметры или свяжитесь с мастером.';
    }
    ui.running.textContent=ui.price.textContent?'За '+quantity+' шт. ≈ '+ui.price.textContent:ui.explanation.textContent;
  }
  function reset(){
    job?.abort();job=undefined;profile=undefined;measured.clear();isExample=false;workTitle='';
    root.classList.remove('pe-from-gallery');
    ui.example.disabled=false;
    root.removeAttribute('aria-busy');
    ui.start.hidden=false;ui.result.hidden=true;
    ui.preview.width=ui.preview.height=1;
    ui.quantity.value=1;ui.material.selectedIndex=0;
    ui.filename.textContent=ui.price.textContent=ui.formula.textContent=ui.running.textContent='';
    ui.file.value='';hideContact();message();
  }
  async function load(file,example=false,work=null){
    if((!file&&!example&&!work) || signal.aborted) return;
    reset();
    const run=job=new AbortController();
    root.setAttribute('aria-busy','true');message(work?'Открываем работу из портфолио…':example?'Открываем пример…':'Проверяем снимок…');
    try {
      if(example||work){
        ui.example.disabled=true;
        const response=await fetch(work?.url??new URL('./gear.webp',import.meta.url),{signal:run.signal,credentials:'omit',cache:'force-cache',redirect:'error'});
        if(!response.ok) throw new Error('Пример не загрузился. Повторите попытку или выберите своё фото.');
        const image=await response.blob();
        file=new File([image],work?'Портфолио':'Шестерня.webp',{type:image.type});
        if(run.signal.aborted) return;
      }
      const canvas=await decode(file,run.signal);
      if(!canvas||run.signal.aborted) return;
      isExample=example;
      workTitle=work?.title??'';
      root.classList.toggle('pe-from-gallery',!!work);
      profile=analyse(canvas);
      paint(ui.preview,canvas,profile);
      ui.filename.textContent=work?'Из портфолио · '+workTitle:example?'Пример · Шестерня':file.name;
      ui.preview.setAttribute('aria-label',work?'Фото работы «'+workTitle+'»':example?'Пример с шестернёй':'Загруженное фото детали');
      ui.analysis.textContent=profile.found?'Рамка показывает найденный предмет. Если контур неточный, снимите деталь на другом фоне или задайте форму вручную.':'Не удалось уверенно выделить предмет. Для оценки взяли пропорции всего кадра. Проверьте размеры и выберите форму.';
      ui.shape.options[0].textContent=profile.found?labels.auto:'Нужна проверка';
      ui.shape.value='auto';ui.lock.checked=true;
      ui.width.value=Math.max(0.1,round(100*Math.min(profile.aspect,1)));
      ui.height.value=Math.max(0.1,round(100*Math.min(1/profile.aspect,1)));
      ui.depth.value=30;
      ui.start.hidden=true;ui.result.hidden=false;
      recalculate();message();
    }catch(error){
      if(run.signal.aborted)return;
      reset();
      message(work?'Фото работы не загрузилось. Выберите другую работу или загрузите свой снимок.':example?'Пример не загрузился. Повторите попытку или выберите своё фото.':error instanceof Error && /[А-Яа-я]/.test(error.message)?error.message:'Не удалось прочитать фото. Попробуйте JPG или PNG.',true);
    } finally {
      if(job===run)root.removeAttribute('aria-busy');
    }
  }
  listen(host,'azbuka:estimate-work',event=>{
    const work=galleryPhoto(content.works,event.detail);
    if(work) load(null,false,work);
  });
  listen(ui.choose,'click',()=>ui.file.click());
  listen(ui.example,'click',()=>load(null,true));
  listen(ui.change,'click',()=>ui.file.click());
  listen(ui.remove,'click',()=>{reset();ui.choose.focus({preventScroll:true});});
  listen(ui.file,'change',()=>{const file=ui.file.files?.[0];ui.file.value='';load(file);});
  const isFile=ev=>Array.from(ev.dataTransfer?.types??[]).includes('Files');
  listen(root,'dragover',ev=>{if(isFile(ev)){ev.preventDefault();root.classList.add('pe-drag');}});
  listen(root,'dragleave',ev=>{if(!root.contains(ev.relatedTarget)) root.classList.remove('pe-drag');});
  listen(root,'drop',ev=>{
    ev.preventDefault();root.classList.remove('pe-drag');
    if(ev.dataTransfer?.files?.length!==1){reset();message('Выберите один снимок детали.',true);return;}
    load(ev.dataTransfer.files[0]);
  });
  function updateDimensions(key){
    if(!profile) return;
    measured.add(key);
    if(ui.lock.checked && key!=='depth'){
      const n=numeric(ui[key]), other=key==='width'?ui.height:ui.width;
      if(isDim(n)){
        other.value=Math.max(0.1,round(key==='width'?n/profile.aspect:n*profile.aspect));
        measured.delete(other.dataset.photo);
      }
    }
    recalculate();
  }
  for(const key of ['width','height','depth']) listen(ui[key],'input',()=>updateDimensions(key));
  listen(ui.lock,'change',()=>{if(ui.lock.checked)updateDimensions('width');});
  for(const key of ['shape','material','quantity']) listen(ui[key],'input',recalculate);
  const dispose=()=>{events.abort();reset();root.remove();installed.delete(host);};
  installed.set(host,dispose);
  return dispose;
}
