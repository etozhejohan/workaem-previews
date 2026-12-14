import { remaining, quote, createOrder } from './orders.mjs';

const storageKey='azbuka:cart:v1:'+new URL('./',import.meta.url).pathname;
const rubles=new Intl.NumberFormat('ru-RU',{maximumFractionDigits:0});
const money=value=>rubles.format(value)+' ₽';
const pieces=n=>rubles.format(n)+' шт.';
const icon=path=>'<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="'+path+'"/></svg>';
const icons={
  close:icon('M6 6l12 12M6 18 18 6'),
  minus:icon('M5 12h14'),
  plus:icon('M5 12h14M12 5v14'),
  trash:icon('M4 6h16M9 6V3h6v3m-9 0 1 15h10l1-15m-8 4v7m4-7v7'),
  arrow:icon('M4 12h16m-7-7 7 7-7 7'),
  cube:icon('M12 2 3 7v10l9 5 9-5V7zM3 7l9 5 9-5m-9 5v10M7.5 4.5l9 5'),
  pin:icon('M20 10c0 6-8 12-8 12S4 16 4 10a8 8 0 0 1 16 0M15 10a3 3 0 1 1-6 0 3 3 0 0 1 6 0'),
  van:icon('M5 18H2V5h13v13H9m6-10h4l3 5v5h-2m-5 0h1m-7 0a2 2 0 1 1-4 0 2 2 0 0 1 4 0m11 0a2 2 0 1 1-4 0 2 2 0 0 1 4 0m-5-5h7'),
  tick:icon('m4 12 5 5L20 6')
};
const cartMarkup=`
  <header class="cr-head">
    <h2 id="cr-title">Корзина</h2><span data-cr="badge"></span>
    <button class="cr-icon" data-cr="close" type="button" aria-label="Закрыть корзину" autofocus>${icons.close}</button>
  </header>
  <div data-cr="main" class="cr-main">
    <p data-cr="memory" class="cr-hint" hidden>Хранилище браузера недоступно. Корзина сохранится только до перезагрузки страницы.</p>
    <section class="cr-scene" data-cr="empty" hidden>
      <div class="cr-stamp">${icons.cube}</div>
      <h3>В корзине пока пусто</h3>
      <p>Выберите готовое изделие в каталоге и добавьте его сюда.</p>
      <a class="cr-primary" data-browse href="./catalog.html${new URLSearchParams(location.search).get('demo')==='1'?'?demo=1':''}">Перейти в каталог ${icons.arrow}</a>
    </section>
    <section class="cr-scene" data-cr="success" hidden>
      <div class="cr-stamp">${icons.tick}</div>
      <h3 data-cr="order" tabindex="-1"></h3>
      <p>Сохранён в этом браузере. Студия не получит заказ, оплата и отправка товара не предусмотрены.</p>
      <div class="cr-receipt">
        <p><span>Товары</span><strong data-cr="ordered"></strong></p>
        <p><span>Получение</span><strong data-cr="receive"></strong></p>
        <p><span>Итого</span><strong data-cr="paid"></strong></p>
      </div>
      <a class="cr-primary" data-browse href="./catalog.html${new URLSearchParams(location.search).get('demo')==='1'?'?demo=1':''}">Продолжить покупки ${icons.arrow}</a>
    </section>
    <div data-cr="basket" hidden>
      <ul class="cr-items" data-cr="list" aria-label="Товары в корзине"></ul>
      <fieldset class="cr-field">
        <legend>Как получить</legend>
        <label class="cr-option">
          <input type="radio" name="cr-method" data-cr="pickup" value="pickup">
          ${icons.pin}<span data-cr="pickupName"></span><strong>Бесплатно</strong>
        </label>
        <label class="cr-option">
          <input type="radio" name="cr-method" data-cr="delivery" value="delivery">
          ${icons.van}<span data-cr="deliveryName"></span><strong data-cr="deliveryCost"></strong>
        </label>
        <div class="cr-threshold" data-cr="threshold" hidden>
          <div class="cr-meter" aria-hidden="true"><i data-cr="progress"></i></div>
          <p data-cr="distance"></p>
        </div>
      </fieldset>
      <div class="cr-code" data-cr="codeBox">
        <form data-cr="promoForm" novalidate>
          <input data-cr="code" aria-label="Промокод" aria-describedby="cr-promo-feedback" type="text" placeholder="Промокод" maxlength="32" autocomplete="off" spellcheck="false">
          <button type="submit">Применить</button>
        </form>
        <div data-cr="coupon" hidden><span data-cr="couponText"></span><button class="cr-icon" data-cr="discard" type="button" aria-label="Убрать промокод">${icons.close}</button></div>
        <p id="cr-promo-feedback" data-cr="promoFeedback" role="status"></p>
      </div>
      <div class="cr-summary" data-cr="summary">
        <p><span data-cr="goods"></span><strong data-cr="subtotal"></strong></p>
        <p class="cr-discount" data-cr="saving"><span>Скидка по промокоду</span><strong data-cr="discount"></strong></p>
        <p><span data-cr="method"></span><strong data-cr="shipping"></strong></p>
      </div>
    </div>
  </div>
  <div class="cr-notice" data-cr="notice" hidden>
    <span role="status" data-cr="message"></span>
    <button data-cr="undo" type="button" hidden>Вернуть</button>
  </div>
  <footer data-cr="footer" class="cr-foot" hidden>
    <p class="cr-total"><span>Итого</span><strong data-cr="total" aria-live="polite"></strong></p>
    <button class="cr-primary" data-cr="checkout" type="button"><span data-cr="action">Оформить демозаказ</span>${icons.arrow}</button>
    <p class="cr-hint">Без оплаты и личных данных. Заказ останется в этом браузере.</p>
  </footer>`;

