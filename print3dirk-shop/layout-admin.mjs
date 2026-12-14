import { defaultEditorial } from './editorial.mjs';

const names = {
  catalog: 'Каталог', calculator: 'Калькулятор', works: 'Портфолио',
  services: 'Услуги', media: 'Фото и видео', reviews: 'Отзывы', faq: 'Вопросы и ответы'
};
const defaults = Object.keys(names);
const modelNames = {
  gear: 'Шестерня Moulinex HV1', car: 'Брелок-внедорожник',
  fan: 'Крыльчатка Albany', lamp: 'Светильник-тыква'
};
const modelIds = Object.keys(modelNames);
const paths = {
  grip: 'M8 5h.2M16 5h.2M8 12h.2M16 12h.2M8 19h.2M16 19h.2',
  up: 'm6 15 6-6 6 6', down: 'm6 9 6 6 6-6',
  shop: 'M3 9h18l-2-6H5L3 9Zm2 0v12h14V9M9 21v-7h6v7',
  undo: 'm9 4-6 6 6 6M3 10h12a6 6 0 0 1 0 12',
  phone: 'M6 2h12v20H6zM11 19h2', desktop: 'M2 4h20v13H2zM12 17v4M8 21h8',
  left: 'm15 6-6 6 6 6', right: 'm9 6 6 6-6 6', pause:'M9 5v14M15 5v14', play:'M7 4v16l12-8z',
  gear: 'M9 3h6v3l3 2 3-1 1 5-3 1-1 3 2 2-4 3-2-2h-4l-2 2-4-3 2-2-1-3-3-1 1-5 3 1 3-2zM9 12a3 3 0 1 0 6 0 3 3 0 1 0-6 0',
  car: 'M2 17v-6l3-1 3-5h8l3 5 3 1v6h-3M5 10h14m-7 0V5M5 17a2 2 0 1 0 4 0 2 2 0 1 0-4 0M15 17a2 2 0 1 0 4 0 2 2 0 1 0-4 0M9 17h6',
  fan: 'M10 10Q4 4 12 2q6-1 0 8m2 0q6-6 8 2 1 6-8 0m0 2q6 6-2 8-6 1 0-8m-2 0q-6 6-8-2-1-6 8 0M10 12a2 2 0 1 0 4 0 2 2 0 1 0-4 0',
  lamp: 'M12 7q-2-4 2-5m-2 5c-13-5-13 18 0 13 13 5 13-18 0-13zm0 0c-6 0-6 13 0 13 6 0 6-13 0-13z'
};
function icon(id) {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  const path = document.createElementNS(svg.namespaceURI, 'path');
  svg.setAttribute('viewBox','0 0 24 24');
  svg.setAttribute('aria-hidden','true');
  path.setAttribute('d', paths[id]);
  svg.append(path);
  return svg;
}
function el(tag, name, text) {
  const node = document.createElement(tag);
  if (name) node.className = 'la-' + name;
  if (text) node.textContent = text;
  return node;
}
function button(name, label, action, glyph) {
  const node = el('button', name);
  node.type = 'button';
  node.title = label;
  node.setAttribute('aria-label', label);
  node.addEventListener('click', action);
  if (glyph) node.append(icon(glyph));
  return node;
}

// Old drafts can predate the shop. Never omit a section or store a second
// catalog switch: its visibility always follows shop.enabled.
function readLayout(raw) {
  const list = [];
  const seen = new Set();
  for (const item of Array.isArray(raw) ? raw : []) {
    const id = item?.id;
    if (!defaults.includes(id) || seen.has(id)) continue;
    seen.add(id);
    list.push({id, visible: id === 'catalog' || item.visible !== false});
  }
  for (const id of defaults) if (!seen.has(id)) list.push({id, visible: true});
  return list;
}

function hasContent(id, content) {
  if (id === 'catalog') return content.shop?.enabled !== false;
  if (id === 'calculator') return true;
  if (id === 'reviews') return content.reviews?.some(item => item.text?.trim());
  if (id === 'faq') return content.faq?.some(item => item.question?.trim() && item.answer?.trim());
  return !!content[id]?.length;
}

