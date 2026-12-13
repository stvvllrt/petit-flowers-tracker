import { byId, groups, colors, rarity } from "./catalog.js";
import { stock, recipeMap } from "./planner.js";
export const KEY = "petit-planet-flower-planner:save",
  BACKUP = KEY + ":backup";
export const defaults = {
  query: "",
  species: "",
  color: "",
  rarity: "",
  status: "",
};
export const empty = () => ({
  version: 2,
  updatedAt: new Date().toISOString(),
  inventory: {},
  activePairs: [],
  goals: [],
  settings: {
    ...defaults,
    section: "garden",
    closed: [],
    mode: "pair",
    a: "",
    b: "",
    target: "",
    prune: false,
    compact: false,
    showRu: true,
  },
});
export const validCount = (n) => Number.isSafeInteger(n) && n >= 0;
const isId = (s) =>
  typeof s === "string" &&
  /^[a-z0-9][a-z0-9_-]{0,255}$/.test(s) &&
  !Object.hasOwn(Object.prototype, s);
const record = (x) => x !== null && typeof x === "object" && !Array.isArray(x);
const uniqueIds = (a) =>
  Array.isArray(a) &&
  a.every((x) => record(x) && isId(x.id)) &&
  new Set(a.map((x) => x.id)).size === a.length;
function check(value, msg = "Неверная структура сохранения.") {
  if (!value) throw Error(msg);
}
export function parseSave(raw) {
  let data;
  try {
    data = JSON.parse(raw);
  } catch {
    throw Error("Повреждённый JSON. Проверьте содержимое файла.");
  }
  check(record(data));
  check([1, 2].includes(data.version), "Версия сохранения не поддерживается.");
  if (data.version === 1) {
    data = {
      ...data,
      version: 2,
      settings: { ...empty().settings, ...data.settings },
      activePairs: data.activePairs?.map((p) => {
        const r = recipeMap.get(p.recipeId);
        return { parents: r?.parents, result: r?.result, watered: null, ...p };
      }),
    };
  }
  const { inventory, activePairs, goals, settings: s } = data;
  check(
    typeof data.updatedAt === "string" &&
      Number.isFinite(Date.parse(data.updatedAt)),
  );
  check(
    record(inventory) &&
      Object.entries(inventory).every(([k, n]) => isId(k) && validCount(n)),
  );
  check(
    uniqueIds(goals) &&
      goals.every((g) => validCount(g.target) && g.target > 0),
  );
  check(
    uniqueIds(activePairs) &&
      activePairs.every((p) => {
        const recipe = recipeMap.get(p.recipeId);
        return (
          isId(p.recipeId) &&
          isId(p.result) &&
          Array.isArray(p.parents) &&
          p.parents.length === 2 &&
          p.parents.every(isId) &&
          (!recipe ||
            (recipe.result === p.result &&
              recipe.parents.join() === p.parents.join())) &&
          (p.watered === null ||
            (typeof p.watered === "string" &&
              /^\d{4}-\d{2}-\d{2}$/.test(p.watered) &&
              Number.isFinite(Date.parse(p.watered)) &&
              new Date(p.watered).toISOString().startsWith(p.watered)))
        );
      }),
  );
  check(
    Object.values(stock(data).free).every(validCount),
    "Резерв превышает количество на базе.",
  );
  check(
    record(s) &&
      ["garden", "breed", "plan"].includes(s.section) &&
      ["pair", "tree", "available"].includes(s.mode),
  );
  check(
    Array.isArray(s.closed) &&
      s.closed.every(isId) &&
      ["prune", "compact", "showRu"].every((k) => typeof s[k] === "boolean"),
  );
  check(
    ["query", "status", "color", "rarity", "species", "a", "b", "target"].every(
      (k) => typeof s[k] === "string",
    ),
  );
  check(["", "owned", "missing", "ready"].includes(s.status));
  for (const key of ["a", "b", "target"]) if (!byId.has(s[key])) s[key] = "";
  if (!groups[s.species]) s.species = "";
  if (!colors.includes(s.color)) s.color = "";
  if (!Object.hasOwn(rarity, s.rarity)) s.rarity = "";
  return data;
}
export function load() {
  let raw = null;
  try {
    raw = localStorage.getItem(KEY);
    return { save: raw === null ? empty() : parseSave(raw), raw };
  } catch (e) {
    return {
      save: empty(),
      raw,
      error:
        raw === null
          ? "Хранилище недоступно. Изменения останутся в этой вкладке."
          : e.message,
    };
  }
}
export function persist(save, previous, backup = false) {
  const current = localStorage.getItem(KEY);
  if (previous !== current)
    throw Error("Сохранение изменилось в другой вкладке. Обновите страницу.");
  if (backup && current !== null) localStorage.setItem(BACKUP, current);
  const raw = JSON.stringify(save);
  localStorage.setItem(KEY, raw);
  return raw;
}
export function download(raw, name) {
  const link = document.createElement("a");
  link.href = URL.createObjectURL(
    new Blob([raw], { type: "application/json" }),
  );
  link.download = name + ".json";
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
}
