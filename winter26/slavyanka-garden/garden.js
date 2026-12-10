'use strict';

const $ = (selector) => document.querySelector(selector);
const projects = {
  repola: {
    title: 'Посёлок Репола',
    area: 'Выборгский район',
    copy: 'Плавная дорожка соединяет открытый газон и крытую площадку. У поворота — скамья в тени деревьев.',
    url: 'https://t.me/LDizMarina/58',
    frames: [
      ['repola-path', 'Дорожка', 'Визуализация · Садовая дорожка', 'Скамья у извилистой садовой дорожки в тени деревьев'],
      ['repola-pergola', 'Навес', 'Визуализация · Площадка под навесом', 'Дорожка вдоль газона ведёт к крытой площадке за деревом'],
      ['repola-plan', 'План', 'Чертёж · Общий план участка', 'План участка в Реполе с контурами дорожек, посадками и экспликацией']
    ]
  },
  vsevolozhsk: {
    title: 'Всеволожск',
    area: 'Ленинградская область',
    copy: 'Обеденный стол укрыт под навесом у дома. Дорожка из крупных плит проходит между цветущими кустами и ведёт в глубину сада.',
    url: 'https://t.me/LDizMarina/68',
    frames: [
      ['vsevolozhsk-table', 'Терраса', 'Визуализация · Терраса у дома', 'Обеденный стол под навесом рядом с растениями и увитой зеленью стеной'],
      ['vsevolozhsk-steps', 'Дорожка', 'Визуализация · Шаговая дорожка', 'Крупные плиты среди травы между цветущими кустами'],
      ['vsevolozhsk-plan', 'План', 'Чертёж · Общий план участка', 'План участка во Всеволожске с домом, местами отдыха и посадками']
    ]
  }
};
let selectedProject = 'repola';
const frameButtons = [...document.querySelectorAll('[data-frame]')];
const projectButtons = [...document.querySelectorAll('[data-project]')];
function showFrame(index) {
  const [file, , caption, alt] = projects[selectedProject].frames[index];
  const scene = $('#scene');
  scene.src = 'assets/' + file + '.webp';
  scene.alt = alt;
  scene.classList.toggle('plan', index === 2);
  $('#caption').textContent = caption;
  frameButtons.forEach((button, i) => button.setAttribute('aria-pressed', String(i === index)));
}
function showProject(key) {
  selectedProject = key;
  const project = projects[key];
  $('#locality').textContent = project.area;
  $('#project-name').textContent = project.title;
  $('#project-copy').textContent = project.copy;
  $('#project-source').href = project.url;
  projectButtons.forEach(button => button.setAttribute('aria-pressed', String(button.dataset.project === key)));
  frameButtons.forEach((button, i) => {
    const [file, label] = project.frames[i];
    button.querySelector('img').src = 'assets/' + file + '.webp';
    button.querySelector('span').textContent = label;
  });
  showFrame(0);
}
projectButtons.forEach(button => button.addEventListener('click', () => showProject(button.dataset.project)));
frameButtons.forEach((button, i) => button.addEventListener('click', () => showFrame(i)));

const season = $('#season');
const seasonKey = 'slavyanka-garden-winter';
function setSeason(enabled) {
  document.body.classList.toggle('winter', enabled);
  season.setAttribute('aria-pressed', String(enabled));
}
try { setSeason(localStorage.getItem(seasonKey) === 'on'); } catch {}
season.addEventListener('click', () => {
  const enabled = season.getAttribute('aria-pressed') !== 'true';
  setSeason(enabled);
  try { localStorage.setItem(seasonKey, enabled ? 'on' : 'off'); } catch {}
});
const snow = $('.snow');
for (let i = 0; i < 32; i++) {
  const flake = document.createElement('i');
  flake.style.setProperty('--x', ((i * 37) % 100) + '%');
  flake.style.setProperty('--s', (2 + i % 4) + 'px');
  flake.style.setProperty('--t', (7 + i % 5) + 's');
  flake.style.setProperty('--d', -(i * 1.37) + 's');
  snow.append(flake);
}
$('#request').addEventListener('submit', () => {
  $('#draft').value = 'Марина, добрый день! Хочу обсудить ландшафтный проект.\nМестоположение: ' +
    $('#place').value.trim() + '\nПлощадь: ' + $('#area').value + ' сот.\nЗадача: ' +
    $('#wish').value.trim() + '\nПодскажите, пожалуйста, какой состав проекта подойдёт и сколько он будет стоить?';
});
