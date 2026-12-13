import { test } from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import {
  flowers,
  recipes,
  sources,
  byId,
  groups,
  matches,
  rarity,
} from "../src/catalog.js";
import { tree, summary, assess, lookup, nextSteps } from "../src/breeding.js";
import {
  stock,
  plant,
  water,
  localDate,
  adjust,
  release,
  setGoal,
} from "../src/planner.js";
import {
  empty,
  validCount,
  parseSave,
  load,
  persist,
  KEY,
  BACKUP,
} from "../src/storage.js";
const teal = "lily_teal",
  mauve = "lily_mauve",
  black = "lily_black_velvet",
  starlace = "bellflower_starlace";
const pair = sources(mauve)[0];
const make = (n) => ({ ...empty(), inventory: { [teal]: n } });
test("Справочник и локальные названия", () => {
  assert.equal(flowers.length, 93);
  assert.equal(byId.size, 93);
  assert.equal(Object.keys(groups).length, 14);
  for (const f of flowers) {
    assert.ok(f.name && f.ru && f.kind && f.color && rarity[f.rarity]);
    assert.equal(f.hasRecipe, sources(f.id).length > 0);
    assert.equal(f.isBase, f.method === "seeds");
    assert.equal(f.rarity === "grey", f.isBase);
  }
  assert.equal(flowers.filter((f) => f.method === "unknown").length, 3);
});
test("Каждая расцветка имеет свой WebP", () => {
  const images = flowers.map((f) => {
    const data = readFileSync("public/" + f.image);
    assert.equal(data.toString("ascii", 8, 12), "WEBP");
    return createHash("sha256").update(data).digest("hex");
  });
  assert.equal(new Set(images).size, flowers.length);
});
test("Рецепты ссылаются только на один вид, нет дубликатов и циклов", () => {
  assert.equal(recipes.length, 49);
  assert.equal(
    new Set(recipes.map((r) => byId.get(r.result).species)).size,
    13,
  );
  assert.equal(new Set(recipes.map((r) => r.id)).size, recipes.length);
  assert.equal(
    new Set(recipes.map((r) => [...r.parents].sort().join())).size,
    recipes.length,
  );
  function walk(id, path = []) {
    assert.ok(!path.includes(id));
    for (const r of sources(id)) {
      assert.equal(r.parents.length, 2);
      for (const p of r.parents) {
        assert.equal(byId.get(p).species, byId.get(id).species);
        walk(p, [...path, id]);
      }
    }
  }
  for (const r of recipes) walk(r.result);
});
test("Контрольный набор пар после проверки линий схем 14.12.2026", () => {
  const text = recipes
    .map((r) => [...r.parents].sort().join("+") + "=" + r.result)
    .sort()
    .join("|");
  assert.equal(
    createHash("sha256").update(text).digest("hex"),
    "a418d6ad7e0580a1b4a946f8469eb78e91cd11fabf686926550c7930d98fc6bf",
  );
});
test("Пустой старт", () => {
  const s = empty();
  assert.deepEqual(s.inventory, {});
  assert.deepEqual(summary(s.inventory, stock(s).free), {
    total: 0,
    unique: 0,
    missing: 93,
    fresh: new Set(),
    ready: [],
  });
});
test("Поиск по двум языкам", () => {
  assert.ok(matches(byId.get(teal), "TEal lily"));
  assert.ok(matches(byId.get("lily_yellow"), " Желтая "));
});
test("Проверка количества", () => {
  for (const bad of [-1, 0.5, NaN, Infinity, 1e21, "1", null])
    assert.equal(validCount(bad), false);
  assert.ok(validCount(0) && validCount(123));
});
test("Два разных родителя в любом порядке", () => {
  const [a, b] = ["sunflower_red", "sunflower_yellow"];
  const [r] = lookup(a, b);
  assert.equal(r.result, "sunflower_tangerine");
  assert.deepEqual(lookup(a, b), lookup(b, a));
  assert.equal(assess(r, { [a]: 5, [b]: 8 }).pairs, 5);
  assert.deepEqual(assess(r, { [a]: 5, [b]: 8 }, 6).missing, [
    { id: a, count: 1 },
  ]);
});
test("Одинаковые родители и дефицит", () => {
  for (let i = 0; i < 10; i++)
    assert.equal(assess(pair, { [teal]: i }).pairs, Math.floor(i / 2));
  assert.deepEqual(assess(pair, { [teal]: 1 }).missing, [
    { id: teal, count: 1 },
  ]);
  assert.deepEqual(assess(pair, { [teal]: 3 }, 3).missing, [
    { id: teal, count: 3 },
  ]);
});
test("Неподтверждённые сочетания и виды", () => {
  assert.deepEqual(lookup(teal, "sunflower_red"), []);
  assert.deepEqual(lookup(teal, "lily_white"), []);
  assert.equal(tree("petunia_dawn", {}).state, "unknown");
});
test("Дерево учитывает промежуточный запас и сокращает пройденные этапы", () => {
  const inventory = { [mauve]: 2 };
  const full = tree(black, inventory);
  assert.equal(full.routes[0].children[0].routes[0].children[0].id, teal);
  assert.equal(full.state, "ready");
  assert.equal(
    tree(black, inventory, true).routes[0].children[0].routes.length,
    0,
  );
  const goal = tree(black, { [mauve]: 1, [teal]: 2 }, true, 10);
  assert.equal(goal.state, "steps");
  assert.equal(nextSteps(goal)[0].id, mauve);
  assert.equal(nextSteps(goal)[0].missing, 1);
  assert.equal(nextSteps(goal)[0].routes[0].children[0].required, 2);
});
test("Повторное использование родителя на последовательных этапах", () => {
  const n = tree(
    "winter_adonis_frostwhite",
    { winter_adonis_white: 1, winter_adonis_orange: 1 },
    true,
  );
  assert.deepEqual(
    nextSteps(n).map((x) => x.id),
    ["winter_adonis_cream"],
  );
});
test("Защита рекурсии", () => {
  const t = tree("x", {}, false, 1, [], () => [{ parents: ["x", "x"] }]);
  assert.equal(t.routes[0].children[0].state, "cycle");
});
test("Альтернативные пары не дублируют новую расцветку", () => {
  const inventory = { bellflower_rose_pink: 2, bellflower_sky_blue: 1 };
  assert.equal(tree(starlace, inventory).routes.length, 2);
  assert.equal(summary(inventory, inventory).fresh.size, 1);
  assert.equal(summary(inventory, inventory).ready.length, 2);
  inventory[starlace] = 1;
  assert.equal(summary(inventory, inventory).fresh.size, 0);
});
test("Несколько посадок, завершение и отмена", () => {
  let s = make(5);
  for (const id of ["one", "two"]) s = plant(s, pair, id);
  assert.equal(stock(s).free[teal], 1);
  assert.equal(s.inventory[teal], 5);
  assert.throws(() => plant(s, pair, "three"));
  assert.equal(summary(s.inventory, stock(s).free).ready.length, 0);
  assert.equal(stock(release(s, "two")).free[teal], 3);
  const change = adjust(s, teal, 2);
  assert.equal(change.cancel[0].id, "two");
  assert.equal(stock(change.save).free[teal], 0);
  assert.equal(s.activePairs.length, 2);
});
test("Общий родитель разных целей", () => {
  const s = {
    ...empty(),
    inventory: { bellflower_rose_pink: 2, bellflower_sky_blue: 1 },
  };
  const [a, b] = sources(starlace);
  assert.throws(() => plant(plant(s, a, "first"), b, "second"));
});
test("Локальные сутки и полив", () => {
  const day = localDate(new Date(2026, 11, 31, 23, 59));
  const next = localDate(new Date(2027, 0, 1, 0, 0));
  const s = water(plant(plant(make(4), pair, "a"), pair, "b"), day);
  assert.ok(
    s.activePairs.every((p) => p.watered === day && p.watered !== next),
  );
  assert.equal(water(s, null, "b").activePairs[1].watered, null);
});
test("Изменение и удаление цели без списания", () => {
  let s = setGoal(make(2), mauve, 1);
  s = setGoal(s, mauve, 7);
  assert.deepEqual(s.goals, [{ id: mauve, target: 7 }]);
  assert.deepEqual(setGoal(s, mauve, 0).goals, []);
  assert.equal(s.inventory[teal], 2);
});
test("JSON, миграция и отсутствующие в справочнике ID", () => {
  const s = water(plant(setGoal(make(2), mauve, 1), pair, "a"), "2026-03-01");
  s.inventory.archived_plant = 8;
  assert.deepEqual(parseSave(JSON.stringify(s)), s);
  const old = { ...s, version: 1, settings: {} };
  delete old.activePairs[0].parents;
  assert.deepEqual(parseSave(JSON.stringify(old)).activePairs[0].parents, [
    teal,
    teal,
  ]);
});
test("Повреждения и превышение резерва не проходят валидацию", () => {
  assert.throws(() => parseSave("{"));
  for (const s of [
    null,
    {},
    [],
    make(-3),
    { ...empty(), version: 45 },
    { ...plant(make(2), pair, "p"), inventory: {} },
    { ...empty(), inventory: JSON.parse('{"__proto__":3}') },
    { ...empty(), goals: [{ id: teal, target: 0 }] },
  ]) {
    assert.throws(() => parseSave(JSON.stringify(s)));
  }
});
test("Перезапуск, резервная копия, конфликт вкладок, повреждение и отказ записи", () => {
  const map = new Map();
  Object.defineProperty(globalThis, "localStorage", {
    configurable: true,
    value: {
      getItem: (k) => map.get(k) ?? null,
      setItem: (k, v) => map.set(k, v),
    },
  });
  const s = make(3);
  const raw = persist(s, null);
  assert.deepEqual(load().save, s);
  persist(empty(), raw, true);
  assert.equal(map.get(BACKUP), raw);
  assert.throws(() => persist(s, raw));
  map.set(KEY, "{");
  assert.ok(load().error);
  assert.equal(map.get(KEY), "{");
  globalThis.localStorage.setItem = () => {
    throw Error("quota");
  };
  assert.throws(() => persist(empty(), "{", true));
  assert.equal(map.get(KEY), "{");
});
