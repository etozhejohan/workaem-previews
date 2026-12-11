export function mountBrand(content) {
  const caption = document.getElementById('hero-over');
  if (caption && content.hero.image?.endsWith('/assets/work-1.webp')) caption.textContent = 'Пример инженерной детали';
}

// Use the original dimensions, before display rounding. The bed has a square base.
export function updateBuildFit(size, dimensions, fits, bed) {
  const fileRow = size.closest('.vcalc-file');
  let note = fileRow.parentElement.querySelector('[data-build-fit]');
  if (!dimensions) {
    note?.remove();
    return;
  }
  if (!note) {
    note = document.createElement('p');
    note.setAttribute('role', 'status');
    fileRow.after(note);
  }
  const [x, y] = dimensions;
  const turn = x > bed[0] + 1e-6 || y > bed[1] + 1e-6;
  if (!fits) {
    note.dataset.buildFit = 'review';
    note.textContent = 'Габариты превышают рабочую область. Нужна проверка ориентации или деление на части.';
  } else if (turn) {
    const axis = x > y ? 'X' : 'Y';
    note.dataset.buildFit = 'rotate';
    note.textContent = 'Модель помещается после поворота на 90°. Расположите ось ' + axis + ' вертикально.';
  } else {
    note.dataset.buildFit = 'fits';
    note.textContent = 'Габариты укладываются в рабочую область ' + bed.join(' × ') + ' мм.';
  }
}
