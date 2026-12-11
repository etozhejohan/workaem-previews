export function checklistCopy() {
  const control = document.createElement('div')
  control.className = 'checklist-copy'
  const button = document.createElement('button')
  button.className = 'checklist-copy-button'
  button.type = 'button'
  const label = document.createElement('span')
  label.setAttribute('role', 'status')
  label.textContent = 'Скопировать список'
  button.append(label)
  const manual = document.createElement('label')
  manual.className = 'checklist-manual'
  manual.hidden = true
  const text = document.createElement('textarea')
  text.readOnly = true
  text.rows = 5
  text.addEventListener('focus', () => text.select())
  manual.append('Скопируйте выделенный список через меню браузера.', text)
  control.append(button, manual)

  let version = 0
  let content = ''
  function update(heading, direction, lines) {
    version++
    content = [[heading, direction].filter(Boolean).join(' · '), ...lines].join('\n')
    control.hidden = lines.length === 0
    label.textContent = 'Скопировать список'
    button.classList.remove('is-copied')
    manual.hidden = true
    text.value = ''
  }
  button.addEventListener('click', async () => {
    const request = ++version
    try {
      await navigator.clipboard.writeText(content)
      if (request !== version) return
      manual.hidden = true
      label.textContent = 'Список скопирован'
      button.classList.add('is-copied')
    } catch {
      if (request !== version) return
      button.classList.remove('is-copied')
      label.textContent = 'Скопировать список'
      text.value = content
      manual.hidden = false
      text.focus()
      text.select()
    }
  })
  return {control, update}
}
