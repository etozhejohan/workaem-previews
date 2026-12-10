// Demonstration rates. The workshop can replace them in the editor.
export const defaultPricing = {
  setup: 120,
  minimum: 600,
  hourly: 130,
  flow: 15,
  wall: 1.2,
  materials: [
    { name: "PLA", density: 1.24, perGram: 3 },
    { name: "PETG", density: 1.27, perGram: 4 },
    { name: "ABS", density: 1.04, perGram: 4.5 },
    { name: "TPU", density: 1.21, perGram: 6 },
  ],
};

function bounded(value, min, max, label) {
  if (typeof value !== "number" || !Number.isFinite(value) || value < min || value > max) {
    throw new RangeError(`Проверьте значение «${label}».`);
  }
  return value;
}

/**
 * Estimate an entire FDM order, including setup once. Units: cm³, cm²,
 * g/cm³, mm (wall), effective cm³/h (flow), RUB. Supports, design and
 * finishing require inspection by the workshop.
 */
export function estimate(model, options, pricing = defaultPricing) {
  const volume = model?.volumeCm3;
  const area = model?.areaCm2;
  if (!Number.isFinite(volume) || volume <= 0 || !Number.isFinite(area) || area <= 0) {
    throw new RangeError("Для расчёта нужна замкнутая модель с положительным объёмом.");
  }
  const infill = bounded(options?.infill, 0, 100, "Заполнение") / 100;
  const quantity = bounded(options?.quantity, 1, 100, "Количество");
  if (!Number.isInteger(quantity)) throw new RangeError("Количество должно быть целым числом.");

  if (!Array.isArray(pricing?.materials) || !pricing.materials.length || pricing.materials.length > 30) {
    throw new RangeError("Проверьте список материалов в настройках.");
  }
  const matches = pricing.materials.filter((entry) => entry?.name === options.material);
  if (matches.length !== 1 || typeof options.material !== "string" || !options.material.trim()) {
    throw new RangeError("Выберите материал из списка.");
  }
  const material = matches[0];
  const density = bounded(material.density, 0.1, 10, "Плотность материала");
  const perGram = bounded(material.perGram, 0, 1000, "Стоимость грамма");
  const flow = bounded(pricing.flow, 0.1, 1000, "Производительность печати");
  const wallCm = bounded(pricing.wall, 0.05, 10, "Толщина стенки") / 10;
  const hourly = bounded(pricing.hourly, 0, 100000, "Стоимость часа");
  const setup = bounded(pricing.setup, 0, 1000000, "Подготовка заказа");
  const minimum = bounded(pricing.minimum, 0, 1000000, "Минимум заказа");

  // Approximate an inset shell by a uniformly shrinking solid. Its initial
  // volume loss is area * thickness, and its core cannot go below zero.
  // The interpolation is exact for a cube and a sphere of uniform wall depth.
  const depthFraction = Math.min(1, area / volume * wallCm / 3);
  const shellFraction = depthFraction * (3 - 3 * depthFraction + depthFraction ** 2);
  const printedVolume = volume * (shellFraction + (1 - shellFraction) * infill) * quantity;
  const massGrams = printedVolume * density;
  const hours = printedVolume / flow;
  const machineCost = hours * hourly;
  const materialCost = massGrams * perGram;
  const subtotal = setup + machineCost + materialCost;
  const total = Math.ceil(Math.max(minimum, subtotal));
  if (!Number.isSafeInteger(total) || !Number.isFinite(hours) || !Number.isFinite(massGrams)) {
    throw new RangeError("Размер модели превышает диапазон расчёта.");
  }
  return { total, massGrams, hours, setup, materialCost, machineCost, minimum, minimumApplied: subtotal < minimum };
}
