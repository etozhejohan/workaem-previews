(() => {
  const selectors = document.querySelector(".selectors");
  const programButtons = Array.from(selectors.querySelectorAll("button"));
  const programs = Array.from(document.querySelectorAll(".program"));
  const filters = document.querySelector(".filters");
  const filterButtons = Array.from(filters.querySelectorAll("button"));
  const works = Array.from(document.querySelectorAll(".work"));
  const viewer = document.querySelector(".viewer");
  let opener = null;

  function chooseProgram(id) {
    const active = programs.find(program => program.id === id);
    if (!active) return;
    programs.forEach(program => { program.hidden = program !== active; });
    programButtons.forEach(button => button.setAttribute("aria-pressed", String(button.dataset.target === id)));
  }
  chooseProgram(programs.some(program => "#" + program.id === location.hash) ? location.hash.slice(1) : "draw");
  selectors.hidden = false;
  selectors.addEventListener("click", event => {
    const button = event.target.closest("[data-target]");
    if (button) chooseProgram(button.dataset.target);
  });
  window.addEventListener("hashchange", () => chooseProgram(location.hash.slice(1)));

  filters.hidden = false;
  filters.addEventListener("click", event => {
    const button = event.target.closest("[data-filter]");
    if (!button) return;
    const kind = button.dataset.filter;
    works.forEach(work => { work.hidden = kind !== "all" && work.dataset.kind !== kind; });
    filterButtons.forEach(option => option.setAttribute("aria-pressed", String(option === button)));
  });

  if (typeof viewer.showModal !== "function") return;
  const picture = viewer.querySelector("img");
  const heading = viewer.querySelector("h2");
  const source = viewer.querySelector("a");
  document.querySelectorAll("a[data-photo]").forEach(link => {
    link.addEventListener("click", event => {
      if (event.ctrlKey || event.shiftKey || event.altKey || event.metaKey) return;
      event.preventDefault();
      opener = link;
      picture.src = link.href;
      picture.alt = link.querySelector("img").alt;
      heading.textContent = link.dataset.label;
      source.href = link.dataset.source;
      viewer.showModal();
    });
  });
  viewer.querySelector(".close").addEventListener("click", () => viewer.close());
  viewer.addEventListener("click", event => {
    if (event.target !== viewer) return;
    const box = viewer.getBoundingClientRect();
    if (event.clientX < box.left || event.clientX > box.right || event.clientY < box.top || event.clientY > box.bottom) viewer.close();
  });
  viewer.addEventListener("close", () => opener?.focus({preventScroll:true}));
})();
