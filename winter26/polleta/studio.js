const themeButton = document.getElementById("theme");
const storageKey = "polleta-winter";

function setWinter(enabled) {
  document.documentElement.classList.toggle("winter", enabled);
  themeButton.setAttribute("aria-pressed", String(enabled));
}

try {
  setWinter(localStorage.getItem(storageKey) === "on");
} catch {
  setWinter(false);
}

themeButton.addEventListener("click", () => {
  const enabled = themeButton.getAttribute("aria-pressed") !== "true";
  setWinter(enabled);
  try {
    localStorage.setItem(storageKey, enabled ? "on" : "off");
  } catch {
    // The switch still works when browser storage is unavailable.
  }
});

document.getElementById("brief").addEventListener("formdata", ({ formData }) => {
  const lines = [
    "Полина, здравствуйте! Хочу рассчитать печать.",
    "Изделие: " + formData.get("item"),
    "Тираж: " + formData.get("qty") + " шт.",
  ];
  const size = formData.get("size").trim();
  const notes = formData.get("notes").trim();
  if (size) lines.push("Формат: " + size);
  if (notes) lines.push("Бумага, отделка и срок: " + notes);

  for (const field of ["item", "qty", "size", "notes"]) {
    formData.delete(field);
  }
  formData.set("text", lines.join("\n"));
});