// The miniature uses only this draft. No iframe, second renderer, checkout,
// private order data or uploads are needed to try a different arrangement.
function thumb(src, video) {
  const box = el('span', 'thumb', video ? '▶' : '');
  if (!src || video) return box;
  const image = el('img');
  image.alt = '';
  image.draggable = false;
  image.decoding = 'async';
  image.addEventListener('error', () => image.remove(), {once:true});
  const local = /^(?:\.\/|\/)?assets\/([\w.-]+)$/.exec(src);
  if (local) image.src = './assets/' + local[1];
  else if (/^\/uploads\/[\w.-]+$/.test(src)) {
    const origin = document.querySelector('meta[name="content-origin"]')?.content.trim();
    if (!origin || /^https:\/\/[\w.-]+\/?$/.test(origin)) image.src = new URL(src, origin || location.origin).href;
  } else if (/^\.\/demo-media\/[\w.-]+$/.test(src)) {
    import('./demo-admin.mjs').then(api => api.resolveMedia(src))
      .then(url => { if (url) image.src = url; }).catch(() => image.remove());
  }
  box.append(image);
  return box;
}

function makePreview(content) {
  const copy = {...defaultEditorial, ...content.editorial};
  const panel = el('section', 'preview');
  const head = el('div', 'head');
  const devices = el('div', 'devices');
  const screen = el('div', 'screen');
  function resize(mobile) {
    screen.classList.toggle('la-phone', mobile);
    phone.setAttribute('aria-pressed', String(mobile));
    desktop.setAttribute('aria-pressed', String(!mobile));
  }
  const desktop = button('device', 'Схема для компьютера', () => resize(false), 'desktop');
  const phone = button('device', 'Схема для телефона', () => resize(true), 'phone');
  resize(false);
  devices.append(desktop,phone);
  head.append(el('h2','heading','Схема страницы'),devices);
  const top = el('div','top',content.brand);
  const hero = el('div','hero');
  const title = el('strong','',content.hero?.title);
  title.append(' ',el('em','',content.hero?.accent));
  const firstModel = content.stage?.pieces?.find(p => p.visible)?.id;
  hero.append(title,modelImage(modelIds.includes(firstModel) ? firstModel : 'gear'));
  const body = el('div','body');
  const snippets = new Map();
  const active = (content.products || []).filter(p => p.active);
  for (const id of defaults) {
    const label = id === 'catalog' ? content.shop?.title : copy[(id === 'calculator' ? 'calc' : id) + 'Title'];
    const piece = el('div','piece');
    piece.dataset.block = id;
    piece.append(el('strong','',label || names[id]));
    if (['catalog','works','media'].includes(id)) {
      const strip = el('span', 'strip');
      const items = id === 'catalog' ? active : content[id];
      for (const item of items?.slice(0,4) || []) strip.append(thumb(item.image || item.src, item.kind === 'video'));
      piece.append(strip);
    } else if (id === 'calculator') {
      const price = Number(content.pricing?.minimum) || 0;
      piece.append(el('span','price',price > 0 ? 'от ' + price.toLocaleString('ru-RU') + ' ₽' : '₽'));
    } else piece.append(el('span','lines'));
    snippets.set(id, piece);
  }
  screen.append(top, hero, body, el('div','bottom',copy.contactTitle || 'Контакты'));
  panel.append(head,screen,el('p','footnote','Первый экран и контакты закреплены. Пустые разделы появятся после заполнения.'));
  return {panel, update(items, selected) {
    body.replaceChildren(...items.map(item => snippets.get(item.id)));
    for (const [id, piece] of snippets) piece.classList.toggle('la-picked', selected === id);
  }};
}

