import { openModal, closeModal, esc, tgURL, icon } from './sections.js?v=7fb2bab89922'

// Group only the published offers. The editor can change names, prices and order
// independently. The unfiltered route keeps every new or unclassified offer reachable.
const topics = [
  ['Разобраться с питанием', /питани|питател|рацион|меню|нутрициолог|завтрак/iu, 'dish'],
  ['Добавить тренировки', /трениров|калистеник|фитнес|физическ[а-яё]* активност/iu, 'move'],
  ['Получать поддержку специалиста', /поддержк|сопровожден|консультаци|психолог/iu, 'talk']
]
const inquiries = [
  ['Как проходит программа', 'Расскажите, пожалуйста, как проходит программа?', 'talk'],
  ['Когда можно начать', 'Подскажите, пожалуйста, когда можно начать?', 'time'],
  ['Что входит в стоимость', 'Подскажите, пожалуйста, стоимость и что в неё входит?', 'list']
]
const linework = {
  dish:'M3 12a9 9 0 0 0 18 0ZM8 20h8M12 12C8 12 5 9 5 5q7 0 7 7Zm0 0q1-9 8-9 0 8-8 9Z',
  move:'M2 12h5l3-8 4 16 3-8h5',
  talk:'M7 18 3 21l1-5a8 8 0 0 1-1-4C3 7 7 4 12 4s9 3 9 8-4 8-9 8q-3 0-5-2ZM8 10h8m-8 4h5',
  list:'M4 6h1m0 6H4m0 6h1M9 6h11M9 12h11M9 18h11',
  time:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0Zm-9-5v5l3 2',
  choose:'M3 6h4l5 6-5 6H3m9-6 5-6h4m-9 6 5 6h4m-3-3 3 3-3 3m0-18 3 3-3 3',
  again:'M4 4v6h6M4 10a8 8 0 1 1 1 6'
}
const glyph = name => '<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="'+linework[name]+'"/></svg>'

// The site mark is drawn in three strokes as a visitor makes a choice.
const mark = `<svg class="plan-mark" viewBox="0 0 56 56" aria-hidden="true">
  <path class="plan-guide" d="M27 18C17 12 6 16 6 28c0 11 8 23 15 23 3 0 5-2 7-2 3 0 5 2 8 2 7 0 14-13 14-23 0-5-2-9-5-11M27 43c0-11 5-16 15-20-2 9-7 16-15 20Z"/>
  <path class="plan-stem" pathLength="1" d="M27 20C26 8 35 4 46 4c-3 10-10 15-19 16Zm-1 0C23 13 19 9 14 7"/>
  <path class="plan-fruit" pathLength="1" d="M27 18C17 12 6 16 6 28c0 11 8 23 15 23 3 0 5-2 7-2 3 0 5 2 8 2 7 0 14-13 14-23 0-5-2-9-5-11M13 28c-1 5 2 11 5 14"/>
  <path class="plan-leaf" pathLength="1" d="M27 43c0-11 5-16 15-20-2 9-7 16-15 20Z"/>
</svg>`

function choices(offers) {
  const groups = []
  for (const [label, pattern, symbol] of topics) {
    const items = offers.filter(offer => {
      const text = [offer.name, offer.description, offer.details].join(' ')
        .replace(/(?:без|нет|не будет|не включены)\s+[^,.!;]+/giu,'')
      return pattern.test(text)
    })
    if (!items.length || items.length === offers.length) continue
    if (groups.some(group => group.items.length === items.length && group.items.every((item,i)=>item===items[i]))) continue
    groups.push({label, items, symbol})
  }
  if (groups.length) groups.push({label:'Сравнить все варианты',items:offers,symbol:'list'})
  return groups
}

function formatChoices(items) {
  return items.map(offer => ({
    label: offer.duration || offer.name,
    detail: offer.duration ? offer.name : '',
    price: offer.price || 'Уточнить цену',
    offer
  }))
}

function row({label, detail, symbol, price}, index) {
  const content = esc(label) + (detail?'<small>'+esc(detail)+'</small>':'')
  return `<button class="plan-option" type="button" data-choice="${index}">
    ${symbol?glyph(symbol):''}<span>${content}</span>
    ${price?'<span class="plan-price">'+esc(price)+'</span>':''}
    ${icon('next')}
  </button>`
}

