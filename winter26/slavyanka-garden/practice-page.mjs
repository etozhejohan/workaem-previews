import {checklistCopy} from './checklist-copy.mjs?v=atelier7'

export const practiceStartDefaults = {
  aboutStartTitle: 'С чего начать',
  aboutStartText: 'Отметьте, что уже знаете о проекте. Остальные вопросы можно обсудить с Мариной.',
  architectureChecklistText: [
    'Решите, кто будет жить в доме и в какое время года.',
    'Прикиньте площадь дома и количество этажей.',
    'Перечислите нужные комнаты и отметьте, какие лучше расположить рядом.',
  ].join('\n'),
  interiorChecklistText: [
    'Уточните площадь квартиры или отдельных комнат.',
    'Вспомните, что в нынешней планировке мешает в повседневной жизни.',
    'Решите, какую мебель и технику хотите сохранить.',
  ].join('\n'),
  landscapeChecklistText: [
    'Уточните площадь участка в сотках.',
    'Отметьте постройки и деревья, которые хотите сохранить.',
    'Подумайте, где проводить время в саду и сколько времени уделять уходу.',
  ].join('\n'),
}

const directions = ['architecture', 'interior', 'landscape']
const sessions = new WeakMap()

function node(tag, name, text = '') {
  const element = document.createElement(tag)
  element.className = name
  element.textContent = text
  return element
}

function nextPageLink(direction, showEstimate) {
  const query = new URLSearchParams()
  if (showEstimate) query.set('direction', direction)
  if (new URLSearchParams(location.search).get('demo') === '1') query.set('demo', '1')
  const page = showEstimate ? 'estimate.html' : 'contact.html'
  return query.toString() ? page + '?' + query : page
}

export function mountPracticePage(root, data) {
  if (!root) return
  const previous = sessions.get(root)
  previous?.observer?.disconnect()
  root.querySelector('.practice-start')?.remove()
  const profile = {...practiceStartDefaults, ...data?.profile}
  const showEstimate = data?.copy?.showEstimatePage !== false
  const choices = directions.filter(key => profile[key + 'Title']?.trim())
  if (!choices.length) return

  const state = {
    selected: choices.includes(previous?.selected) ? previous.selected : choices[0],
    marked: previous?.marked || new Set(),
  }
  sessions.set(root, state)
  const section = node('section', 'practice-start wrap')
  const intro = node('div', 'start-intro')
  const heading = node('h2', 'start-title', profile.aboutStartTitle || practiceStartDefaults.aboutStartTitle)
  heading.id = (root.id || 'practice') + '-start'
  section.setAttribute('aria-labelledby', heading.id)
  intro.append(heading)
  if (profile.aboutStartText) intro.append(node('p', 'start-lead', profile.aboutStartText))
  const workspace = node('div', 'start-workspace')
  const picker = node('div', 'start-choices')
  picker.setAttribute('role', 'group')
  picker.setAttribute('aria-label', 'Выбор направления для подготовки')
  const pane = node('div', 'start-pane')
  pane.id = heading.id + '-list'
  const list = node('div', 'start-list')
  const progress = node('div', 'start-progress')
  const status = node('span', 'start-status')
  status.setAttribute('role', 'status')
  const bar = node('span', 'start-meter')
  bar.setAttribute('aria-hidden', 'true')
  const estimate = node('a', 'start-estimate')
  const actions = node('div', 'start-actions')
  const copy = checklistCopy()
  actions.append(estimate, copy.control)
  progress.append(status, bar)
  pane.append(list, progress, actions)
  workspace.append(picker, pane)
  section.append(intro, workspace)
  root.append(section)

  const buttons = new Map()
  const tabs = root.querySelector('.practice-tabs')
  const deskTab = key => tabs?.querySelector('[id$="-' + key + '"]')
  for (const key of choices) {
    const control = node('button', 'start-choice', profile[key + 'Title'])
    control.type = 'button'
    control.dataset.direction = key
    control.setAttribute('aria-controls', pane.id)
    control.addEventListener('click', () => {
      if (state.selected === key) return
      select(key)
      deskTab(key)?.click()
    })
    buttons.set(key, control)
    picker.append(control)
  }

  function select(key) {
    list.style.setProperty('--step-offset', choices.indexOf(key) < choices.indexOf(state.selected) ? '-.55rem' : '.55rem')
    state.selected = key
    for (const [direction, button] of buttons) button.setAttribute('aria-pressed', String(direction === key))
    const steps = (profile[key + 'ChecklistText'] || '').split(/\r?\n/).map(line => line.trim()).filter(Boolean)
    const inputs = []
    function updateProgress() {
      const count = inputs.filter(input => input.checked).length
      status.textContent = 'Готово ' + count + ' из ' + steps.length
      bar.style.setProperty('--ready', String(count / (steps.length || 1)))
      copy.update(heading.textContent, profile[key + 'Title'],
        steps.map((text, i) => (inputs[i].checked ? '☑ ' : '☐ ') + text))
    }
    list.replaceChildren()
    for (const [index, text] of steps.entries()) {
      const itemKey = key + '/' + index + '/' + text
      const label = node('label', 'start-task')
      const input = node('input', 'start-check')
      input.type = 'checkbox'
      input.checked = state.marked.has(itemKey)
      input.addEventListener('change', () => {
        if (input.checked) state.marked.add(itemKey)
        else state.marked.delete(itemKey)
        updateProgress()
      })
      inputs.push(input)
      label.append(input, node('span', 'start-text', text))
      list.append(label)
    }
    progress.hidden = !steps.length
    if (!steps.length) list.append(node('p', 'start-summary', profile[key + 'Text'] || ''))
    updateProgress()
    estimate.href = nextPageLink(key, showEstimate)
    const estimateLabel = key === 'landscape' && data?.rates?.length ? 'Рассчитать проект сада' : 'Запросить стоимость'
    estimate.textContent = showEstimate ? estimateLabel : 'Обсудить проект'
    estimate.setAttribute('aria-label', estimate.textContent + ' · ' + profile[key + 'Title'])
  }

  // Follow the illustrated tabs, including arrow-key navigation. Moving back
  // and forth leaves checked answers local to each direction.
  if (tabs) {
    state.observer = new MutationObserver(() => {
      const key = choices.find(item => deskTab(item)?.getAttribute('aria-selected') === 'true')
      if (key && key !== state.selected) select(key)
    })
    state.observer.observe(tabs, {subtree:true, attributes:true, attributeFilter:['aria-selected']})
    if (previous && deskTab(state.selected)?.getAttribute('aria-selected') !== 'true') deskTab(state.selected)?.click()
    else state.selected = choices.find(key => deskTab(key)?.getAttribute('aria-selected') === 'true') || state.selected
  }
  select(state.selected)
}
