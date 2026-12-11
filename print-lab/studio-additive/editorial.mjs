const oldModelQuestion = 'Что загрузить для расчёта?';
const oldModelAnswers = new Set([
  'Подойдёт замкнутая 3D-модель в формате STL или OBJ. Экспортируйте её в миллиметрах и проверьте габариты в окне просмотра. Можно сначала открыть встроенный пример и сравнить материалы.',
  'Для расчёта нужна замкнутая 3D-модель. Можно загрузить STL или OBJ до 64 МиБ либо 3MF до 16 МиБ. Для STL и OBJ укажите миллиметры при экспорте. В 3MF калькулятор учитывает единицы измерения из файла. Проверьте габариты в окне просмотра.',
]);
const currentModelAnswer = 'Загрузите замкнутую 3D-модель. Для STL и OBJ предел — 64 МиБ, для 3MF и STEP (.step, .stp) — 16 МиБ. Экспортируйте STL и OBJ в миллиметрах. В 3MF и STEP калькулятор учитывает единицы измерения из файла. После загрузки сверьте габариты детали в калькуляторе.';

// Older saved catalogs may still contain the original standard FAQ.
export function currentPublicFaq(faq = []) {
  return faq.map(item => item.question === oldModelQuestion && oldModelAnswers.has(item.answer)
    ? {...item, answer: currentModelAnswer}
    : item);
}

export const editorialLabels = {
  heroEyebrow: 'Надпись над главным заголовком',
  heroPrimary: 'Кнопка расчёта на первом экране',
  heroSecondary: 'Кнопка портфолио на первом экране',
  worksTitle: 'Заголовок портфолио',
  worksIntro: 'Описание портфолио',
  calcTitle: 'Заголовок калькулятора',
  calcIntro: 'Описание калькулятора',
  pricingDisclaimer: 'Пояснение под стоимостью печати',
  servicesTitle: 'Заголовок услуг',
  mediaTitle: 'Заголовок фото и видео',
  reviewsTitle: 'Заголовок отзывов',
  faqTitle: 'Заголовок вопросов и ответов',
  contactTitle: 'Заголовок контактов',
  contactIntro: 'Текст в контактах',
  contactButton: 'Кнопка связи с мастером'
};

export const defaultEditorial = {
  "heroEyebrow": "Студия 3D-печати",
  "heroPrimary": "Рассчитать тираж",
  "heroSecondary": "Смотреть работы",
  "worksTitle": "Что печатает студия",
  "worksIntro": "Подвижные фигурки, подарки и макеты. Откройте карточку, чтобы рассмотреть детали и обсудить похожий заказ.",
  "calcTitle": "Сколько стоит партия?",
  "calcIntro": "Загрузите модель одной детали. Выберите пластик и измените количество, чтобы сравнить стоимость образца и всей партии.",
  "pricingDisclaimer": "Предварительный расчёт по демонстрационным тарифам. Цветовые переходы, поддержки и сборку мастер оценит отдельно после проверки модели.",
  "servicesTitle": "От файла до партии",
  "mediaTitle": "Процесс печати",
  "reviewsTitle": "Отзывы о студии",
  "faqTitle": "Перед запуском",
  "contactTitle": "Обсудим тираж?",
  "contactIntro": "Отправьте мастеру модель или ссылку на неё. Укажите количество, желаемые цвета и дату, к которой нужна партия.",
  "contactButton": "Написать мастеру"
};