// Pointer capture works for a mouse, pen or finger. Dragging only starts on
// the grip, so scrolling the page and operating the switches remain native.
function bindDrag(grip, row, list, drop) {
  grip.addEventListener('pointerdown', event => {
    if (event.button !== 0 || !event.isPrimary || list.dataset.dragging) return;
    event.preventDefault();
    const pointer = event.pointerId;
    const rows = [...list.children];
    const start = rows.indexOf(row);
    const y0 = event.clientY;
    const scroll0 = window.scrollY;
    const bounds = rows.map(item => item.getBoundingClientRect());
    const centers = bounds.map(r => r.top + r.height / 2);
    let target = start, y = y0, frame = 0;
    const distance = bounds[start].height + parseFloat(getComputedStyle(list).rowGap);
    const finish = accept => {
      cancelAnimationFrame(frame);
      events.abort();
      delete list.dataset.dragging;
      for (const item of rows) item.style.removeProperty('transform');
      row.classList.remove('la-lift');
      if (grip.hasPointerCapture(pointer)) grip.releasePointerCapture(pointer);
      if (accept && target !== start && list.isConnected && !list.closest('[inert]')) drop(target);
    };
    const move = () => {
      if (!list.isConnected || list.closest('[inert]')) return finish(false);
      const delta = y - y0 + window.scrollY - scroll0;
      const position = centers[start] + delta;
      target = centers.reduce((best, center, i) => Math.abs(center - position) < Math.abs(centers[best] - position) ? i : best, start);
      const shift = Math.min(centers.at(-1) - centers[start], Math.max(centers[0] - centers[start], delta));
      rows.forEach((item, i) => {
        const offset = i === start ? shift : i > start && i <= target ? -distance : i < start && i >= target ? distance : 0;
        item.style.transform = 'translateY(' + offset + 'px)';
      });
    };
    const scroll = () => {
      frame = 0;
      const limit = Math.min(innerHeight, document.querySelector('.save-bar')?.getBoundingClientRect().top || innerHeight);
      const dy = y < 72 ? -10 : y > limit - 40 ? 10 : 0;
      if (!dy || !list.isConnected) return;
      const before = window.scrollY;
      window.scrollBy(0,dy);
      if (before !== window.scrollY) { move(); frame = requestAnimationFrame(scroll); }
    };
    const events = new AbortController();
    const opt = {signal:events.signal};
    grip.setPointerCapture(pointer);
    list.dataset.dragging = 'true';
    row.classList.add('la-lift');
    grip.addEventListener('pointermove', e => {
      if (e.pointerId !== pointer) return;
      y = e.clientY;
      move();
      if (!frame) frame = requestAnimationFrame(scroll);
    },opt);
    grip.addEventListener('pointerup', e => {
      if (e.pointerId === pointer) { y = e.clientY; move(); finish(true); }
    },opt);
    for (const type of ['pointercancel','lostpointercapture']) grip.addEventListener(type, () => finish(false), opt);
    window.addEventListener('keydown', e => { if (e.key === 'Escape') finish(false); }, opt);
    window.addEventListener('blur', () => finish(false), opt);
  });
}

