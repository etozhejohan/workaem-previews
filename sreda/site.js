(() => {
  const cases = Array.from(document.querySelectorAll(".case"));
  const slides = cases.map(project => ({
    title: project.querySelector("h3").textContent,
    images: Array.from(project.querySelectorAll(".gallery img"))
  }));
  const pair = document.querySelector(".hero-pair");
  const photos = pair.querySelectorAll("img");
  const pager = document.querySelector(".pager");
  const viewer = document.querySelector(".viewer");
  const enlarged = viewer.querySelector("img");
  const caption = viewer.querySelector("p");
  let current = 0;
  let opener = null;

  function moveSlide(direction) {
    current = (current + direction + slides.length) % slides.length;
    const slide = slides[current];
    slide.images.forEach((source, position) => {
      const photo = photos[position];
      photo.src = source.src;
      photo.alt = source.alt;
      if (!matchMedia("(prefers-reduced-motion: reduce)").matches && photo.animate) {
        photo.animate([{opacity:.55, transform:"scale(1.015)"}, {opacity:1, transform:"scale(1)"}],
          {duration:400, easing:"ease-out"});
      }
    });
    document.getElementById("slide-count").textContent = String(current + 1).padStart(2, "0");
    document.getElementById("slide-name").textContent = slide.title;
  }

  pager.hidden = false;
  pager.addEventListener("click", event => {
    const arrow = event.target.closest("[data-slide]");
    if (arrow) moveSlide(Number(arrow.dataset.slide));
  });
  pager.addEventListener("keydown", event => {
    if (event.key === "ArrowRight" || event.key === "ArrowLeft") {
      event.preventDefault();
      moveSlide(event.key === "ArrowRight" ? 1 : -1);
    }
  });

  if (typeof viewer.showModal !== "function") return;
  document.querySelectorAll(".gallery a").forEach(link => {
    link.addEventListener("click", event => {
      if (event.ctrlKey || event.shiftKey || event.altKey || event.metaKey) return;
      event.preventDefault();
      opener = link;
      const original = link.querySelector("img");
      enlarged.src = original.src;
      enlarged.alt = original.alt;
      caption.textContent = link.parentElement.querySelector("figcaption").textContent;
      viewer.showModal();
    });
  });
  viewer.querySelector(".viewer-close").addEventListener("click", () => viewer.close());
  viewer.addEventListener("click", event => {
    if (event.target !== viewer) return;
    const box = viewer.getBoundingClientRect();
    if (event.clientX < box.left || event.clientX > box.right || event.clientY < box.top || event.clientY > box.bottom) viewer.close();
  });
  viewer.addEventListener("close", () => opener?.focus({preventScroll:true}));
})();
