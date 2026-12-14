import {getRatings,addRating,demoRatings} from './ratings.mjs'
let data,records=new Map(),scope,active,request,loadedAt=0,failed=false,revision=0
const star='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m12 2.5 2.94 5.96 6.58.96-4.76 4.64 1.12 6.55L12 17.52l-5.88 3.09 1.12-6.55-4.76-4.64 6.58-.96Z"/></svg>'
const ru=n=>n%100>=11&&n%100<=14?'оценок':n%10===1?'оценка':n%10>=2&&n%10<=4?'оценки':'оценок'
const scores=['','Плохо','Не понравилось','Нормально','Хорошо','Отлично']
const mean=rows=>(rows.reduce((n,r)=>n+r.rating,0)/rows.length).toFixed(1).replace('.',',')
const build=(tag,cls,label)=>{
 const n=document.createElement(tag);n.className=cls
 if(label!=null)n.textContent=label
 return n
}
export function configureReviews(content){data=content}
function badge(node,rows,full=false){
 node.classList.add('rate-mini')
 node.classList.toggle('has-votes',!!rows.length)
 const text=rows.length?mean(rows)+'  ·  '+rows.length+' '+ru(rows.length):failed?'Отзывы':full?'Оценить товар':'Оценить'
 if(node.dataset.current===text)return
 node.dataset.current=text;node.innerHTML=star;node.append(document.createTextNode(text))
}
function paint(){
 for(const n of scope?.querySelectorAll('[data-rating-for]')||[])badge(n,records.get(n.dataset.ratingFor)||[])
 active?.()
}
async function load(force=false){
 if(!force&&request)return request
 if(!force&&Date.now()-loadedAt<30000)return
 const seq=++revision
 request=getRatings().then(rows=>{
   if(seq!==revision)return
   const next=new Map()
   for(const r of rows){
    if(r.status!=='published'||!Number.isInteger(r.rating)||r.rating<1||r.rating>5)continue
    if(!next.has(r.productId))next.set(r.productId,[])
    next.get(r.productId).push(r)
   }
   for(const group of next.values())group.sort((a,b)=>Date.parse(b.createdAt)-Date.parse(a.createdAt))
   records=next;failed=false;loadedAt=Date.now()
 }).catch(()=>{if(seq===revision)failed=true}).finally(()=>{if(seq===revision){request=null;paint()}})
 return request
}
window.addEventListener('ratings:change',()=>load(true))
window.addEventListener('pageshow',e=>{if(e.persisted)load(true)})
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&scope)load()})
export function mountRatingBadges(grid){scope=grid;paint();load()}
export function mountProductReviews(host,product,summaryButton){
 host.classList.add('rate')
 host.innerHTML='<header class="rate-head"><div><h3>Оценки и отзывы</h3><span class="rate-caption"></span></div><button type="button" class="rate-write">Оставить отзыв</button></header>'+
 '<form class="rate-form" hidden><fieldset><legend>Ваша оценка</legend><div class="rate-choose"></div></fieldset>'+
 '<label class="rate-body">Расскажите о товаре <span>по желанию</span><textarea rows="3" maxlength="1000" placeholder="Что понравилось? Что можно улучшить?"></textarea></label>'+
 '<div class="rate-help"><span>Не указывайте имена, контакты и ссылки.</span><output>0 / 1000</output></div>'+
 '<label class="rate-agree"><input type="checkbox" required><span></span></label>'+
 '<button class="rate-policy" type="button">Как обрабатываются отзывы</button>'+
 '<div class="rate-actions"><button type="submit">Отправить отзыв</button><button type="button" class="rate-cancel">Отмена</button></div></form>'+
 '<p class="rate-note" role="status" hidden></p><div class="rate-feed"></div>'
 const find=s=>host.querySelector(s), form=find('form'),choose=find('.rate-choose'),feed=find('.rate-feed'),text=find('textarea'),note=find('.rate-note'),submit=find('[type=submit]'),open=find('.rate-write')
 const agree=find('.rate-agree input')
 find('.rate-agree span').textContent=demoRatings?'Согласен сохранить пробную оценку и отзыв в этом браузере. В мастерскую они не отправятся.':'Согласен передать оценку и текст мастерской для проверки и публикации на странице товара.'
 if(demoRatings)submit.textContent='Сохранить в демо'
 const label=build('span','rate-value','Выберите от 1 до 5')
 label.setAttribute('aria-live','polite')
 const inputs=[]
 for(let i=1;i<=5;i++){
   const radio=build('input','');radio.type='radio';radio.name='rating';radio.value=i;radio.required=true
   radio.setAttribute('aria-label',i+' из 5. '+scores[i])
   const wrap=build('label','rate-pick');wrap.innerHTML=star;wrap.prepend(radio);choose.append(wrap);inputs.push(radio)
   radio.onchange=()=>{choose.dataset.stars=i;label.textContent=scores[i];inputs.forEach((v,n)=>v.parentElement.classList.toggle('marked',n<i))}
 }
 choose.append(label)
 text.oninput=()=>{find('output').textContent=text.value.length+' / 1000'}
 let closed=false,busy=false,shown=4,sent=false
 const message=(s,error=false)=>{note.textContent=s;note.hidden=!s;note.classList.toggle('rate-error',error)}
 form.addEventListener('input',()=>{if(note.classList.contains('rate-error'))message('')})
 const toggle=value=>{
   form.hidden=!value;open.hidden=value||sent
   if(value){message('');(inputs.find(x=>x.checked)||inputs[0]).focus({preventScroll:true})}
 }
 const scroll=()=>host.scrollIntoView({block:'start',behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'})
 open.onclick=()=>{toggle(true);scroll()}
 find('.rate-cancel').onclick=()=>{if(!busy){toggle(false);message('');open.focus({preventScroll:true})}}
 find('.rate-policy').onclick=async()=>{
   try{const legal=await import('./legal.mjs');if(!closed)legal.mountLegal(document.getElementById('legal-root')||document.body,data,'privacy','ratings')}
   catch{message('Не удалось открыть документ. Попробуйте ещё раз.',true)}
 }
 summaryButton.onclick=()=>{if(!sent&&!records.get(product.id)?.length)toggle(true);scroll()}
 form.onsubmit=async e=>{
   e.preventDefault()
   if(busy||sent||!form.reportValidity())return
   const rating=Number(inputs.find(i=>i.checked)?.value)
   busy=submit.disabled=true;message('')
   try{
     await addRating({productId:product.id,rating,text:text.value.trim(),consent:agree.checked})
     if(closed)return
     sent=true;toggle(false)
     message(demoRatings?'Отзыв сохранён в этом браузере. Проверьте его в демопанели в разделе отзывов о товарах.':'Спасибо! Оценка и отзыв появятся на странице после проверки мастерской.')
     scroll()
   }catch(error){if(!closed){message(error.message||'Не удалось отправить отзыв. Повторите попытку.',true);note.scrollIntoView({block:'nearest'})}}
   finally{busy=submit.disabled=false}
 }
 function render(){
   const rows=records.get(product.id)||[]
   badge(summaryButton,rows,true)
   const caption=find('.rate-caption')
   caption.textContent=rows.length?mean(rows)+' из 5  ·  '+rows.length+' '+ru(rows.length):failed?'Отзывы не загрузились.':loadedAt?'У этого товара пока нет оценок.':'Загружаем оценки…'
   feed.replaceChildren()
   if(failed){
     const retry=build('button','rate-more','Загрузить снова');retry.type='button';retry.onclick=()=>load(true);feed.append(retry);return
   }
   const reviews=rows.filter(r=>r.text?.trim())
   for(const r of reviews.slice(0,shown)){
     const row=build('article','rate-item'),line=build('div','rate-meta'),stars=build('span','rate-stars')
     stars.innerHTML=star.repeat(r.rating);stars.setAttribute('aria-label',r.rating+' из 5');stars.setAttribute('role','img')
     line.append(stars,build('span','',new Date(r.createdAt).toLocaleDateString('ru-RU',{day:'numeric',month:'long',year:'numeric'})))
     row.append(line,build('p','',r.text));feed.append(row)
   }
   if(reviews.length>shown){
     const more=build('button','rate-more','Показать ещё отзывы');more.type='button';more.onclick=()=>{shown+=4;render()};feed.append(more)
   }
 }
 active=render;render();load()
 return ()=>{closed=true;if(active===render)active=null;summaryButton.onclick=null}
}
