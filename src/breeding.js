import { byId, flowers, recipes, sources } from "./catalog.js";
export function lookup(a, b) {
  return recipes.filter(
    ({ parents: [x, y] }) => (a === x && b === y) || (a === y && b === x),
  );
}
export function needs({ parents: [a, b] }) {
  return a === b ? { [a]: 2 } : { [a]: 1, [b]: 1 };
}
export function assess(recipe, free, simultaneous = 1) {
  const requirements = Object.entries(needs(recipe));
  const pairs = Math.min(
    ...requirements.map(([id, n]) => Math.floor((free[id] ?? 0) / n)),
  );
  const missing = requirements
    .map(([id, n]) => ({ id, count: n * simultaneous - (free[id] ?? 0) }))
    .filter((a) => a.count > 0);
  return { pairs, missing };
}
export function summary(inventory, free) {
  const total = flowers.reduce((s, f) => s + (inventory[f.id] || 0), 0);
  const unique = flowers.filter((f) => inventory[f.id] > 0).length;
  const ready = recipes.filter((r) => assess(r, free).pairs > 0);
  const fresh = new Set(
    ready.filter((r) => !inventory[r.result]).map((r) => r.result),
  );
  return { total, unique, ready, fresh, missing: flowers.length - unique };
}
// A parent can be reused after a previous step. Aggregate identical siblings,
// but never multiply a recipe by the number of successive attempts.
export function tree(
  id,
  free,
  prune = false,
  required = 1,
  path = [],
  getSources = sources,
) {
  const node = {
    id,
    required,
    missing: Math.max(0, required - (free[id] ?? 0)),
    routes: [],
  };
  if (path.includes(id)) return { ...node, state: "cycle" };
  const ways = getSources(id);
  if (!node.missing) node.state = "enough";
  else if (byId.get(id)?.isBase) node.state = "missing";
  else if (!ways.length) node.state = "unknown";
  else node.state = ways.some((r) => assess(r, free).pairs) ? "ready" : "steps";
  if (!prune || node.missing) {
    node.routes = ways.map((recipe) => ({
      recipe,
      children: Object.entries(needs(recipe)).map(([key, n]) =>
        tree(key, free, prune, n, [...path, id], getSources),
      ),
    }));
  }
  return node;
}
export function nextSteps(node) {
  if (!node.missing) return [];
  if (node.state === "ready") return [{ ...node, action: "breed" }];
  if (!node.routes.length)
    return [{ ...node, action: node.state === "missing" ? "seed" : "unknown" }];
  return [
    ...new Map(
      node.routes
        .flatMap((route) => route.children.flatMap(nextSteps))
        .map((n) => [n.id, n]),
    ).values(),
  ];
}