const rowMarkup=`
  <div class="cr-picture">${icons.cube}<img alt="" loading="lazy" decoding="async" hidden></div>
  <div class="cr-about"><strong></strong><small></small></div>
  <button type="button" class="cr-icon cr-trash" data-cr-do="remove">${icons.trash}</button>
  <div class="cr-controls">
    <div class="cr-step">
      <button type="button" data-cr-do="minus">${icons.minus}</button>
      <input type="text" inputmode="numeric" role="spinbutton" aria-valuemin="1" autocomplete="off" maxlength="6">
      <button type="button" data-cr-do="plus">${icons.plus}</button>
    </div>
    <strong class="cr-amount"></strong>
  </div>`;

function rowFor(item){
  const row=document.createElement('li');
  row.className='cr-item';
  row.dataset.crId=item.id;
  row.innerHTML=rowMarkup;
  row.querySelector('.cr-about strong').textContent=item.title;
  row.querySelector('small').textContent=money(item.price)+' за шт.';
  const image=row.querySelector('img');
  if(item.image){
    image.addEventListener('error',()=>{image.hidden=true},{once:true});
    image.hidden=false;
    image.src=item.image;
  }
  const input=row.querySelector('input');
  input.setAttribute('aria-label','Количество · '+item.title);
  const controls={};
  for(const [name,label] of Object.entries({plus:'Увеличить количество',minus:'Уменьшить количество',remove:'Убрать из корзины'})){
    const btn=row.querySelector('[data-cr-do="'+name+'"]');
    btn.setAttribute('aria-label',label+' · '+item.title);
    controls[name]=btn;
  }
  return {row,input,...controls,amount:row.querySelector('.cr-amount')};
}

function randomToken(){
  const bytes=crypto.getRandomValues(new Uint8Array(16));
  return Array.from(bytes,b=>b.toString(16).padStart(2,'0')).join('');
}

function errorText(error){
  return error instanceof Error && /[А-Яа-яЁё]/.test(error.message)?error.message:'Не удалось сохранить заказ. Проверьте доступ к хранилищу браузера и попробуйте ещё раз.';
}

