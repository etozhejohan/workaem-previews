"use strict";

const drafts = {
  "Букет": "Светлана, здравствуйте! Хочу заказать букет или композицию. Подскажите, какие варианты можно обсудить?",
  "Оформление": "Светлана, здравствуйте! Хочу обсудить цветочное оформление события. Какие детали площадки и даты вам прислать?",
  "Обучение": "Светлана, здравствуйте! Хочу узнать о ближайших занятиях по флористике. Подскажите, пожалуйста, темы, даты и стоимость."
};

const topics = document.querySelectorAll('input[name="topic"]');
const contact = document.getElementById("contact-link");

function chooseTopic(topic) {
  if (!Object.hasOwn(drafts, topic)) return;
  for (const radio of topics) radio.checked = radio.value === topic;
  const link = new URL("https://t.me/davidof_flor");
  link.searchParams.set("text", drafts[topic]);
  contact.href = link.href;
}

for (const radio of topics) radio.addEventListener("change", () => chooseTopic(radio.value));
for (const trigger of document.querySelectorAll("[data-topic]")) {
  trigger.addEventListener("click", () => chooseTopic(trigger.dataset.topic));
}
chooseTopic(document.querySelector('input[name="topic"]:checked').value);

const works = Array.from(document.querySelectorAll("[data-work]"));
const viewer = document.getElementById("viewer");
const viewImage = document.getElementById("view-img");
const viewTitle = document.getElementById("view-title");
const viewCount = document.getElementById("view-count");
let selected = 0;
let returnFocus;

function showWork(index) {
  selected = (index + works.length) % works.length;
  const work = works[selected];
  viewImage.src = work.href;
  viewImage.alt = work.querySelector("img").alt;
  viewTitle.textContent = work.dataset.title || work.closest("figure").querySelector("h3").textContent;
  viewCount.textContent = (selected + 1) + " / " + works.length;
}

if (typeof viewer.showModal === "function") {
  works.forEach((work, index) => {
    work.addEventListener("click", event => {
      if (event.ctrlKey || event.metaKey || event.altKey || event.shiftKey) return;
      event.preventDefault();
      returnFocus = work;
      showWork(index);
      viewer.showModal();
      document.body.classList.add("view-open");
    });
  });
  viewer.querySelector(".viewer-close").addEventListener("click", () => viewer.close());
  viewer.addEventListener("click", event => {
    if (event.target === viewer) viewer.close();
  });
  viewer.addEventListener("close", () => {
    document.body.classList.remove("view-open");
    if (returnFocus) returnFocus.focus({preventScroll: true});
  });
  viewer.addEventListener("keydown", event => {
    if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
      event.preventDefault();
      showWork(selected + (event.key === "ArrowLeft" ? -1 : 1));
    }
  });
  for (const button of viewer.querySelectorAll("[data-step]")) {
    button.addEventListener("click", () => showWork(selected + Number(button.dataset.step)));
  }
}
