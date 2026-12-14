import { getRatings, moderateRating, demoRatings, resetDemoRatings } from './ratings.mjs';

const statuses = {
  pending: ['На проверке', 'На проверке'],
  published: ['Опубликован', 'Опубликованы'],
  rejected: ['Отклонён', 'Отклонены']
};
const actions = {
  published: ['Опубликовать', 'Опубликовать отзыв?', 'Оценка и текст войдут в отзывы о товаре. Проверьте, что текст не содержит личных данных.', 'Отзыв опубликован.'],
  rejected: ['Отклонить', 'Отклонить отзыв?', 'Отзыв будет скрыт от посетителей. Его можно вернуть на проверку.', 'Отзыв отклонён.'],
  pending: ['Вернуть на проверку', 'Вернуть отзыв на проверку?', 'До повторной публикации посетители не увидят отзыв и оценку.', 'Отзыв возвращён на проверку.'],
  deleted: ['Удалить', 'Удалить отзыв?', 'Оценка и текст удалятся без возможности восстановления.', 'Отзыв удалён.']
};
const paths = {
  search:'M18 10a8 8 0 1 1-16 0 8 8 0 1 1 16 0 M16 16l6 6',
  refresh:'M20 5v5h-5 M4 19v-5h5 M4 9a8.3 8.3 0 0 1 16 1 M20 15a8.3 8.3 0 0 1-16-1',
  published:'m4 12 5 5 11-11', rejected:'M6 6l12 12M6 18 18 6',
  pending:'M4 6v5h5 M4 11a8 8 0 1 1 3 7 M12 8v5l3 2',
  deleted:'M4 6h16M9 6V3h6v3M6 6l1 15h10l1-15M10 10v7m4-7v7',
  star:'m12 2 3.2 6.4 7 1-5.1 5 1.2 7.1L12 18l-6.3 3.5 1.2-7.1-5.1-5 7-1Z',
  reviews:'M4 4h16v13H9l-5 4z M8 9h8 M8 12h6'
};
const dateFormat = new Intl.DateTimeFormat('ru-RU', {
  timeZone:'Asia/Irkutsk', year:'numeric', month:'short', day:'numeric', hour:'2-digit', minute:'2-digit'
});
const pageSize = 20;
const normalize = value => String(value || '').trim().toLocaleLowerCase('ru').replaceAll('ё','е');
const pendingCount = list => list.reduce((n,r) => n + Number(r.status === 'pending'),0);

function node(tag, name='', text) {
  const item=document.createElement(tag);
  if(name) item.className=name;
  if(text!==undefined) item.textContent=text;
  return item;
}
function icon(name) {
  const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
  const path=document.createElementNS(svg.namespaceURI,'path');
  for(const [key,value] of Object.entries({viewBox:'0 0 24 24',fill:name==='star'?'currentColor':'none',stroke:'currentColor','stroke-width':'1.7','stroke-linejoin':'round','stroke-linecap':'round','aria-hidden':'true',class:'ra-icon'})) svg.setAttribute(key,value);
  path.setAttribute('d',paths[name]);svg.append(path);return svg;
}
function button(title, name, click, glyph='') {
  const item=node('button',name);
  item.type='button';
  if(glyph) item.append(icon(glyph));
  item.append(title);
  item.addEventListener('click',click);
  return item;
}
function score(n) {
  const stars=node('span','ra-stars');
  stars.setAttribute('role','img');
  stars.setAttribute('aria-label','Оценка '+n+' из 5');
  for(let i=1;i<=5;i++) {
    const star=icon('star');
    if(i>n) star.classList.add('ra-dim');
    stars.append(star);
  }
  stars.append(node('b','',n+' / 5'));
  return stars;
}
function optionFilter(label, entries=[]) {
  const sel=node('select');
  sel.setAttribute('aria-label',label);
  for(const [key,title] of entries) sel.add(new Option(title,key));
  return sel;
}
function validRow(r) {
  return r && typeof r.id==='string' && r.id && typeof r.productId==='string'
    && /^[a-zA-Z0-9_-]{1,60}$/.test(r.productId) && Object.hasOwn(statuses,r.status)
    && Number.isInteger(r.rating) && r.rating>=1 && r.rating<=5 && typeof r.text==='string'
    && r.text.length<=1000 && typeof r.createdAt==='string' && Number.isFinite(Date.parse(r.createdAt));
}

