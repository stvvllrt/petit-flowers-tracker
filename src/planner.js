import { recipes } from "./catalog.js";
import { assess, needs } from "./breeding.js";
export const recipeMap = new Map(recipes.map((r) => [r.id, r]));
export function localDate(d = new Date()) {
  return [
    d.getFullYear(),
    String(d.getMonth() + 1).padStart(2, "0"),
    String(d.getDate()).padStart(2, "0"),
  ].join("-");
}
export function stock({ inventory, activePairs }) {
  const free = { ...inventory },
    reserved = {};
  for (const pair of activePairs) {
    for (const [id, n] of Object.entries(needs(pair))) {
      free[id] = (free[id] || 0) - n;
      reserved[id] = (reserved[id] || 0) + n;
    }
  }
  return { free, reserved };
}
export function plant(save, recipe, uid) {
  if (!assess(recipe, stock(save).free).pairs)
    throw Error("Недостаточно свободных цветов");
  return {
    ...save,
    activePairs: [
      ...save.activePairs,
      {
        id: uid,
        recipeId: recipe.id,
        parents: recipe.parents,
        result: recipe.result,
        watered: null,
      },
    ],
  };
}
export function release(save, id) {
  return { ...save, activePairs: save.activePairs.filter((p) => p.id !== id) };
}
export function water(save, date, id) {
  return {
    ...save,
    activePairs: save.activePairs.map((p) =>
      !id || p.id === id ? { ...p, watered: date } : p,
    ),
  };
}
export function adjust(save, id, count) {
  let deficit = (stock(save).reserved[id] || 0) - count;
  const cancel = [];
  // Prefer releasing the most recently planted pairs.
  for (const p of [...save.activePairs].reverse()) {
    if (deficit <= 0) break;
    if (p.parents.includes(id)) {
      cancel.push(p);
      deficit -= needs(p)[id];
    }
  }
  const activePairs = save.activePairs.filter((p) => !cancel.includes(p));
  return {
    cancel,
    save: {
      ...save,
      activePairs,
      inventory: { ...save.inventory, [id]: count },
    },
  };
}
export function setGoal(save, id, target) {
  const goals = save.goals.filter((g) => g.id !== id);
  if (target) goals.push({ id, target });
  return { ...save, goals };
}
