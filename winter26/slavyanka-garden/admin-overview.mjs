import { projectImages, projectHasVideo } from './project-media.mjs?v=atelier5';

const iconPaths = {
  projects: 'M3 7h6l2 2h10v10H3z M4 7V5h7l2 2h6v2',
  rates: 'M6 3.5h12v17H6z M8.7 7h6.6 M9 11h1m4 0h1m-6 3h1m4 0h1m-6 3h1m4 0h1',
  media: 'M3.5 6.5h17v13h-17z M7 6.5l1-2h6l1 2 M15.5 13a3.5 3.5 0 1 1-7 0 3.5 3.5 0 0 1 7 0',
  plus: 'M12 5v14 M5 12h14',
  upload: 'M12 16V4 M7.5 8.5 12 4l4.5 4.5 M4 14v5h16v-5',
  edit: 'M5 19l3.6-.7L19 7.9 16.1 5 5.7 15.4 5 19z M14.5 6.6l2.9 2.9',
  video: 'M3 6h12v12H3z M15 10l6-3v10l-6-3',
}

function icon(name) {
  const ns = 'http://www.w3.org/2000/svg'
  const svg = document.createElementNS(ns, 'svg')
  svg.setAttribute('viewBox', '0 0 24 24')
  svg.setAttribute('fill', 'none')
  svg.setAttribute('stroke', 'currentColor')
  svg.setAttribute('stroke-width', '1.6')
  svg.setAttribute('stroke-linecap', 'round')
  svg.setAttribute('stroke-linejoin', 'round')
  svg.setAttribute('aria-hidden', 'true')
  const path = document.createElementNS(ns, 'path')
  path.setAttribute('d', iconPaths[name])
  svg.append(path)
  return svg
}

function element(tag, className, value = '') {
  const node = document.createElement(tag)
  node.className = className
  node.textContent = value
  return node
}

function button(className, text, glyph, click) {
  const control = element('button', className)
  control.type = 'button'
  control.append(icon(glyph), document.createTextNode(text))
  control.addEventListener('click', click)
  return control
}

function photo(images, mediaUrl, description, hasVideo = false) {
  const container = element('div', 'overview-photo')
  const message = element('span', 'overview-photo-note', description)
  if (hasVideo) {
    message.classList.add('overview-photo-video')
    message.prepend(icon('video'))
  }
  message.hidden = images.length > 0
  container.append(message)
  let index = 0
  async function showNext() {
    while (index < images.length) {
      const {src, alt} = images[index++]
      const location = await Promise.resolve().then(() => mediaUrl(src)).catch(() => '')
      if (!location) continue
      const img = element('img', 'overview-img')
      img.alt = alt || ''
      img.decoding = 'async'
      img.addEventListener('load', () => container.classList.add('overview-photo-ready'), {once:true})
      img.addEventListener('error', () => {
        img.remove()
        if (container.isConnected) void showNext()
      }, {once:true})
      container.append(img)
      img.src = location
      return
    }
    message.hidden = false
  }
  void showNext()
  return container
}

function hero(profile, actions) {
  const card = element('section','overview-hero')
  card.setAttribute('aria-label','Главная страница')
  const title = [profile.headline, profile.accent].filter(Boolean).join(' ')
  const copy = element('div','overview-hero-copy')
  copy.append(element('p','overview-kicker','Главная страница'))
  if (title) copy.append(element('h2','overview-title',title))
  if (profile.role) copy.append(element('p','overview-role',profile.role))
  copy.append(button('overview-action overview-cover-edit','Редактировать обложку','edit',()=>actions.navigate('profile')))
  const images = profile.heroImage ? [{src:profile.heroImage, alt:profile.heroAlt}] : []
  const image = photo(images,actions.mediaUrl,profile.heroImage?'Обложка недоступна':'Обложка не добавлена')
  card.append(image,copy)
  return card
}

