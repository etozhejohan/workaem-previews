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
  "heroEyebrow": "3D-печать для автомобилей",
  "heroPrimary": "Подобрать корпус",
  "heroSecondary": "Расчёт по файлу",
  "worksTitle": "Подбор по автомобилю",
  "worksIntro": "Выберите марку и модель. Мастер сверит крепления с вашей версией бампера и уточнит цену в Telegram.",
  "calcTitle": "Печать по вашей модели",
  "calcIntro": "Уже есть файл? Загрузите его, сверьте габариты и оцените стоимость печати корпусов без оптики.",
  "pricingDisclaimer": "Для примера использованы демонстрационные тарифы. Стоимость готового комплекта, оптики и STL-файла уточняйте у мастера.",
  "servicesTitle": "Как заказать корпус",
  "mediaTitle": "Процесс печати",
  "reviewsTitle": "Отзывы",
  "faqTitle": "Перед заказом",
  "contactTitle": "Сверим крепления?",
  "contactIntro": "Пришлите марку, модель и год выпуска автомобиля. Если у вас уже есть LED-модуль, приложите его фото или ссылку.",
  "contactButton": "Написать Setiboy"
};