// The sidebar, dashboard and moderation page share one owner fetch. Review text
// is dropped on sign-out, and an older request cannot replace a newer session.
export function createModeration(onCount) {
  let records=[], problem='', expired=false, loading=false, changing=false, active=false, ticket=0, readAt=0, current;
  function paint() {
    onCount(problem ? null : pendingCount(records));
    if(current?.root.isConnected) current.update();
    else current=undefined;
  }
  async function refresh() {
    if(!active || changing) return;
    const run=++ticket;
    loading=true;
    current?.busy(true);
    try {
      const result=await getRatings(true);
      if(run!==ticket || !active) return;
      if(!Array.isArray(result) || !result.every(validRow)) throw new Error('В списке отзывов есть некорректные данные. Обновите список.');
      records=[...result].sort((a,b)=>Date.parse(b.createdAt)-Date.parse(a.createdAt));
      problem='';expired=false;
    } catch(error) {
      if(run!==ticket || !active) return;
      records=[];
      expired=error.status===401;
      problem=error.message || 'Не удалось прочитать отзывы. Попробуйте ещё раз.';
    } finally {
      if(active && run===ticket) {
        readAt=Date.now(); loading=false;paint();
      }
    }
  }
  async function change(row, next, name, api) {
    if(changing || loading || !active) return;
    const [label,title,detail,success]=actions[next];
    const accepted=await api.ask(title,'«'+name+'» · '+row.rating+' из 5. '+detail,label);
    if(!accepted || !active || changing || loading) return;
    if(!records.some(o=>o.id===row.id && o.status===row.status)){
      api.note('Статус изменился. Проверьте обновлённый список.',true);
      return;
    }
    changing=true;
    api.busy(true);
    try {
      await moderateRating(row.id,next);
      api.note(success);
    } catch(error) {
      api.note(error.message || 'Не удалось изменить отзыв. Повторите попытку.',true);
      if(error.status===401) await api.reauthenticate?.();
    } finally {
      changing=false;api.busy(false);
      await refresh();
    }
  }
  window.addEventListener('ratings:change',()=>{if(active&&!changing) refresh();});
  window.addEventListener('focus',()=>{if(active&&!loading&&!changing&&Date.now()-readAt>10000)refresh();});

  function render(host, api) {
    const products=new Map(api.content.products.map(p=>[p.id,p]));
    const titleOf=id=>products.get(id)?.title || 'Товар удалён · '+id;
    const root=node('div','ra');host.append(root);
    const filters=node('section','ra-filters');
    filters.setAttribute('aria-label','Фильтры отзывов');
    const tabs=node('div','ra-states');
    tabs.setAttribute('role','group');tabs.setAttribute('aria-label','Статус отзывов');
    const inputs=node('div','ra-fields');
    const search=node('input');search.type='search';search.id='rating-search';search.autocomplete='off';
    search.placeholder='Поиск по отзывам';search.setAttribute('aria-label','Текст, товар или артикул');
    const searchWrap=node('div','ra-q');searchWrap.append(icon('search'),search);
    const product=optionFilter('Фильтр по товару');
    product.id='rating-product';
    const rating=optionFilter('Фильтр по оценке',[['','Все оценки'],['5','5 звёзд'],['4','4 звезды'],['3','3 звезды'],['2','2 звезды'],['1','1 звезда']]);
    rating.id='rating-score';
    inputs.append(searchWrap,product,rating);
    const info=node('div','ra-info');
    const count=node('p');count.setAttribute('role','status');
    const reset=button('Сбросить фильтры','',clear);
    info.append(count,reset);
    filters.append(tabs,inputs,info);
    const list=node('div','ra-list');
    const more=button('Показать ещё','button subtle ra-more',()=>{
      const index=limit;limit+=pageSize;draw();
      list.children[index]?.querySelector('button')?.focus({preventScroll:true});
    });
    const head=node('div','ra-head');
    const mode=node('div','ra-mode');
    mode.append(icon('reviews'),node('b','',demoRatings?'Локальное демо':'Отзывы магазина'),
      node('span','',demoRatings?'Изменения видны в этом браузере.':'Решения применяются сразу.'));
    const reload=button('Обновить','ra-refresh',refresh,'refresh');
    head.append(mode,reload);
    root.append(head,filters,list,more,node('p','ra-note','Время указано по Иркутску. В рейтинг входят только опубликованные оценки.'));
    let status=api.action==='pending'?'pending':null, limit=pageSize;
    const triggers=new Map();
    for(const [key,title] of [['','Все'],...Object.entries(statuses).map(([k,v])=>[k,v[1]])]) {
      const control=button(title,'ra-state',()=>{status=key;filter();});
      control.dataset.status=key;
      control.append(node('span'));tabs.append(control);triggers.set(key,control);
    }
    function clear() {
      search.value='';product.value='';rating.value='';status='';filter();
    }
    function filter(){limit=pageSize;draw();}
    function busy(value) {
      reload.disabled=value;
      list.setAttribute('aria-busy',String(value));
      list.inert=value;
    }
    function empty(title,message,action) {
      const card=node('div','ra-blank');
      card.append(icon('reviews'),node('h2','',title),node('p','',message));
      if(action)card.append(action);
      list.replaceChildren(card);
    }
    function review(row) {
      const item=products.get(row.productId);
      const name=titleOf(row.productId);
      const card=node('article','ra-card');card.dataset.reviewId=row.id;
      const top=node('div','ra-top');
      const heading=node('div','ra-title');
      const details=node('div');
      if(item?.image){
        const img=node('img');img.alt='';img.loading='lazy';
        img.onerror=()=>img.remove();heading.append(img);
        api.resolveMedia(item.image).then(src=>{if(src)img.src=src;else img.remove();}).catch(()=>img.remove());
      }
      const title=node(item?.active && api.content.shop.enabled?'a':'strong','',name);
      if(title.tagName==='A') {
        title.href=api.catalogURL+'#product/'+encodeURIComponent(row.productId);
        title.target='_blank';title.rel='noopener';
      }
      details.append(title,node('small','',item ? item.sku+(item.active?'':' · скрыт') : row.productId));
      heading.append(details);
      const badge=node('span','ra-badge',statuses[row.status][0]);badge.dataset.status=row.status;
      top.append(heading,badge);
      const meta=node('div','ra-meta');
      const stamp=node('time','',dateFormat.format(new Date(row.createdAt)));stamp.dateTime=row.createdAt;
      meta.append(score(row.rating),node('span','','Анонимно'),stamp);
      const text=node('p','ra-text'+(row.text?'':' ra-short'),row.text || 'Оценка без комментария');
      const tools=node('div','ra-actions');
      for(const next of ['published','pending','rejected','deleted']) {
        if(row.status===next)continue;
        if(next==='published'&&!item)continue;
        const cls=next==='published'?'lime':next==='deleted'?'subtle ra-delete':'subtle';
        const control=button(actions[next][0],'button '+cls,()=>change(row,next,name,api),next);
        control.dataset.action=next;
        tools.append(control);
      }
      card.append(top,meta,text,tools);
      return card;
    }
    function draw() {
      more.hidden=true;
      filters.hidden=!!problem || !records.length;
      if(problem) return empty('Отзывы недоступны',problem,
        expired && !demoRatings ? button('Войти снова','button subtle',()=>api.reauthenticate()) :
        button('Попробовать снова','button subtle',refresh));
      if(!records.length) {
        if(loading) return empty('Загружаем отзывы…','Получаем список оценок товаров.');
        const catalog=node('a','button subtle','Открыть каталог ↗');
        catalog.href=api.catalogURL;catalog.target='_blank';catalog.rel='noopener';
        return empty('Отзывов пока нет','Когда посетитель оценит товар, отзыв появится здесь для проверки.',api.content.shop.enabled?catalog:null);
      }
      const terms=normalize(search.value).split(/\s+/).filter(Boolean);
      const found=records.filter(row=>{
        if(product.value && product.value!==row.productId) return false;
        if(rating.value && Number(rating.value)!==row.rating) return false;
        if(!terms.length) return true;
        const haystack=normalize([row.text,titleOf(row.productId),products.get(row.productId)?.sku].join(' '));
        return terms.every(t=>haystack.includes(t));
      });
      const totals={'':found.length,pending:0,published:0,rejected:0};
      for(const row of found) totals[row.status]++;
      for(const [key,control] of triggers){
        control.setAttribute('aria-pressed',String(status===key));
        control.querySelector('span').textContent=totals[key];
      }
      const results=status?found.filter(row=>row.status===status):found;
      count.textContent='Найдено '+results.length+' из '+records.length;
      reset.hidden=!(status || search.value || product.value || rating.value);
      if(!results.length){
        return empty(status==='pending'&&found.length?'Проверка завершена':'Нет совпадений',
          'Посмотрите все отзывы или измените фильтры.',button('Показать все','button subtle',clear));
      }
      list.replaceChildren(...results.slice(0,limit).map(review));
      more.hidden=limit>=results.length;
    }
    function update() {
      const selected=product.value;
      const ids=[...new Set(records.map(r=>r.productId))].sort((a,b)=>titleOf(a).localeCompare(titleOf(b),'ru'));
      product.replaceChildren(new Option('Все товары',''),...ids.map(id=>new Option(titleOf(id),id)));
      product.value=ids.includes(selected)?selected:'';
      if(status===null && !loading) status=pendingCount(records)?'pending':'';
      busy(loading);
      draw();
    }
    search.addEventListener('input',filter);
    product.addEventListener('change',filter);
    rating.addEventListener('change',filter);
    current={root,update,busy};
    if(active&&!loading&&Date.now()-readAt>2000)refresh();
    update();
  }

  return {
    render,
    start(){active=true;return refresh();},
    stop(){active=false;ticket++;current=undefined;loading=false;problem='';expired=false;records=[];readAt=0;onCount(null);},
    reset(){if(demoRatings) resetDemoRatings();}
  };
}
