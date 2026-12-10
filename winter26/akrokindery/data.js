// Shared by the public pages and the owner's editor. Empty fields await owner input.
export const templates = {
  programs: { id: '', title: '', age: '', description: '', image: '', imageAlt: '' },
  schedule: { id: '', programId: '', weekday: 1, time: '18:00', duration: 60, location: '' },
  rates: { id: '', programId: '', title: '', visits: 1, price: 0 },
  media: { id: '', type: 'photo', title: '', description: '', url: '', poster: '' },
  coverage: { id: '', title: '', url: '' },
  reviews: { id: '', author: '', text: '' },
  faq: { id: '', question: '', answer: '' },
};

export const itemTemplates = templates;

const demoPackages = [
  { title: '1 занятие', visits: 1, price: 1500 },
  { title: '4 занятия', visits: 4, price: 5600 },
  { title: '8 занятий', visits: 8, price: 10400 },
];

export const defaults = {
  branding: {
    name: 'Акрокиндеры',
    shortAddress: 'Казань, ТЦ «Франт»',
    disciplines: 'Акробатика и ОФП',
    format: 'Индивидуальный формат',
    contactTitle: 'Увидимся в зале.',
    mapUrl: 'https://2gis.ru/kazan/firm/70000001109867300',
    mapLabel: 'Открыть в 2ГИС',
    contactCta: 'Обсудить занятие',
  },
  hero: {
    eyebrow: 'Секция акробатики · Казань',
    title: 'Выше',
    accent: 'страха.',
    description: 'Индивидуальные занятия акробатикой и ОФП с Андреем Новиковым. Для детей от 5 лет, подростков и взрослых.',
    cta: 'Выбрать занятие',
    image: 'assets/hero.webp',
    imageAlt: 'Спортсмен в оранжевой футболке выполняет прыжок в группировке. Постановочная иллюстрация.',
    video: 'assets/flight-film.mp4',
    videoCredit: 'Иллюстративная съёмка · ArtHouse Studio',
  },
  contact: {
    city: 'Казань',
    phone: '+7 960 032-62-10',
    telegramUrl: 'https://t.me/andrynvkk',
    channelUrl: 'https://t.me/kinderflip_kzn',
    address: 'Казань, ул. Юлиуса Фучика, 90, ТЦ «Франт»',
    email: '',
  },
  coach: {
    name: 'Андрей Новиков',
    role: 'Тренер и основатель «Акрокиндеров»',
    bio: 'Дипломированный педагог по физической культуре. Более 20 лет в акробатике. В Казани Андрей ведёт индивидуальные занятия по акробатике и общей физической подготовке для детей и взрослых.',
    image: '',
    imageAlt: '',
  },
  programsSection: {
    title: 'С чего начнём?',
    description: 'У каждого свой первый элемент. Выберите, для кого ищете индивидуальное занятие.',
  },
  programs: [
    {
      id: 'children',
      title: 'Детям',
      age: 'От 5 лет',
      description: 'Первое знакомство с акробатикой и общей физической подготовкой. Расскажите Андрею, сколько лет ребёнку и каким спортом он уже занимался.',
      image: 'assets/children.webp',
      imageAlt: 'Иллюстрация детской тренировки по акробатике в зале.',
    },
    {
      id: 'teens',
      title: 'Подросткам',
      age: 'Индивидуально',
      description: 'Акробатика для тех, кто хочет освоить новый элемент или дополнить занятия другим спортом. Обсудите свой опыт и цель с тренером.',
      image: 'assets/teens.webp',
      imageAlt: 'Иллюстрация тренировки подростка на гимнастической дорожке.',
    },
    {
      id: 'adults',
      title: 'Взрослым',
      age: 'Индивидуально',
      description: 'Акробатика и общая физическая подготовка для взрослых. На знакомстве можно обсудить, с какого движения начать и как вписать занятия в свой график.',
      image: 'assets/adults.webp',
      imageAlt: 'Иллюстрация взрослого спортсмена на гимнастическом мате.',
    },
  ],
  scheduleSection: {
    title: 'Расписание занятий',
    description: 'Выберите день, чтобы посмотреть время занятий в Казани.',
  },
  schedule: [
    { id: 'mon-kids', programId: 'children', weekday: 1, time: '16:00', duration: 60, location: 'ТЦ «Франт»' },
    { id: 'tue-teens', programId: 'teens', weekday: 2, time: '17:00', duration: 60, location: 'ТЦ «Франт»' },
    { id: 'wed-adults', programId: 'adults', weekday: 3, time: '19:00', duration: 60, location: 'ТЦ «Франт»' },
    { id: 'thu-kids', programId: 'children', weekday: 4, time: '16:00', duration: 60, location: 'ТЦ «Франт»' },
    { id: 'fri-teens', programId: 'teens', weekday: 5, time: '17:00', duration: 60, location: 'ТЦ «Франт»' },
    { id: 'sat-adults', programId: 'adults', weekday: 6, time: '11:00', duration: 60, location: 'ТЦ «Франт»' },
  ],
  calculatorSection: {
    title: 'Рассчитайте стоимость',
    description: 'Выберите направление и количество занятий.',
  },
  rates: ['children', 'teens', 'adults'].flatMap(programId =>
    demoPackages.map(option => ({
      id: programId + '-' + option.visits,
      programId,
      ...option,
    }))
  ),
  mediaSection: {
    title: 'Жизнь в зале',
    description: 'Фото и видео с занятий «Акрокиндеров».',
  },
  media: [
    { id: 'training-photo', type: 'photo', title: 'Моменты в зале', description: 'Здесь появятся фотографии с занятий.', url: '', poster: '' },
    { id: 'training-video', type: 'video', title: 'Тренировка в движении', description: 'Здесь появится видео тренировки.', url: '', poster: '' },
  ],
  coverage: [
    { id: 'flip', title: 'Прыжок с вращением', url: 'https://t.me/kinderflip_kzn/281' },
    { id: 'track', title: 'Работа на дорожке', url: 'https://t.me/kinderflip_kzn/280' },
    { id: 'floor', title: 'Покрытие в зале', url: 'https://t.me/kinderflip_kzn/279' },
  ],
  reviewsSection: {
    title: 'Отзывы',
    description: 'Впечатления учеников и их родителей.',
  },
  reviews: [],
  faqSection: {
    title: 'Перед первым занятием',
    description: '',
  },
  faq: [
    { id: 'age', question: 'С какого возраста можно заниматься?', answer: 'Андрей проводит индивидуальные занятия по акробатике и ОФП для детей от 5 лет, подростков и взрослых.' },
    { id: 'where', question: 'Где проходят занятия?', answer: 'В Казани, в ТЦ «Франт» на улице Юлиуса Фучика, 90. Перед визитом уточните у Андрея, где встретиться.' },
    { id: 'when', question: 'Как договориться о первом занятии?', answer: 'Напишите Андрею в Telegram. Укажите, для кого занятие, есть ли спортивный опыт и какое время вам подходит. Тренер подтвердит дату и стоимость.' },
  ],
  legal: {
    entityName: '',
    status: '',
    inn: '',
    ogrn: '',
    registrationAuthority: '',
    address: '',
    claimsAddress: '',
    email: '',
    hours: '',
    terms: '',
    privacy: '',
  },
  settings: {
    scheduleDemo: true,
    ratesDemo: true,
  },
};
