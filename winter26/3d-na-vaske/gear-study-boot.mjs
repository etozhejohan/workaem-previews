export function mountGearStudyWhenVisible(figure) {
  if (!figure || figure.closest('section')?.hidden) return () => {};
  const section = figure.closest('section');
  let disposed = false, release, watcher;
  async function load() {
    watcher?.disconnect();
    try {
      const { mountGearStudy } = await import('./gear-study.mjs?v=fc21fce8149a3b03');
      if (!disposed) release = mountGearStudy(figure);
    } catch { figure.hidden = true; }
  }
  // Reserve the illustration's place before readers scroll to the services.
  figure.hidden = false;
  if ('IntersectionObserver' in window) {
    watcher = new IntersectionObserver(entries => {
      if (entries.some(entry => entry.isIntersecting)) void load();
    }, {rootMargin:'320px'});
    watcher.observe(section);
  } else void load();
  return () => { disposed = true; watcher?.disconnect(); release?.(); };
}