export function renderLayoutAdmin(host, content, onChange, options = {}) {
  const root = el('div','root');
  const card = el('section','edit');
  const header = el('div','head');
  const counter = el('span','count');
  const live = el('span','status');
  live.setAttribute('role','status');
  const list = el('ol','list');
  list.setAttribute('aria-label','Разделы главной страницы');
  const preview = makePreview(content);
  let items = readLayout(content.layout);
  const history = [];
  const controls = new Map();
  const undo = button('undo','Отменить последнее изменение', () => {
    if (history.length) apply(history.pop(), '', 'Изменение отменено', false);
  }, 'undo');
  undo.append('Отменить');
  const reset = button('reset','Вернуть исходный порядок блоков', () => {
    apply(defaults.map(id => items.find(entry => entry.id === id)), '', 'Порядок восстановлен. Видимость сохранена.');
  });
  reset.append('Стандартный порядок');

  function paint(selected) {
    const shown = items.filter(item => item.visible && hasContent(item.id, content));
    counter.textContent = 'Видно ' + shown.length + ' из ' + items.length;
    undo.disabled = !history.length;
    reset.disabled = items.every((item,i) => item.id === defaults[i]);
    items.forEach(({id,visible}, i) => {
      const {row,up,down,toggle,status} = controls.get(id);
      if (list.children[i] !== row) list.insertBefore(row, list.children[i] || null);
      up.setAttribute('aria-disabled', String(i === 0));
      down.setAttribute('aria-disabled', String(i === items.length - 1));
      const ready = hasContent(id,content);
      row.classList.toggle('la-off', !visible || !ready);
      row.classList.toggle('la-selected', selected === id);
      if (id === 'catalog') status.textContent = ready ? 'Включён в магазине' : 'Магазин выключен';
      else {
        toggle.setAttribute('aria-checked', String(visible));
        toggle.title = (visible ? 'Скрыть' : 'Показать') + ' раздел «' + names[id] + '»';
        status.textContent = !visible ? 'Скрыт' : ready ? 'На сайте' : 'Нет записей';
      }
    });
    preview.update(shown,selected);
  }
  function apply(next, id, message, record = true) {
    if (record) {
      history.push(items);
      if (history.length > 50) history.shift();
    }
    items = next;
    content.layout = items;
    paint(id);
    live.textContent = message;
    onChange();
  }
  function move(id,to,trigger) {
    const from = items.findIndex(entry => entry.id === id);
    if (to < 0 || to >= items.length || from === to) return;
    const next = [...items];
    next.splice(to,0,...next.splice(from,1));
    apply(next,id,names[id] + '. Позиция ' + (to + 1) + ' из ' + items.length + '.');
    trigger?.focus({preventScroll:true});
    trigger?.scrollIntoView({block:'nearest'});
  }
  for (const id of defaults) {
    const row = el('li','row');
    row.dataset.section = id;
    const grip = el('span','grip');
    grip.append(icon('grip'));
    grip.title = 'Перетащите блок';
    bindDrag(grip, row, list, to => move(id,to));
    const caption = el('div','label');
    const status = el('small','hint');
    caption.append(el('strong','',names[id]),status);
    const arrow = (direction, label, offset) => button('arrow','Переместить «' + names[id] + '» ' + label,
      e => move(id,items.findIndex(entry => entry.id === id) + offset,e.currentTarget),direction);
    const up = arrow('up','выше',-1);
    const down = arrow('down','ниже',1);
    let toggle;
    if (id === 'catalog') {
      toggle = button('shop','Настроить видимость каталога в магазине', () => options.openShop?.(), 'shop');
      toggle.disabled = typeof options.openShop !== 'function';
    } else {
      toggle = button('toggle','Показывать раздел «' + names[id] + '»', () => {
        const next = items.map(entry => entry.id === id ? {id,visible:!entry.visible} : entry);
        const shown = next.find(entry => entry.id === id).visible;
        const message = !shown ? 'Раздел скрыт.' : hasContent(id,content) ? 'Раздел включён.' : 'Раздел появится после заполнения.';
        apply(next, id, names[id] + '. ' + message);
      });
      toggle.setAttribute('role','switch');
    }
    row.append(grip, caption, up, down, toggle);
    controls.set(id,{row,up,down,toggle,status});
  }
  header.append(el('h2','heading','Блоки страницы'),counter);
  const actions = el('div','actions');
  actions.append(undo,reset);
  card.append(header,el('p','intro','Тяните за точки слева или меняйте порядок стрелками.'),list,actions,live);
  root.append(card,preview.panel);
  host.append(root);
  paint();
}

const missingArt = new Set();
function modelImage(id) {
  const box = el('span','model-art');
  if (missingArt.has(id)) { box.append(icon(id)); return box; }
  const image = el('img');
  image.draggable = false;
  image.alt = '';
  image.addEventListener('error', () => {
    missingArt.add(id);
    box.replaceChildren(icon(id));
  }, {once:true});
  image.src = './assets/stage-' + id + '.webp';
  box.append(image);
  return box;
}

function titleError(value) {
  if (typeof value !== 'string' || !value.trim()) return 'Укажите название модели.';
  if (value.length > 80) return 'Сократите название модели до 80 символов.';
  return '';
}

export function validateStage(content) {
  const stage = content?.stage;
  if (!stage) return null; // Legacy drafts use the default set until their first change.
  if (typeof stage.autoplay !== 'boolean' || !Array.isArray(stage.pieces) ||
      stage.pieces.length !== modelIds.length ||
      !modelIds.every(id => stage.pieces.some(p => p?.id === id && typeof p.visible === 'boolean'))) {
    return {error:'Проверьте состав 3D-витрины.'};
  }
  for (const piece of stage.pieces) {
    const error = titleError(piece.title);
    if (error) return {error, id:piece.id};
  }
  return stage.pieces.some(p => p.visible) ? null : {error:'Оставьте хотя бы одну видимую модель.'};
}