export function mountCart(content){
  const {products=[],shop={}}=content;
  const available=new Map(products.filter(p=>p.active).map(p=>[p.id,p]));
  const button=document.getElementById('cart-open');
  const counter=document.getElementById('cart-count');
  const dialog=document.createElement('dialog');
  dialog.className='cr-cart';
  dialog.id='shop-cart';
  dialog.setAttribute('aria-labelledby','cr-title');
  dialog.innerHTML=cartMarkup;
  document.body.append(dialog);
  const ui=Object.fromEntries([...dialog.querySelectorAll('[data-cr]')].map(e=>[e.dataset.cr,e]));
  ui.pickupName.textContent=shop.pickup;
  ui.deliveryName.textContent=shop.delivery;
  ui.codeBox.hidden=!(shop.promoCode&&shop.promoPercent);
  button?.setAttribute('aria-haspopup','dialog');
  button?.setAttribute('aria-controls',dialog.id);

  const cart=new Map(),rows=new Map();
  let method='pickup',promoCode='',busy=false,success=null,current=null,removed=null;
  let pendingToken='',adjusted=false,backdrop=false,previousFocus;
  const count=id=>cart.get(id)||0;
  const stock=id=>available.has(id)?remaining(available.get(id)):0;
  const items=()=>Array.from(cart,([id,qty])=>({id,qty}));
  const params=()=>({products,shop,method,promoCode,items:items()});
  const notify=()=>window.dispatchEvent(new Event('shop:cart'));
  function notice(text='',restore=null){
    removed=restore;
    ui.notice.hidden=!text;
    ui.message.textContent=text;
    ui.undo.hidden=!restore;
  }
  function codeError(text=''){
    ui.code.setAttribute('aria-invalid',String(!!text));
    ui.promoFeedback.textContent=text;
  }
  function load(){
    let data;
    try {data=JSON.parse(localStorage.getItem(storageKey))}
    catch(error){
      if(!(error instanceof SyntaxError)){ui.memory.hidden=false;return;}
    }
    cart.clear();
    if(Array.isArray(data?.items)){
      for(const row of data.items.slice(0,1000)){
        if(row && typeof row.id==='string' && Number.isSafeInteger(row.qty) && row.qty>0)cart.set(row.id,row.qty);
      }
    }
    method=data?.method==='delivery'?'delivery':'pickup';
    promoCode=shop.promoCode && shop.promoPercent && data?.promoCode===shop.promoCode?shop.promoCode:'';
    pendingToken=typeof data?.token==='string' && /^[a-f0-9]{32}$/.test(data.token)?data.token:'';
  }
  function store(){
    try {
      // Share a token per cart revision. Two tabs confirming the same cart
      // concurrently then resolve to a single order in the inventory ledger.
      if(cart.size){
        pendingToken ||= randomToken();
        localStorage.setItem(storageKey,JSON.stringify({items:items(),method,promoCode,token:pendingToken}));
      }
      else localStorage.removeItem(storageKey);
      ui.memory.hidden=true;
    }catch{ui.memory.hidden=false;}
  }
  function reconcile(){
    let changed=false;
    for(const [id,n] of cart){
      const max=stock(id);
      if(max<n){
        changed=true;
        if(max>0)cart.set(id,max);
        else cart.delete(id);
      }
    }
    if(changed){
      pendingToken='';
      adjusted=true;
      if(!cart.size){promoCode='';method='pickup';}
      store();
    }
    return changed;
  }
  function header(){
    let n=0;
    for(const qty of cart.values())n+=qty;
    if(counter)counter.textContent=String(n);
    button?.setAttribute('aria-label',n?'Открыть корзину, '+pieces(n):'Открыть корзину, пока пусто');
    ui.badge.textContent=pieces(n);
    ui.badge.hidden=!n||!!success;
  }
  function renderItems(){
    for(const [id,view] of rows){
      if(!cart.has(id)){view.row.remove();rows.delete(id);}
    }
    let index=0;
    for(const [id,qty] of cart){
      const item=available.get(id);
      if(!rows.has(id))rows.set(id,rowFor(item));
      const view=rows.get(id),max=stock(id);
      if(ui.list.children[index]!==view.row)ui.list.insertBefore(view.row,ui.list.children[index]||null);
      index++;
      view.amount.textContent=money(qty*item.price);
      view.input.value=String(qty);
      view.input.style.width=qty>=100?(String(qty).length+1)+'ch':'';
      view.input.setAttribute('aria-valuenow',String(qty));
      view.input.setAttribute('aria-valuemax',String(max));
      view.plus.disabled=qty>=max;
      view.minus.disabled=qty<=1;
      view.plus.title=qty>=max?'Все доступные товары в корзине':'Увеличить количество';
      view.row.querySelector('small').textContent=money(item.price)+' за шт.'+(qty>=max?' · максимум '+pieces(max):'');
    }
  }
  function totals(){
    ui.pickup.checked=method==='pickup';
    ui.delivery.checked=method==='delivery';
    ui.promoForm.hidden=!!promoCode;
    ui.coupon.hidden=!promoCode;
    ui.couponText.textContent=promoCode+' · −'+shop.promoPercent+'%';
    current=null;
    try {
      current=quote(params());
    }catch(error){
      ui.summary.hidden=true;
      ui.threshold.hidden=true;
      ui.total.textContent='—';
      ui.checkout.disabled=true;
      notice(errorText(error));
      return;
    }
    const {quantity,subtotal,shipping,discount,total}=current;
    const net=subtotal-discount;
    const free=shop.freeFrom>0&&net>=shop.freeFrom;
    ui.summary.hidden=false;
    ui.deliveryCost.textContent=free||!shop.deliveryPrice?'Бесплатно':money(shop.deliveryPrice);
    ui.threshold.hidden=!shop.freeFrom||!shop.deliveryPrice;
    if(!ui.threshold.hidden){
      ui.progress.style.transform='scaleX('+Math.min(1,net/shop.freeFrom)+')';
      ui.distance.textContent=free?'Доступна бесплатная доставка':'До бесплатной доставки ещё '+money(shop.freeFrom-net);
    }
    ui.goods.textContent='Товары · '+pieces(quantity);
    ui.subtotal.textContent=money(subtotal);
    ui.saving.hidden=!promoCode;
    ui.discount.textContent='−'+money(discount);
    ui.method.textContent=method==='delivery'?'Доставка':'Самовывоз';
    ui.shipping.textContent=shipping?money(shipping):'Бесплатно';
    ui.total.textContent=money(total);
    ui.checkout.disabled=busy;
  }
  function render(){
    header();
    if(!dialog.open)return;
    if(adjusted){notice('Остатки изменились. Проверьте состав корзины.');adjusted=false;}
    ui.empty.hidden=!!cart.size||!!success;
    ui.success.hidden=!success;
    ui.basket.hidden=ui.footer.hidden=!cart.size||!!success;
    renderItems();
    if(success){
      ui.order.textContent='Демозаказ № '+success.id;
      ui.ordered.textContent=pieces(success.quantity);
      ui.receive.textContent=success.method==='delivery'?shop.delivery:shop.pickup;
      ui.paid.textContent=money(success.total);
    }else if(cart.size)totals();
    else current=null;
  }
  function changed(){
    pendingToken='';
    if(!cart.size){
      promoCode='';method='pickup';ui.code.value='';codeError();
    }
    store();
    render();
    notify();
  }
  function set(id,qty){
    if(busy||!shop.enabled||!available.has(id)||!Number.isSafeInteger(qty)||qty<0)return count(id);
    const old=count(id),max=stock(id),next=Math.min(qty,max);
    if(qty>max)notice(max?'В наличии только '+pieces(max)+'.':'Этот товар закончился.');
    else notice();
    if(next===old){
      if(dialog.open)renderItems();
      return next;
    }
    success=null;
    if(next)cart.set(id,next);
    else cart.delete(id);
    changed();
    return next;
  }
  function add(id,quantity=1){
    return Number.isSafeInteger(quantity)&&quantity>0?set(id,count(id)+quantity):count(id);
  }
  function open(){
    if(!shop.enabled||dialog.open)return;
    previousFocus=document.activeElement;
    success=null;
    notice();codeError();ui.code.value='';
    const updated=reconcile();
    dialog.showModal();
    render();
    ui.main.scrollTop=0;
    ui.close.focus({preventScroll:true});
    if(updated)notify();
  }
  function close(){
    if(!busy)dialog.close();
  }
  function changeQuantity(input){
    const id=input.closest('li').dataset.crId;
    const value=input.value.trim();
    if(!/^\d+$/.test(value)||Number(value)<1){
      input.value=String(count(id));
      notice('Введите целое число от 1 до '+stock(id)+'.');
      return;
    }
    set(id,Number(value));
  }

  ui.list.addEventListener('change',event=>{
    if(event.target.matches('input'))changeQuantity(event.target);
  });
  ui.list.addEventListener('keydown',event=>{
    const input=event.target;
    if(!input.matches('input'))return;
    if(event.key==='Enter'){event.preventDefault();input.blur();return;}
    if(!['ArrowUp','ArrowDown'].includes(event.key))return;
    event.preventDefault();
    const id=input.closest('li').dataset.crId;
    set(id,Math.max(1,count(id)+(event.key==='ArrowUp'?1:-1)));
  });
  ui.list.addEventListener('click',event=>{
    const btn=event.target.closest('button');
    if(!btn||busy)return;
    const li=btn.closest('li'),id=li.dataset.crId,qty=count(id);
    const action=btn.dataset.crDo;
    if(action==='remove'){
      const adjacent=li.nextElementSibling||li.previousElementSibling;
      const restore={id,qty,method,promoCode};
      set(id,0);
      notice('Товар убран из корзины.',restore);
      (adjacent?.querySelector('.cr-trash')||ui.undo).focus({preventScroll:true});
    }else{
      set(id,qty+(action==='plus'?1:-1));
      if(btn.disabled)rows.get(id)?.input.focus({preventScroll:true});
    }
  });
  ui.undo.onclick=()=>{
    if(!removed||busy)return;
    const {id,qty}=removed;
    if(!cart.size){method=removed.method;promoCode=removed.promoCode;}
    set(id,qty);
    (rows.get(id)?.input||ui.close).focus();
  };
  for(const input of [ui.pickup,ui.delivery])input.onchange=()=>{
    if(!input.checked||busy)return;
    method=input.value;
    notice();changed();
  };
  ui.code.oninput=()=>codeError();
  ui.promoForm.onsubmit=event=>{
    event.preventDefault();
    if(busy||!cart.size)return;
    const code=ui.code.value.trim();
    if(!code){codeError('Введите промокод.');ui.code.focus();return;}
    try{
      const result=quote({...params(),promoCode:code});
      promoCode=result.promoCode;
      codeError();notice();ui.code.value='';changed();
      ui.discard.focus({preventScroll:true});
    }catch(error){
      codeError(errorText(error));
      ui.code.focus();ui.code.select();
    }
  };
  ui.discard.onclick=()=>{
    if(busy)return;
    promoCode='';notice();changed();ui.code.focus({preventScroll:true});
  };

  ui.checkout.onclick=async()=>{
    if(busy||!cart.size||!current||!shop.enabled)return;
    if(reconcile()){render();notify();return;}
    if(ui.code.value.trim()&&!promoCode){
      ui.promoForm.requestSubmit();
      if(promoCode)notice('Промокод применён. Проверьте итог и подтвердите заказ.');
      return;
    }
    busy=true;
    notice();
    ui.basket.inert=true;
    ui.checkout.disabled=ui.close.disabled=true;
    ui.action.textContent='Сохраняем…';
    dialog.setAttribute('aria-busy','true');
    try{
      pendingToken ||= randomToken();
      success=await createOrder({...params(),token:pendingToken});
      cart.clear();
      changed();
      ui.main.scrollTop=0;
      ui.order.focus({preventScroll:true});
    }catch(error){
      const updated=reconcile();
      render();
      if(updated)notify();
      else notice(errorText(error));
    }finally{
      busy=false;
      ui.basket.inert=false;
      ui.close.disabled=false;
      ui.checkout.disabled=!current;
      ui.action.textContent='Оформить демозаказ';
      dialog.removeAttribute('aria-busy');
    }
  };
  ui.close.onclick=close;
  dialog.addEventListener('cancel',e=>{if(busy)e.preventDefault()});
  dialog.addEventListener('pointerdown',e=>{backdrop=e.target===dialog && e.clientX<dialog.getBoundingClientRect().left;});
  dialog.addEventListener('click',e=>{
    if(e.target.closest('a[data-browse]'))close();
    else if(backdrop&&e.target===dialog&&e.clientX<dialog.getBoundingClientRect().left)close();
    backdrop=false;
  });
  dialog.addEventListener('close',()=>{
    if(!dialog.open && !previousFocus?.isConnected && !document.querySelector('dialog[open]'))button?.focus({preventScroll:true});
  });
  button?.addEventListener('click',open);
  window.addEventListener('storage',e=>{
    if(busy||(e.key!==null&&e.key!==storageKey))return;
    load();notice();codeError();ui.code.value='';
    reconcile();render();notify();
  });
  window.addEventListener('shop:orders',()=>{
    if(busy)return;
    const updated=reconcile();
    render();
    if(updated)notify();
  });
  load();reconcile();header();
  return {open,add,set,count};
}
