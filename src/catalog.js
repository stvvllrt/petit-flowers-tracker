import flowers from "./data/flowers.json" with { type: "json" };
import recipes from "./data/recipes.json" with { type: "json" };
export { flowers, recipes };
export const byId = new Map(flowers.map((f) => [f.id, f]));
export const groups = Object.groupBy(flowers, (f) => f.species);
export const colors = [...new Set(flowers.map((f) => f.color))].sort();
export const rarity = {
  grey: "Обычная",
  blue: "Необычная",
  purple: "Редкая",
  gold: "Легендарная",
};
export const methods = {
  seeds: "Базовая расцветка. Можно купить семена.",
  breeding: "Выводится скрещиванием.",
  unknown: "Рецепт неизвестен. Подтверждённых пар пока нет.",
};
export const sources = (id) => recipes.filter((r) => r.result === id);
export const uses = (id) => recipes.filter((r) => r.parents.includes(id));
export const normalize = (s) => s.trim().toLowerCase().replaceAll("ё", "е");
export function matches(f, query) {
  return [f.name, f.ru, f.kind, f.kindRu].some((s) =>
    normalize(s).includes(normalize(query)),
  );
}
