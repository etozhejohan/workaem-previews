const holidayButton = document.querySelector('#holiday');
const snow = document.querySelector('.snow');
const preferenceKey = '3d-na-vaske-holiday';

for (let index = 0; index < 36; index += 1) {
  const flake = document.createElement('i');
  flake.style.setProperty('--x', ((index * 29) % 100) + '%');
  flake.style.setProperty('--size', (2 + index % 4) + 'px');
  flake.style.setProperty('--time', (10 + index % 9) + 's');
  flake.style.setProperty('--delay', (-1 * (index % 17)) + 's');
  snow.append(flake);
}

function showHoliday(enabled) {
  document.documentElement.classList.toggle('holiday', enabled);
  holidayButton.setAttribute('aria-pressed', String(enabled));
}

try { showHoliday(localStorage.getItem(preferenceKey) === 'on'); } catch { showHoliday(false); }

holidayButton.addEventListener('click', () => {
  const enabled = holidayButton.getAttribute('aria-pressed') !== 'true';
  showHoliday(enabled);
  try { localStorage.setItem(preferenceKey, enabled ? 'on' : 'off'); } catch { /* The switch also works without storage. */ }
});

const sourceChoices = document.querySelector('#sources');
const hint = document.querySelector('#source-hint');
const task = document.querySelector('#task');
const chat = document.querySelector('#open-chat');
const sources = {
  model: ['У меня есть 3D-модель.', 'Прикрепите файл STL или STEP в переписке.'],
  photo: ['У меня есть фотография.', 'Прикрепите фото в переписке и укажите размеры детали.'],
  sample: ['У меня есть физический образец.', 'Опишите, что нужно повторить или изменить. В чате можно договориться о передаче образца.']
};

function updateDraft() {
  const selected = sourceChoices.querySelector('input:checked').value;
  const [opening, help] = sources[selected];
  const description = task.value.trim();
  const draft = ['Яков, здравствуйте! Хочу рассчитать 3D-печать.', opening, description].filter(Boolean).join('\n');
  const link = new URL('https://t.me/yackalex1');
  link.searchParams.set('text', draft);
  chat.href = link.href;
  if (hint.textContent !== help) hint.textContent = help;
}

sourceChoices.addEventListener('change', updateDraft);
task.addEventListener('input', updateDraft);
updateDraft();
