// Only cars explicitly named by the maker. The gallery does not establish fitment.
const catalogue = new Map([
  ['Volkswagen', ['Touareg NF', 'Jetta VI', 'Golf VI', 'Tiguan I']],
  ['Volvo', ['XC90']],
  ['Opel', []],
  ['Mitsubishi', []],
]);

export function mountBrand(content) {
  const head = document.querySelector('#works .section-head');
  if (!head || document.getElementById('fitment')) return;
  const root = document.createElement('section');
  root.id = 'fitment';
  root.setAttribute('aria-label', 'Запрос на подбор корпуса ПТФ');
  root.innerHTML = `
    <div class="fitment-fields">
      <label class="fitment-field">Марка
        <select id="fitment-make"></select>
      </label>
      <label class="fitment-field">Модель
        <select id="fitment-model"></select>
      </label>
      <label class="fitment-field" hidden>
        <span id="fitment-custom-label">Ваша модель</span>
        <input id="fitment-custom" type="text" maxlength="70" autocomplete="off">
      </label>
      <fieldset>
        <legend>Что вам нужно?</legend>
        <div class="fitment-options">
          <label><input type="radio" name="fitment-format" value="kit" checked><span>Готовый комплект</span></label>
          <label><input type="radio" name="fitment-format" value="stl"><span>STL-файл</span></label>
        </div>
      </fieldset>
    </div>
    <div class="fitment-summary">
      <div>
        <strong id="fitment-result" aria-live="polite" aria-atomic="true"></strong>
        <p>В сообщении добавьте год выпуска и фото штатной фары.</p>
      </div>
      <a id="fitment-send" class="button button-dark" target="_blank" rel="noopener noreferrer">
        Уточнить в Telegram
        <svg aria-hidden="true" width="17" height="17" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M4 16 16 4M5 4h11v11"/></svg>
      </a>
    </div>`;
  const find = (selector) => root.querySelector(selector);
  const make = find('#fitment-make');
  const model = find('#fitment-model');
  const custom = find('#fitment-custom');
  const output = find('#fitment-result');
  const link = find('#fitment-send');
  const telegram = new URL(content.contact.telegram);
  for (const brand of catalogue.keys()) make.add(new Option(brand, brand));
  make.add(new Option('Другая марка', 'other'));

  function updateDraft() {
    const isFile = find('input[name="fitment-format"]:checked').value === 'stl';
    const brand = make.value === 'other' ? '' : make.value;
    const variant = model.value === 'other' ? custom.value.trim() : model.value;
    const car = [brand, variant].filter(Boolean).join(' ');
    const item = isFile ? 'STL-файл для самостоятельной печати' : 'готовый комплект корпусов';
    output.textContent = (car || 'Ваш автомобиль') + ' · ' + (isFile ? 'STL-файл' : 'Готовый комплект');
    const target = car ? ' для ' + car : ' для моего автомобиля';
    telegram.searchParams.set('text', 'Здравствуйте! Подбираю корпуса ПТФ под LED-модули' + target +
      '. Интересует ' + item + '. Подскажите, есть ли подходящий вариант и сколько он стоит?');
    link.href = telegram.href;
  }

  function changeModel() {
    const manual = model.value === 'other';
    const withBrand = make.value === 'other';
    custom.closest('label').hidden = !manual;
    custom.disabled = !manual;
    find('#fitment-custom-label').textContent = withBrand ? 'Марка и модель' : 'Ваша модель';
    custom.placeholder = withBrand ? 'Укажите автомобиль' : 'Модель и поколение';
    root.classList.toggle('fitment-extra', manual && !model.disabled);
    updateDraft();
  }

  function changeMake() {
    const cars = catalogue.get(make.value) || [];
    model.replaceChildren(...cars.map((car) => new Option(car, car)), new Option('Другая модель', 'other'));
    model.disabled = cars.length === 0;
    model.closest('label').hidden = model.disabled;
    custom.value = '';
    changeModel();
  }

  make.addEventListener('change', changeMake);
  model.addEventListener('change', changeModel);
  custom.addEventListener('input', updateDraft);
  find('fieldset').addEventListener('change', updateDraft);
  changeMake();
  head.after(root);
}
