(() => {
  const menu = document.getElementById('menu-toggle');
  const nav = document.getElementById('main-nav');
  const setMenu = open => {
    menu.setAttribute('aria-expanded', String(open));
    menu.setAttribute('aria-label', open ? 'Закрыть меню' : 'Открыть меню');
    nav.dataset.open = String(open);
  };
  menu.addEventListener('click', () => setMenu(menu.getAttribute('aria-expanded') !== 'true'));
  nav.addEventListener('click', event => { if (event.target.closest('a')) setMenu(false); });
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && menu.getAttribute('aria-expanded') === 'true') {
      setMenu(false);
      menu.focus();
    }
  });

  const winter = document.getElementById('winter');
  const snow = document.getElementById('snow');
  const winterKey = 'winter-mode:' + document.body.dataset.slug;
  for (let i = 0; i < 32; i += 1) {
    const flake = document.createElement('i');
    flake.style.setProperty('--x', ((i * 43) % 103) + '%');
    flake.style.setProperty('--y', ((i * 27) % 100) + '%');
    flake.style.setProperty('--delay', (-i * 1.7) + 's');
    flake.style.setProperty('--speed', (9 + i % 7) + 's');
    flake.style.setProperty('--size', (3 + i % 4) + 'px');
    snow.appendChild(flake);
  }
  function setWinter(on) {
    document.documentElement.dataset.winter = on ? 'on' : 'off';
    winter.setAttribute('aria-pressed', String(on));
  }
  try { setWinter(localStorage.getItem(winterKey) === 'on'); } catch { setWinter(false); }
  winter.addEventListener('click', () => {
    const on = winter.getAttribute('aria-pressed') !== 'true';
    setWinter(on);
    try { localStorage.setItem(winterKey, on ? 'on' : 'off'); } catch { /* Storage is optional. */ }
  });

  const form = document.getElementById('brief-form');
  const service = form.elements.service;
  const output = document.getElementById('brief-output');
  const result = document.getElementById('brief-result');
  const status = document.getElementById('copy-status');
  const advice = document.getElementById('advice');
  const choices = [...form.querySelectorAll('[data-choice]')];
  let choice = choices.find(button => button.getAttribute('aria-pressed') === 'true');
  function draft() {
    const lines = ['Здравствуйте! Хочу обсудить заказ в «' + form.dataset.brand + '».', '', 'Услуга: ' + service.value];
    if (choice) lines.push(form.dataset.helperLabel + ': ' + choice.textContent.trim());
    form.querySelectorAll('[data-brief-field]').forEach(field => {
      if (field.value.trim()) lines.push(field.dataset.briefField + ': ' + field.value.trim());
    });
    result.value = lines.join('\n');
    status.textContent = '';
  }
  choices.forEach(button => button.addEventListener('click', () => {
    choice = button;
    choices.forEach(item => item.setAttribute('aria-pressed', String(item === button)));
    advice.textContent = button.dataset.advice;
    if (!output.hidden) draft();
  }));
  document.querySelectorAll('[data-service]').forEach(button => button.addEventListener('click', () => {
    service.value = button.dataset.service;
    if (!output.hidden) draft();
  }));
  form.addEventListener('input', () => { if (!output.hidden) draft(); });
  form.addEventListener('submit', event => {
    event.preventDefault();
    if (!form.reportValidity()) return;
    draft();
    output.hidden = false;
    result.focus({preventScroll: true});
    output.scrollIntoView({block: 'nearest'});
  });
  document.getElementById('copy-brief').addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(result.value);
      status.textContent = 'Текст скопирован.';
    } catch {
      result.focus();
      result.select();
      let copied = false;
      try { copied = document.execCommand('copy'); } catch { /* Text remains selected. */ }
      status.textContent = copied ? 'Текст скопирован.' : 'Текст выделен. Выберите «Копировать».';
    }
  });
})();