function stagePreview() {
  const panel = el('section','preview');
  panel.classList.add('la-stage-preview');
  const heading = el('div','head');
  const position = el('span','position');
  heading.append(el('h2','heading','Предпросмотр'),position);
  const scene = el('div','scene');
  const name = el('strong','scene-name');
  const actions = el('div','scene-controls');
  const track = el('div','track');
  const previous = button('device','Предыдущая модель', () => step(-1), 'left');
  const next = button('device','Следующая модель', () => step(1), 'right');
  let visible = [], autoplay = false, paused = false, index = 0;
  const pause = button('device','Остановить предпросмотр', () => {
    paused = !paused;
    play();
  });
  const shortMotion = matchMedia('(prefers-reduced-motion: reduce)');
  function play() {
    track.replaceChildren();
    pause.hidden = !autoplay || visible.length < 2 || shortMotion.matches;
    if (pause.hidden) return;
    pause.replaceChildren(icon(paused ? 'play' : 'pause'));
    pause.title = paused ? 'Продолжить предпросмотр' : 'Остановить предпросмотр';
    pause.setAttribute('aria-label', pause.title);
    if (!paused) {
      // The progress animation is also the clock. Leaving the editor removes
      // the element and stops it without a persistent interval.
      const progress = el('span','elapsed');
      progress.addEventListener('animationend', () => step(1), {once:true});
      track.append(progress);
    }
  }
  function step(delta) {
    index = (index + visible.length + delta) % visible.length;
    const piece = visible[index];
    scene.replaceChildren(modelImage(piece.id));
    name.textContent = piece.title.trim() || modelNames[piece.id];
    position.textContent = String(index+1).padStart(2,'0') + ' / ' + String(visible.length).padStart(2,'0');
    previous.hidden = next.hidden = visible.length < 2;
    play();
  }
  actions.append(previous,pause,next);
  panel.append(heading,scene,name,actions,track,
    el('p','footnote','Здесь показаны миниатюры. На сайте посетитель сможет повернуть каждую модель.'));
  return {
    panel,
    show(stage, selected) {
      visible = stage.pieces.filter(piece => piece.visible);
      autoplay = stage.autoplay;
      index = Math.max(0,visible.findIndex(piece => piece.id === selected));
      step(0);
    },
    rename(piece) {
      if (visible[index]?.id === piece.id) name.textContent = piece.title.trim() || modelNames[piece.id];
    },
  };
}

