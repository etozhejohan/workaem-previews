"use strict";

const choices = Array.from(document.querySelectorAll("[data-look]"));
const photo = document.getElementById("look-image");
const fullImage = document.getElementById("open-look");
const title = document.getElementById("look-title");
const caption = document.getElementById("look-caption");
const source = document.getElementById("source-look");
const count = document.getElementById("look-count");
const scale = document.getElementById("color-scale");
let pending = 0;

async function displayLook(index) {
  const choice = choices[index];
  const ticket = ++pending;
  const next = new Image();
  next.src = choice.href;
  try {
    await next.decode();
  } catch {
    if (ticket === pending) count.textContent = "Не удалось загрузить фото";
    return;
  }
  if (ticket !== pending) return;
  for (const link of choices) link.removeAttribute("aria-current");
  choice.setAttribute("aria-current", "true");
  photo.src = next.src;
  photo.alt = choice.dataset.caption;
  fullImage.href = next.src;
  title.textContent = choice.dataset.name;
  caption.textContent = choice.dataset.caption;
  source.href = choice.dataset.source;
  count.textContent = String(index + 1).padStart(2, "0") + " / " + String(choices.length).padStart(2, "0");
  choice.dataset.swatches.split(" ").forEach((color, i) => scale.style.setProperty("--c" + (i + 1), color));
  if (!matchMedia("(prefers-reduced-motion: reduce)").matches && typeof photo.animate === "function") {
    for (const animation of photo.getAnimations()) animation.cancel();
    photo.animate([{opacity: .68, transform: "scale(1.02)"}, {opacity: 1, transform: "scale(1)"}], {duration: 300, easing: "ease-out"});
  }
}

choices.forEach((choice, index) => {
  choice.addEventListener("click", event => {
    if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    displayLook(index);
  });
  choice.addEventListener("keydown", event => {
    const directions = {ArrowLeft: -1, ArrowUp: -1, ArrowRight: 1, ArrowDown: 1};
    if (!Object.hasOwn(directions, event.key)) return;
    event.preventDefault();
    const next = (index + directions[event.key] + choices.length) % choices.length;
    choices[next].focus();
    displayLook(next);
  });
});
