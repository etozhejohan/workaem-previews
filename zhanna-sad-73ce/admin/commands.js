import {pages} from './schema.js?v=14b3ebe2ad40'
import {icon} from './icons.js?v=14b3ebe2ad40'

const $=id=>document.getElementById(id)
const normalize=(s='')=>s.toLocaleLowerCase('ru').replaceAll('ё','е').trim()
const dialog=$('palette'), input=$('query'), rows=$('matches')
const aliases={
  home:'обложка заголовок снег зимний новый год',
  about:'консультант личное фото портрет биография',
  dishes:'рецепт еда ингредиенты',
  media:'фотографии галерея ролик клип альбом',
  events:'расписание афиша календарь занятия мастер-класс',
  programs:'услуги прайс цены стоимость абонемент',
  reviews:'мнения клиентов',
  faq:'частые вопросы ответы',
  contacts:'связь телефон канал адрес телеграм',
  documents:'политика правила условия',
  company:'реквизиты исполнитель юридические данные'
}
export const count=n=>n+' '+({one:'запись',few:'записи'}[new Intl.PluralRules('ru').select(n)]||'записей')
const rowName=(p,obj)=>obj.name||obj.title||obj.question||p.singular
const changedFields=(p,data,last)=>p.fields?.filter(f=>last[p.group][f.name]!==data[p.group][f.name])||[]
const changedRows=(id,data,last)=>pages[id].row&&JSON.stringify(data[id])!==JSON.stringify(last[id])
export function changedTabs(data,last){
  return Object.keys(pages).filter(id=>changedFields(pages[id],data,last).length||changedRows(id,data,last))
}

function choices(mode,data,last) {
  const links=[], records=[]
  for(const [id,p] of Object.entries(pages)){
    const command={id,label:p.label,icon:p.icon,terms:aliases[id],note:p.row?count(data[id].length):'Раздел'}
    if(mode==='new'){
      if(!p.row||data[id].length>=(id==='dishes'?10:100))continue
      links.push({...command,label:p.add,add:true,note:''})
      continue
    }
    if(mode==='changes'){
      const fields=changedFields(p,data,last).map(f=>f.label)
      if(changedRows(id,data,last)){
        const before=last[id], after=data[id]
        const diff=after.length-before.length
        fields.push(diff?'Количество записей изменилось с '+before.length+' до '+after.length:'Содержимое или порядок записей')
      }
      if(fields.length)links.push({...command,note:fields.join(', ')})
      continue
    }
    links.push(command)
    for(const f of p.fields||[]){
      const value=data[p.group][f.name]
      records.push({...command,label:f.label,field:f.name,note:p.label,terms:typeof value==='string'?value:''})
    }
    if(p.row) data[id].forEach((obj,i)=>{
      const fields=p.row.filter(f=>!['file','photo'].includes(f.type)).map(f=>obj[f.name])
      records.push({...command,label:rowName(p,obj),note:p.label,row:i,terms:fields.join(' ')})
    })
  }
  return {links,records}
}

// Same launcher for section navigation, adding a new item, and reviewing unpublished work.
export function setupCommands({data,baseline,select,blocked}) {
  let index=0, items=[], indexData, mode='search'
  function highlight(i,scroll=true) {
    if(!items.length)return
    index=(i+items.length)%items.length
    for(const el of rows.children)el.setAttribute('aria-selected',String(Number(el.dataset.pick)===index))
    const row=rows.children[index]
    input.setAttribute('aria-activedescendant',row.id)
    if(scroll)row.scrollIntoView({block:'nearest'})
  }
  function show() {
    const query=normalize(input.value)
    const {links,records}=indexData
    const exact=[], others=[]
    if(query){
      for(const row of links.concat(records)){
        const label=normalize(row.label), note=normalize(row.note)
        const text=label+' '+note+' '+normalize(row.terms)
        if(query.split(/\s+/).every(term=>text.includes(term)))(label.includes(query)?exact:others).push(row)
      }
    }
    items=query?[...exact,...others].slice(0,40):links
    rows.replaceChildren()
    input.removeAttribute('aria-activedescendant')
    items.forEach((item,i)=>{
      const node=document.createElement('button')
      node.type='button'
      node.id='choice-'+i
      node.setAttribute('role','option')
      node.dataset.pick=i
      node.innerHTML=icon(item.icon)+'<span><strong></strong><small></small></span>'+icon(item.add?'plus':'arrow')
      node.querySelector('strong').textContent=item.label
      node.querySelector('small').textContent=item.note
      node.tabIndex=mode==='search'?-1:0
      rows.append(node)
    })
    $('no-results').textContent=mode==='new'?'Достигнут предел записей. Удалите ненужные материалы, чтобы освободить место.':'Ничего не найдено. Попробуйте другое название.'
    $('no-results').hidden=!!items.length
    rows.scrollTop=0
    highlight(0,false)
  }
  function open(type) {
    if(blocked()||!data()||document.querySelector('dialog[open]:not(#drawer,[data-docked])'))return
    if($('drawer').open)$('drawer').close()
    mode=type
    indexData=choices(type,data(),baseline())
    $('palette-title').textContent={search:'Поиск по сайту',new:'Что добавить?',changes:'Несохранённые правки'}[type]
    $('searchbar').hidden=type!=='search'
    $('pal-note').hidden=type!=='changes'
    $('pal-note').textContent='Выберите раздел, чтобы проверить изменения.'
    input.value=''
    dialog.dataset.mode=type
    show()
    dialog.showModal()
    const target=type==='search'?input:rows.firstChild||$('cancelPalette')
    target.focus({preventScroll:true})
  }
  function pick(i){
    const command=items[i]
    if(!command)return
    dialog.close()
    select(command)
  }
  const apple=/Mac|iPhone|iPad/.test(navigator.platform)
  $('find').querySelector('kbd').textContent=apple?'⌘ K':'Ctrl K'
  $('find').onclick=()=>open('search')
  $('changes').onclick=()=>open('changes')
  $('new').onclick=()=>open('new')
  $('cancelPalette').onclick=()=>dialog.close()
  input.oninput=show
  rows.onclick=e=>{
    const button=e.target.closest('button[data-pick]')
    if(button)pick(Number(button.dataset.pick))
  }
  rows.onpointermove=e=>{
    const button=e.target.closest('[data-pick]')
    if(button&&Number(button.dataset.pick)!==index)highlight(Number(button.dataset.pick),false)
  }
  rows.onfocusin=e=>{if(e.target.dataset.pick)highlight(Number(e.target.dataset.pick),false)}
  dialog.addEventListener('keydown',e=>{
    if(e.isComposing)return
    if(e.key==='Enter'&&e.target===input){e.preventDefault();pick(index)}
    if(e.key==='ArrowDown'||e.key==='ArrowUp'){
      e.preventDefault()
      highlight(index+(e.key==='ArrowDown'?1:-1))
      if(mode!=='search')rows.children[index]?.focus()
    }
  })
  document.addEventListener('keydown',e=>{
    const cmd=(e.ctrlKey||e.metaKey)&&e.code==='KeyK'
    if(cmd&&data()){
      e.preventDefault()
      if(dialog.open)dialog.close()
      else open('search')
    }
  })
  dialog.addEventListener('close',()=>{
    // The close event can arrive after a second command has already reopened the dialog.
    if(dialog.open)return
    items=[]
    indexData=null
    rows.replaceChildren()
    if(document.activeElement===document.body&&$('menu').offsetWidth)$('menu').focus()
  })
}
