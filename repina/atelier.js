"use strict";

const plates = Array.from(document.querySelectorAll(".plate"));
const filters = Array.from(document.querySelectorAll("[data-filter]"));
const status = document.getElementById("filter-status");
const viewer = document.getElementById("viewer");
const viewerImage = document.getElementById("viewer-image");
const viewerTitle = document.getElementById("viewer-title");
const source = document.getElementById("viewer-source");
const counter = document.getElementById("counter");
const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)");
let chosenPhoto;
let returnTarget;

function visiblePhotos() {
  return plates.filter(plate => !plate.hidden).map(plate => plate.querySelector("[data-photo]"));
}

for (const filter of filters) {
  filter.addEventListener("click", () => {
    if (filter.getAttribute("aria-pressed") === "true") return;
    for (const button of filters) button.setAttribute("aria-pressed", String(button === filter));
    for (const plate of plates) {
      plate.hidden = filter.dataset.filter !== "Все" && plate.dataset.group !== filter.dataset.filter;
      if (!plate.hidden && !reduceMotion.matches && typeof plate.animate === "function") {
        plate.animate([{opacity: .45, transform: "translateY(7px)"}, {opacity: 1, transform: "none"}], {duration: 260});
      }
    }
    status.textContent = "Показано фотографий: " + visiblePhotos().length;
  });
}

function renderPhoto(photo) {
  chosenPhoto = photo;
  const photos = visiblePhotos();
  viewerImage.src = photo.href;
  viewerImage.alt = photo.querySelector("img").alt;
  viewerTitle.textContent = photo.dataset.label;
  source.href = photo.dataset.source;
  counter.textContent = (photos.indexOf(photo) + 1) + " / " + photos.length;
}

function move(step) {
  const photos = visiblePhotos();
  const next = (photos.indexOf(chosenPhoto) + step + photos.length) % photos.length;
  renderPhoto(photos[next]);
}

if (typeof viewer.showModal === "function") {
  for (const photo of document.querySelectorAll("[data-photo]")) {
    photo.addEventListener("click", event => {
      if (event.ctrlKey || event.metaKey || event.altKey || event.shiftKey) return;
      event.preventDefault();
      returnTarget = photo;
      renderPhoto(photo);
      viewer.showModal();
      document.body.classList.add("view-open");
    });
  }
  for (const button of viewer.querySelectorAll("[data-move]")) {
    button.addEventListener("click", () => move(Number(button.dataset.move)));
  }
  document.getElementById("close").addEventListener("click", () => viewer.close());
  viewer.addEventListener("keydown", event => {
    if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
      event.preventDefault();
      move(event.key === "ArrowLeft" ? -1 : 1);
    }
  });
  viewer.addEventListener("click", event => {
    if (event.target === viewer) viewer.close();
  });
  viewer.addEventListener("close", () => {
    document.body.classList.remove("view-open");
    returnTarget?.focus({preventScroll: true});
  });
}
