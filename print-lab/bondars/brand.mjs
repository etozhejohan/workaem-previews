export function mountBrand(content) {
  const heading = document.querySelector('#works .section-head');
  if (!heading || document.getElementById('mascot-brief')) return;

  const form = document.createElement('form');
  form.id = 'mascot-brief';
  form.setAttribute('aria-labelledby', 'mascot-title');
  form.innerHTML = `
    <h3 id="mascot-title">Что хотите напечатать?</h3>
    <div class="mascot-fields">
      <label>Изделие
        <select name="purpose">
          <option value="маскота для компании">Маскот для компании</option>
          <option value="фигурку в подарок">Фигурка в подарок</option>
          <option value="декор для интерьера">Декор для интерьера</option>
          <option value="брендированный сувенир">Сувенир с логотипом</option>
        </select>
      </label>
      <label>Высота
        <select name="height">
          <option value="10">Около 10 см</option>
          <option value="20" selected>Около 20 см</option>
          <option value="30">Около 30 см</option>
          <option value="40">Около 40 см</option>
          <option value="">Обсудим</option>
        </select>
      </label>
      <label>Тираж, шт.
        <input type="number" name="quantity" inputmode="numeric" min="1" step="1" required value="1" aria-describedby="mascot-error">
      </label>
      <a class="button button-dark mascot-submit" target="_blank" rel="noopener noreferrer">Обсудить в Telegram</a>
    </div>
    <p id="mascot-error" role="status"></p>
    <p class="mascot-hint">В Telegram откроется черновик. К нему можно добавить логотип, рисунок или фото.</p>`;

  const { purpose, height, quantity } = form.elements;
  const submit = form.querySelector('.mascot-submit');
  const error = form.querySelector('#mascot-error');
  const contact = new URL(content.contact.telegram);
  function updateDraft() {
    const count = quantity.valueAsNumber;
    if (!quantity.validity.valid || !Number.isSafeInteger(count)) {
      quantity.setAttribute('aria-invalid', 'true');
      submit.removeAttribute('href');
      submit.setAttribute('aria-disabled', 'true');
      error.textContent = 'Укажите тираж целым числом от 1 штуки.';
      return;
    }
    quantity.removeAttribute('aria-invalid');
    submit.removeAttribute('aria-disabled');
    error.textContent = '';
    const size = height.value ? 'Примерная высота — ' + height.value + ' см.' : 'Помогите подобрать размер.';
    const draft = [
      'Здравствуйте! Хочу заказать ' + purpose.value + '.',
      size,
      'Тираж — ' + count + ' шт.',
      'Подскажите, пожалуйста, стоимость и срок изготовления.'
    ];
    contact.searchParams.set('text', draft.join('\n'));
    submit.href = contact.href;
  }
  form.addEventListener('input', updateDraft);
  form.addEventListener('change', updateDraft);
  form.addEventListener('submit', event => {
    event.preventDefault();
    if (submit.hasAttribute('href')) submit.click();
  });
  heading.after(form);
  updateDraft();
}
