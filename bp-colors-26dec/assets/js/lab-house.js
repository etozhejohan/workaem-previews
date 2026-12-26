(() => {
  'use strict';
  const host = document.querySelector('[data-lab-house]');
  const panel = host?.closest('[data-lab-panel]');
  if (!panel) return;

  const source = new URL(document.currentScript.src);
  const file = path => new URL('../lab/' + path + source.search, source).href;
  // The configurator has no separately published page or permanent URL.
  const documentText = `<!doctype html>
<html lang="ru">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width,initial-scale=1">
  <meta name="robots" content="noindex,nofollow">
  <title>Дом и пергола</title>
  <link rel="license" href="${file("LICENSE-three.txt")}">
  <link rel="stylesheet" href="${file("house/house.css")}">
</head>
<body>
<main class="workspace">
  <section class="stage" aria-label="Трёхмерная модель">
    <div class="switch" role="group" aria-label="Выбор объекта">
      <button type="button" data-mode="house" aria-pressed="true">Дом</button>
      <button type="button" data-mode="pergola" aria-pressed="false">Пергола</button>
    </div>
    <span id="scene-dimensions">6 × 4 м</span>
    <canvas id="scene" aria-label="Модель дома" aria-describedby="scene-description"></canvas>
    <div class="message" role="alert" id="scene-error" hidden>
      <b>Для просмотра нужен WebGL 2</b>
      <p>Попробуйте другой браузер или включите аппаратное ускорение. Подобрать комплектацию можно и без модели.</p>
    </div>
    <div class="viewer-tools">
      <div class="switch" role="group" aria-label="Ракурс модели">
        <button type="button" data-view="perspective" aria-pressed="true">Общий вид</button>
        <button type="button" data-view="front" aria-pressed="false">Фасад</button>
        <button type="button" data-view="top" aria-pressed="false">Сверху</button>
        <button type="button" id="rotate-view" aria-label="Повернуть на 45 градусов">
          <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
            <path d="M20 10a8 8 0 1 0-1.1 6.1M20 4v6h-6" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/>
          </svg>
        </button>
      </div>
      <span id="interaction-hint" hidden></span>
      <span class="hint mouse">Потяните модель для поворота</span>
      <span class="hint touch">Двумя пальцами — поворот и масштаб</span>
    </div>
  </section>
  <section class="choices" aria-labelledby="scene-title">
    <h2 id="scene-title">Дом с террасой</h2>
    <div id="house-controls">
      <fieldset>
        <legend>Материал фасада</legend>
        <div class="materials">
          <label><input type="radio" name="facade" value="cedar" checked><span>Дерево</span></label>
          <label><input type="radio" name="facade" value="graphite"><span>Графит</span></label>
          <label><input type="radio" name="facade" value="mineral"><span>Минерал</span></label>
        </div>
      </fieldset>
      <label class="option">Терраса<input id="terrace" type="checkbox" checked></label>
      <label class="option">Открыть крышу<input id="cutaway" type="checkbox"></label>
    </div>
    <div id="pergola-controls" hidden>
      <label class="range" for="width">Ширина<output id="width-value" for="width"></output></label>
      <input id="width" type="range" min="3" max="6" step="0.5" value="4.5">
      <label class="range" for="depth">Глубина<output id="depth-value" for="depth"></output></label>
      <input id="depth" type="range" min="3" max="5" step="0.5" value="3.5">
      <label class="range" for="angle">Открытие ламелей<output id="angle-value" for="angle"></output></label>
      <input id="angle" type="range" min="0" max="90" step="5" value="45">
      <label for="screen">Боковая сторона</label>
      <select id="screen">
        <option value="open">Открытая</option>
        <option value="zip">ZIP-экран</option>
        <option value="glass">Остекление</option>
      </select>
    </div>
    <div class="summary">
      <span id="area-label">Площадь дома</span>
      <strong id="area-value" aria-live="polite">24 м²</strong>
    </div>
    <div class="sr">
      <span id="scene-description" aria-live="polite"></span>
    </div>
    <!-- The original bundle also supports copying a standalone link. This embed
         keeps all URLs internal and does not expose its clipboard actions. -->
    <div hidden>
      <span id="options-title"></span><span id="object-description"></span>
      <button id="copy-config" type="button" disabled></button>
      <button id="share-config" type="button" disabled></button>
      <span id="copy-status"></span>
      <div id="copy-fallback"><textarea id="copy-text" readonly></textarea></div>
    </div>
  </section>
</main>
<script type="module" src="${file("house/app.js")}"></script>
</body>
</html>`;

  // Isolate the original configurator's URL fragment and controls from the lab.
  // The bundled viewer draws on input only. It has no automatic camera movement.
  function mount() {
    if (panel.hidden) return;
    visibility.disconnect();
    const frame = document.createElement('iframe');
    frame.title = 'Конфигуратор модульного дома и перголы';
    const url = URL.createObjectURL(new Blob([documentText], { type: 'text/html;charset=utf-8' }));
    frame.src = url;
    frame.addEventListener('load', () => {
      URL.revokeObjectURL(url);
      const content = frame.contentDocument?.querySelector('.workspace');
      if (!content?.querySelector('#scene-description')?.textContent) {
        host.textContent = 'Не удалось загрузить конфигуратор. Обновите страницу, чтобы попробовать ещё раз.';
        return;
      }
      // Size from content, not viewport height, so the parent page owns scrolling.
      const resize = () => {
        const height = Math.ceil(content.getBoundingClientRect().height);
        if (height > 0) frame.style.height = height + 'px';
      };
      new ResizeObserver(resize).observe(content);
      resize();
    });
    host.append(frame);
  }
  const visibility = new MutationObserver(mount);
  visibility.observe(panel, { attributes: true, attributeFilter: ['hidden'] });
  mount();
})();