function result(offer, user, question) {
  const name = offer.name.length > 420 ? Array.from(offer.name).slice(0,400).join('')+'…' : offer.name
  const draft = tgURL(user,'Здравствуйте! Меня интересует программа «'+name+'». '+(question || 'Подскажите, пожалуйста, как записаться?'))
  return `<h2 tabindex="-1" id="modal-heading">${esc(offer.name)}</h2>
    <div class="plan-summary">
      <span>${esc(offer.duration || 'Стоимость')}</span>
      <strong>${esc(offer.price || 'Уточнить цену')}</strong>
    </div>
    ${offer.description?'<p>'+esc(offer.description)+'</p>':''}
    ${offer.details?'<details class="plan-details"><summary>Подробнее о программе'+icon('plus')+'</summary><p>'+esc(offer.details)+'</p></details>':''}
    <a class="cta" href="${esc(draft)}" target="_blank" rel="noopener noreferrer">Уточнить в Telegram${icon('telegram')}</a>
    <p class="note">Откроется черновик с названием программы. Отправьте его, когда будете готовы.</p>`
}

function begin(offers, user) {
  const groups = choices(offers)
  const steps = groups.length || offers.length > 1 ? 2 : 1
  const all = formatChoices(offers)
  let step = 0, group = null, offer = offers[0], inquiry = ''
  openModal(`<div class="plan-flow">
    <div class="plan-track">
      <button type="button" class="plan-back">${icon('prev')}Назад</button>
      <span class="plan-label"></span>
      <span class="plan-rule" aria-hidden="true"></span>
      ${mark}
    </div>
    <div class="plan-screen"></div>
  </div>`,'plan')

  const popup = document.querySelector('#popup')
  const flow = popup.querySelector('.plan-flow')
  const screen = flow.querySelector('.plan-screen')
  const back = flow.querySelector('.plan-back')
  const title = flow.querySelector('.plan-label')
  const restart = () => {
    group = null
    offer = offers[0]
    inquiry = ''
    show(0)
  }

  function show(n) {
    const reverse = n < step
    step = n
    const finished = step === steps
    const groupQuestion = !step && groups.length
    const timeQuestion = !finished && !groupQuestion &&
      (group ? group.items.length > 1 : !step && offers.length > 1)

    flow.dataset.stage = finished ? 'result' : step ? 'second' : 'first'
    flow.classList.toggle('plan-reverse',reverse)
    title.textContent = finished ? 'Ваш вариант' : 'Вопрос '+(step+1)+' из '+steps
    back.hidden = !step
    if (finished) {
      screen.innerHTML = result(offer, user, inquiry) +
        '<button class="plan-reset" type="button">'+glyph('again')+'Пройти заново</button>'
      screen.querySelector('.plan-reset').onclick = restart
    } else {
      const heading = groupQuestion ? 'Что для вас важнее?' : timeQuestion ?
        'Какой формат вам ближе?' : 'Что хотите уточнить?'
      const options = groupQuestion ? groups : timeQuestion ?
        (group ? formatChoices(group.items) : all) :
        inquiries.map(([label, question, symbol])=>({label, question, symbol}))
      screen.innerHTML = '<h2 tabindex="-1" id="modal-heading">'+heading+'</h2>'+
        '<div class="plan-options">'+options.map(row).join('')+'</div>'+
        (step?'':'<p class="note">Ответы остаются в этом окне.</p>')
      for (const button of screen.querySelectorAll('.plan-option')) {
        button.onclick = () => {
          const choice = options[Number(button.dataset.choice)]
          if (groupQuestion) {
            group = choice
            offer = group.items[0]
          } else if (timeQuestion) offer = choice.offer
          else inquiry = choice.question
          show(step+1)
        }
      }
    }
    popup.scrollTop = 0
    const heading = screen.querySelector('h2')
    heading.setAttribute('aria-label',title.textContent+'. '+heading.textContent)
    heading.focus({preventScroll:true})
  }
  back.onclick = () => {
    if(step === 1) return restart()
    inquiry = ''
    show(step-1)
  }
  restart()
}

function launcher(className, offers, username) {
  const button = document.createElement('button')
  button.type = 'button'
  button.className = className
  button.setAttribute('aria-haspopup','dialog')
  button.setAttribute('aria-controls','popup')
  button.innerHTML = glyph('choose')+'Подобрать программу'
  button.onclick = () => {
    // Safari doesn't focus pointer-activated buttons by default. Keep focus
    // restoration consistent with keyboard activation when the dialog closes.
    button.focus({preventScroll:true})
    begin(offers,username)
  }
  return button
}

export function mountPlan(content) {
  const popup = document.querySelector('#popup')
  if (popup?.open && popup.dataset.kind==='plan') closeModal()
  document.querySelectorAll('#programs .plan-link, #contacts .plan-start').forEach(button=>button.remove())
  const programs = content.programs.filter(offer=>offer.name.trim())
  if (!programs.length) return
  const user = content.site.telegram
  document.querySelector('#offer-list')?.before(launcher('text-link plan-link',programs,user))
  const contact = document.querySelector('#tg-contact')
  if (!contact) return
  if (!contact.parentElement.classList.contains('plan-actions')) {
    const actions = document.createElement('div')
    actions.className='plan-actions'
    contact.before(actions)
    actions.append(contact)
  }
  contact.after(launcher('outline plan-start',programs,user))
}