function statistics(draft, navigate) {
  const row = element('div','overview-counts')
  const metrics = [['projects','Проекты'],['rates','Тарифы'],['media','Фото и видео']]
  for (const [key,label] of metrics) {
    const count = Array.isArray(draft[key]) ? draft[key].length : 0
    const card = element('button','overview-count')
    card.type = 'button'
    card.setAttribute('aria-label', label + ' — ' + count + '. Открыть раздел')
    const head = element('span','overview-count-head')
    head.append(element('span','overview-count-label',label),icon(key))
    card.append(head,element('strong','overview-number',String(count)))
    card.addEventListener('click',()=>navigate(key))
    row.append(card)
  }
  return row
}

function projectPicker(projects, actions) {
  const section = element('section', 'overview-pick')
  const heading = element('h2', 'overview-heading', 'Быстрая правка')
  section.append(heading)
  if (!projects.length) {
    section.append(element('p','overview-empty','Здесь можно выбрать работу из портфолио и открыть её для редактирования.'))
    return section
  }
  const picker = element('label','overview-selector')
  picker.append(element('span','overview-selector-label','Проект для редактирования'))
  const choices = element('select','overview-select')
  choices.setAttribute('aria-label', 'Проект для редактирования')
  projects.forEach((project,index)=>{
    const option = element('option','',project.title || 'Проект без названия · ' + (index + 1))
    option.value = String(index)
    choices.append(option)
  })
  picker.append(choices)
  const body = element('div','overview-selected')
  function show(index) {
    const project = projects[index]
    const images = projectImages(project)
    const hasVideo = projectHasVideo(project)
    const preview = photo(images,actions.mediaUrl,hasVideo?'Видео проекта':images.length?'Изображение недоступно':'Без изображения',hasVideo)
    const info = element('div','overview-project-info')
    if (project.location) info.append(element('p','overview-location',project.location))
    info.append(element('h3','overview-project-name',project.title || 'Проект без названия'))
    if (project.description) info.append(element('p','overview-description',project.description))
    info.append(button('overview-action overview-edit','Редактировать проект','edit',()=>actions.editProject(index)))
    body.replaceChildren(preview,info)
  }
  choices.addEventListener('change',()=>show(choices.selectedIndex))
  show(0)
  section.append(picker,body)
  return section
}

function pagePreviews(actions) {
  const section = element('section','overview-pages')
  const list = element('div','overview-pages-list')
  let hidden = false
  for (const [page,title] of Object.entries(actions.previewPages)) {
    const open = element('button','overview-page')
    open.type = 'button'
    open.dataset.page = page
    open.disabled = !actions.pageVisible(page)
    if (open.disabled) hidden = true
    open.append(element('span','overview-page-title',title),element('span','overview-page-action',open.disabled ? 'Скрыта в меню' : 'Открыть черновик'))
    open.addEventListener('click',()=>actions.preview(page))
    list.append(open)
  }
  section.append(element('h2','overview-heading','Страницы сайта'),
    element('p','overview-page-hint','Проверьте правки до публикации. Выбранная страница откроется в отдельной вкладке.'),list)
  if (hidden) {
    const enable = element('button','btn-small overview-enable-pages','Включить страницы в разделе «Меню и кнопки»')
    enable.type = 'button'
    enable.addEventListener('click',()=>actions.navigate('navigation'))
    section.append(enable)
  }
  return section
}

export function mountAdminOverview(root,draft,actions) {
  const overview = element('div','studio-overview')
  const quick = element('div','overview-quick')
  quick.append(
    button('overview-action overview-create','Создать проект','plus',()=>actions.create('projects')),
    button('overview-action overview-upload','Загрузить материал','upload',()=>actions.create('media'))
  )
  overview.append(hero(draft.profile || {},actions),quick,pagePreviews(actions),statistics(draft,actions.navigate),projectPicker(draft.projects || [],actions))
  root.replaceChildren(overview)
}
