(() => {
  const items = Array.from(document.querySelectorAll(".gallery .item"));
  const lightbox = document.querySelector(".lightbox");
  const picture = lightbox.querySelector(".lightbox-photo");
  const title = lightbox.querySelector("h2");
  const caption = lightbox.querySelector(".lightbox-bottom p");
  const source = lightbox.querySelector(".text-link");
  let selected = 0;
  let opener = null;

  function showPhoto(index) {
    selected = (index + items.length) % items.length;
    const item = items[selected];
    const original = item.querySelector("img");
    picture.src = original.src;
    picture.alt = original.alt;
    title.textContent = item.querySelector("h3").textContent;
    caption.textContent = item.querySelector("figcaption p").textContent;
    source.href = item.dataset.source;
  }

  if (typeof lightbox.showModal === "function") {
    items.forEach((item, index) => {
      const link = item.querySelector(".item-zoom");
      link.addEventListener("click", event => {
        if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
        event.preventDefault();
        opener = link;
        showPhoto(index);
        lightbox.showModal();
      });
    });
    lightbox.querySelector("[data-close]").addEventListener("click", () => lightbox.close());
    lightbox.querySelector("[data-prev]").addEventListener("click", () => showPhoto(selected - 1));
    lightbox.querySelector("[data-next]").addEventListener("click", () => showPhoto(selected + 1));
    lightbox.addEventListener("keydown", event => {
      if (event.key === "ArrowRight") showPhoto(selected + 1);
      if (event.key === "ArrowLeft") showPhoto(selected - 1);
    });
    lightbox.addEventListener("click", event => {
      if (event.target !== lightbox) return;
      const bounds = lightbox.getBoundingClientRect();
      if (event.clientX < bounds.left || event.clientX > bounds.right ||
          event.clientY < bounds.top || event.clientY > bounds.bottom) lightbox.close();
    });
    lightbox.addEventListener("close", () => opener?.focus({ preventScroll: true }));
  }

  if ("IntersectionObserver" in window && !matchMedia("(prefers-reduced-motion: reduce)").matches) {
    const observer = new IntersectionObserver(entries => {
      entries.forEach(entry => {
        if (!entry.isIntersecting) return;
        entry.target.classList.add("in-view");
        observer.unobserve(entry.target);
      });
    }, { threshold: .12 });
    document.querySelectorAll(".item, .workshop-pic, .visit > div").forEach(element => observer.observe(element));
  }
})();
