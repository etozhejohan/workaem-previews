const f = (name, label, type = 'text', hint = '', wide = false) => ({name, label, type, hint, wide})
const title = name => f(name + 'Title', 'Заголовок раздела', 'text', '', true)
const price = f('price','Стоимость', 'text', 'Например, 2 500 ₽')
const description = f('description', 'Описание', 'area')
const identity = [f('name','Имя и фамилия'), f('role','Специализация'), f('title','Заголовок','text','',true), f('intro','Текст под заголовком','area'), f('cta','Текст кнопки','text','',true)]
const site = fields => ({group:'site',fields})
const legal = fields => ({group:'legal',fields})

export const pages = {
  home: {icon:'home', label:'Главная', heading:'Главная страница', tip:'Измените текст обложки и посмотрите, как он выглядит на сайте.', ...site([...identity,f('winter','Новогодний стиль','switch','Снег и праздничное оформление для новых посетителей.')])},
  dishes: {icon:'dish',label:'Блюда',tip:'В разделе рецептов поместится до десяти блюд. Верхнее блюдо откроется первым.',
    add:'Добавить блюдо', singular:'Блюдо', row:[f('name','Название блюда','text','',true), f('image','Фото блюда','photo','Лучше всего подойдёт квадратное фото тарелки, снятой сверху.'),f('ingredients','Три основных ингредиента','text','Через запятую. Они появятся на фото как интерактивные метки.',true),f('recipe','Рецепт','area')]},
  about: {icon:'person',label:'Обо мне',tip:'Расскажите о своём подходе и о том, как проходит первая встреча.',
    ...site([title('about'),f('about','Текст о себе','long'),f('aboutImage','Фотография','photo')])},
  programs: {icon:'list',label:'Программы',tip:'Укажите, что входит в каждую программу и сколько длится сопровождение.', ...site([title('programs')]),
    add:'Добавить программу', singular:'Программа',row:[f('name','Название','text','',true),f('duration','Длительность'),price,description,f('details','Подробности','area')]},
  events: {icon:'calendar',label:'Встречи',tip:'Время указывайте по Кемерову. Для расчёта стоимости введите цену одного места в рублях.',...site([title('events')]),
    add:'Добавить встречу', singular:'Встреча', row:[f('name','Название встречи','text','',true),f('when','Дата и время','datetime-local'),price,description,f('url','Ссылка на анонс','url','Адрес с https://',true)]},
  media: {icon:'media',label:'Фото и видео',tip:'Загрузите материал или оставьте место для будущего ролика. Для видео можно выбрать обложку.',...site([title('media')]),
    add:'Добавить материал', singular:'Материал', row:[f('type','Формат','select'),f('title','Название'),f('url','Материал','file'),f('poster','Обложка видео','photo'),description]},
  reviews: {icon:'heart', label:'Отзывы',tip:'Публикуйте только согласованные отзывы. Оставьте за рамками текста сведения о здоровье и личные контакты.',...site([title('reviews')]),
    add:'Добавить отзыв', singular:'Отзыв', empty:'Первый отзыв появится на сайте после публикации. Используйте имя, которое разрешил указать автор.',row:[f('name','Имя автора'),f('date','Дата отзыва','date'),f('text','Текст отзыва','long')]},
  faq: {icon:'chat',label:'Вопросы и ответы',tip:'Короткий ответ поможет посетителю решить, подходит ли ему программа.',...site([title('faq')]),
    add:'Добавить вопрос', singular:'Вопрос', row:[f('question','Вопрос','text','',true),f('answer','Ответ','area')]},
  contacts: {icon:'phone',label:'Контакты',tip:'Проверьте номер для записи, адрес и ссылки на профили.',...site([
    title('contact'), f('contactText','Приглашение','area'), f('phone','Телефон','tel','Например, +7 900 000-00-00'),f('city','Город'),
    f('telegram','Профиль в Telegram','handle','Имя пользователя без @'),f('channel','Канал в Telegram','handle','Имя канала без @'),
    f('address','Адрес встречи','text','',true),f('map','Ссылка на карту','url','Адрес с https://',true)])},
  company: {icon:'case',label:'Реквизиты',tip:'Укажите подтверждённые сведения о владельце сайта и исполнителе услуг.',...legal([
    f('owner','Владелец сайта'),f('provider','Исполнитель и правовой статус'),f('address','Место нахождения и адрес','text','',true),
    f('email','Электронная почта для обращений','mail'),f('operator','Оператор персональных данных'),
    f('inn','ИНН','inn','10 или 12 цифр'),f('ogrn','ОГРН или ОГРНИП','ogrn','13 или 15 цифр'),f('authority','Регистрирующий орган'),f('hours','Режим работы')])},
  documents: {icon:'docs',label:'Документы',tip:'Проверьте, чтобы условия соответствовали вашим услугам и фактической обработке данных.',...legal([
    f('privacy','Политика конфиденциальности','document'),f('terms','Условия использования','document'),f('extra','Дополнительные сведения','document')])}
}
export const required = {
  site:['name','title','cta','telegram'], dishes:['name','image'], programs:['name'], events:['name','when'],
  media:['type','title'],reviews:['name','text'],faq:['question','answer'],legal:['privacy','terms']
}
export const must = (group,name) => required[group].includes(name)
export const limit = type => ({mail:254,tel:40,document:32000,handle:32,inn:12,ogrn:15})[type] || 2000