export function renderStageAdmin(host, content, onChange) {
  const source = Array.isArray(content.stage?.pieces) ? content.stage.pieces : [];
  const ids = [...new Set([...source.map(p => p?.id).filter(id => modelIds.includes(id)), ...modelIds])];
  const pieces = ids.map(id => {
    const value = source.find(p => p?.id === id);
    return {id,title:typeof value?.title === 'string' ? value.title : modelNames[id],visible:value?.visible !== false};
  });
  if (!pieces.some(p => p.visible)) pieces[0].visible = true;
  const stage = {autoplay:content.stage?.autoplay !== false, pieces};
  const root = el('div','root');
  root.classList.add('la-stage');
  const card = el('section','edit');
  const head = el('div','head');
  const count = el('span','count');
  head.append(el('h2','heading','Модели витрины'),count);
  const autoplay = el('div','autoplay');
  const info = el('div','label');
  const autoNote = el('small','hint');
  info.append(el('strong','','Автосмена моделей'),autoNote);
  const auto = button('toggle','Автосмена моделей', () => {
    stage.autoplay = !stage.autoplay;
    update(stage.autoplay ? 'Автосмена включена.' : 'Автосмена выключена.');
  });
  auto.setAttribute('role','switch');
  autoplay.append(info,auto);
  const list = el('ol','list');
  list.setAttribute('aria-label','Порядок моделей');
  const preview = stagePreview();
  const notice = el('div','stage-note');
  notice.setAttribute('role','status');
  const rows = new Map();
  function save() {
    content.stage = stage;
    onChange();
  }
  function update(message) {
    const shown = pieces.filter(p => p.visible);
    count.textContent = 'Видно ' + shown.length + ' из ' + pieces.length;
    auto.setAttribute('aria-checked', String(stage.autoplay));
    autoNote.textContent = shown.length === 1 ? 'Для смены включите ещё одну модель.' :
      stage.autoplay ? 'Модели сменяются по порядку.' : 'Только ручное переключение.';
    pieces.forEach((piece,i) => {
      const {row,up,down,toggle,status} = rows.get(piece.id);
      if (list.children[i] !== row) list.insertBefore(row,list.children[i] || null);
      row.classList.toggle('la-off', !piece.visible);
      row.classList.toggle('la-selected', piece === shown[0]);
      status.textContent = !piece.visible ? 'Скрыта' : piece === shown[0] ? 'На старте' :
        'Модель ' + (shown.indexOf(piece) + 1);
      up.setAttribute('aria-disabled',String(i===0));
      down.setAttribute('aria-disabled',String(i===pieces.length-1));
      toggle.setAttribute('aria-checked',String(piece.visible));
      toggle.setAttribute('aria-disabled', String(piece.visible && shown.length === 1));
      toggle.title = piece.visible && shown.length === 1 ? 'Оставьте хотя бы одну видимую модель' :
        (piece.visible ? 'Скрыть' : 'Показать') + ' модель «' + modelNames[piece.id] + '»';
    });
    preview.show(stage);
    if (message) {
      notice.textContent = message;
      save();
    }
  }
  function move(piece, to, trigger) {
    const from = pieces.indexOf(piece);
    if (to < 0 || to >= pieces.length || to === from) return;
    pieces.splice(to,0,...pieces.splice(from,1));
    update('Позиция ' + (to+1) + ' из ' + pieces.length + '.');
    trigger?.focus({preventScroll:true});
    trigger?.scrollIntoView({block:'nearest'});
  }
  for (const piece of pieces) {
    const {id} = piece;
    const row = el('li','row');
    row.dataset.model = id;
    const grip = el('span','grip');
    grip.append(icon('grip'));
    grip.title = 'Перетащите модель';
    bindDrag(grip,row,list,to => move(piece,to));
    const label = el('label','model-label');
    const status = el('span','model-status');
    const input = el('input','model-title');
    const feedback = el('small','model-error');
    input.id = 'stage-title-' + id;
    input.type = 'text';
    input.value = piece.title;
    input.required = true;
    input.maxLength = 80;
    input.placeholder = modelNames[id];
    input.setAttribute('aria-label','Название модели «' + modelNames[id] + '»');
    feedback.id = input.id + '-error';
    input.setAttribute('aria-describedby',feedback.id);
    function checkTitle() {
      const error = titleError(input.value);
      input.setAttribute('aria-invalid',String(!!error));
      input.setCustomValidity(error);
      feedback.textContent = error;
      feedback.hidden = !error;
    }
    checkTitle();
    input.addEventListener('focus', () => preview.show(stage,id));
    input.addEventListener('input', () => {
      piece.title = input.value;
      checkTitle();
      preview.rename(piece);
      save();
    });
    label.append(status,input,feedback);
    const arrow = (direction, hint, offset) => button('arrow','Переместить «' + modelNames[id] + '» ' + hint,
      event => move(piece,pieces.indexOf(piece)+offset,event.currentTarget),direction);
    const up = arrow('up','выше',-1);
    const down = arrow('down','ниже',1);
    const toggle = button('toggle','Показывать модель «' + modelNames[id] + '»', () => {
      if (piece.visible && !pieces.some(item => item !== piece && item.visible)) {
        notice.textContent = 'Оставьте хотя бы одну видимую модель.';
        return;
      }
      piece.visible = !piece.visible;
      update(piece.visible ? 'Модель включена.' : 'Модель скрыта.');
    });
    toggle.setAttribute('role','switch');
    rows.set(id,{row,up,down,toggle,status});
    row.append(grip,modelImage(id),label,up,down,toggle);
  }
  card.append(head,el('p','intro','Первой на сайте появится верхняя видимая модель. Тяните за точки слева или используйте стрелки.'),list,autoplay,notice);
  root.append(card,preview.panel);
  host.append(root);
  update();
}
