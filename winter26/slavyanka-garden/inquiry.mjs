// Both surfaces use the same text. Only the project identifiers are persisted
// by the selection panel. A visitor's description stays in this page.
export function createInquiry() {
  const listeners = new Set();
  let projects = [];
  let quote = null;
  let visited = false;
  let attached = true;
  let projectList = '';

  function update() {
    const active = visited && quote?.text ? quote : null;
    const combined = Boolean(active && projects.length && attached);
    const selection = projects.length ? 'Здравствуйте! Хотелось бы обсудить проект. Мне понравились эти работы.\n\n' + projectList : '';
    const together = combined ? active.forSelection + '\n\nМне понравились эти работы\n' + projectList : '';
    const state = {
      projects, visited, active, combined, attached,
      fromSelection: together || selection,
      fromCalculator: together || quote?.text || '',
    };
    for (const listener of listeners) listener(state);
  }
  return {
    subscribe(listener, signal) {
      listeners.add(listener);
      signal?.addEventListener('abort', () => listeners.delete(listener), {once:true});
      update();
    },
    setProjects(items) {
      projects = items;
      projectList = items.map(({title, href}) => href ? title + '\n' + href : title).join('\n\n');
      update();
    },
    setQuote(value) { quote = value; update(); },
    setAttached(value) { attached = value; update(); },
    visit() {
      if (visited) return;
      visited = true;
      update();
    },
    get visited() { return visited; },
  };
}

export function telegramDraft(address, text) {
  if (!address || !text) return '';
  const url = new URL(address);
  url.searchParams.set('text', text);
  return url.href.length <= 4000 ? url.href : '';
}