function innValid(s){
  if(!/^(?:\d{10}|\d{12})$/.test(s)||/^0+$/.test(s)) return false
  const weights=[2,4,10,3,5,9,4,6,8]
  const digit=w=>w.reduce((n,k,i)=>n+k*Number(s[i]),0)%11%10===Number(s[w.length])
  return s.length===10 ? digit(weights) : digit([7,...weights])&&digit([3,7,...weights])
}
function validMail(value){
  const [user,host,remaining]=value.split('@')
  if(!host||remaining!==undefined||user.length>64)return false
  const parts=host.split('.')
  return /^[\p{L}\p{N}_+.-]+$/u.test(user)&&!user.startsWith('.')&&!user.endsWith('.')&&!user.includes('..')&&
    parts.length>1&&parts.at(-1).length>=2&&parts.every(part=>/^[\p{L}\p{N}][\p{L}\p{N}-]{0,62}$/u.test(part)&&!part.endsWith('-'))
}
function validDay(s){
  const t=new Date(s+'T00:00:00Z')
  return /^[1-9]\d{3}-\d\d-\d\d$/.test(s)&&Number.isFinite(t.getTime())&&t.toISOString().slice(0,10)===s
}

export function problem(field, group, raw) {
  if (field.type==='switch') return ''
  const s = raw.trim()
  if (!s) return must(group,field.name) ? (field.type==='photo'?'Выберите фотографию.':'Заполните поле.') : ''
  if (raw.length > limit(field.type)) return 'Сократите текст до ' + limit(field.type) + ' знаков.'
  if(/<\/?[a-zA-Z!][^<>]*>|[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f-\u009f\u202a-\u202e\u2066-\u2069]/u.test(raw))return 'Оставьте обычный текст без разметки и служебных символов.'
  switch (field.type) {
    case 'handle': if(!/^[a-z][a-z0-9_]{3,30}[a-z0-9]$/i.test(s)) return 'Введите имя из 5–32 латинских букв, цифр или знаков подчёркивания, без @.'; break
    case 'tel': if(!/^\+?[\d ()\u00a0\u202f\u2010-\u2014-]+$/u.test(s)|| !/^\d{7,15}$/.test(s.replace(/\D/g,''))) return 'Проверьте формат номера. Нужны от 7 до 15 цифр.'; break
    case 'url':
      try {const u=new URL(s); if(/^https:\/\/[^@/?#]+(?:[/?#]|$)/i.test(s)&&!u.username&&!u.password&&!/[\s\\<>"']/.test(s)) return ''} catch {}
      return 'Укажите полную ссылку, начинающуюся с https://.'
    case 'mail': if(!validMail(s)) return 'Проверьте формат адреса электронной почты.';break
    case 'inn': if(!innValid(s)) return 'Проверьте все цифры ИНН. Нужны 10 или 12 цифр с верной контрольной суммой.';break
    case 'ogrn': if(!/^(?:[15]\d{12}|3\d{14})$/.test(s)||Number(s.slice(0,-1))%(s.length===13?11:13)%10!==Number(s.at(-1))) return 'Проверьте цифры ОГРН или ОГРНИП.';break
    case 'date': if(!validDay(s)) return 'Укажите существующую дату.';break
    case 'datetime-local': if(!validDay(s.slice(0,10))||!/^T(?:[01]\d|2[0-3]):[0-5]\d$/.test(s.slice(10))) return 'Выберите дату и время.';break
  }
  return ''
}
