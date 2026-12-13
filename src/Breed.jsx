import {
  Plus,
  ArrowRight,
  ChevronDown,
  GitFork,
  ArrowLeftRight,
  RotateCcw,
} from "lucide-preact";
import { useApp, Tile, Art, Actions, Empty, Modal } from "./ui";
import { byId, sources, uses, rarity, methods } from "./catalog";
import { assess, lookup, tree } from "./breeding";
export function PairInfo({ r }) {
  const { free } = useApp();
  const { pairs, missing } = assess(r, free);
  return pairs ? (
    <span class="ok">Родителей хватает · независимых пар {pairs}</span>
  ) : (
    <span class="warn">
      Не хватает{" "}
      {missing.map((x) => byId.get(x.id).name + " × " + x.count).join(", ")}
    </span>
  );
}
export function Parents({ r }) {
  return (
    <div class="formula">
      <Tile small id={r.parents[0]} />
      <Plus size={16} />
      <Tile small id={r.parents[1]} />
    </div>
  );
}
export function Detail({ id }) {
  const { save, show, goal, goTree } = useApp();
  const f = byId.get(id);
  const results = [...new Set(uses(id).map((r) => r.result))];
  return (
    <Modal title={f.name}>
      <div class="detail">
        <span class={"disc big " + f.rarity}>
          <Art id={id} />
        </span>
        <div>
          <h3>{f.ru}</h3>
          {f.kind} · {f.color}
          <br />
          {rarity[f.rarity]} · На базе {save.inventory[id] || 0}
        </div>
      </div>
      <h3>Как получить</h3>
      <p>{methods[f.method]}</p>
      {sources(id).map((r) => (
        <div class="parents">
          <Parents r={r} />
          <PairInfo r={r} />
        </div>
      ))}
      <h3>Используется для выведения</h3>
      {results.length ? (
        <div class="buttons">
          {results.map((k) => (
            <button
              class="light"
              onClick={() => show({ type: "detail", id: k })}
            >
              <Art id={k} />
              {byId.get(k).name}
            </button>
          ))}
        </div>
      ) : (
        <p>Нет известных комбинаций</p>
      )}
      <div class="buttons end">
        <button class="primary" onClick={() => goal(id)}>
          <Plus size={16} />В планировщик
        </button>
        {!!sources(id).length && (
          <button class="light" onClick={() => goTree(id)}>
            <GitFork size={16} />
            Дерево
          </button>
        )}
      </div>
    </Modal>
  );
}
function Choice({ field, label }) {
  const { s, settings, show, close } = useApp();
  const click = () =>
    show({
      type: "pick",
      title: label,
      onPick: (id) => {
        settings({ [field]: id });
        close();
      },
    });
  return s[field] ? (
    <Tile id={s[field]} click={click}>
      <span class="link">Изменить</span>
    </Tile>
  ) : (
    <button class="choice" onClick={click}>
      <span class="disc">
        <Plus />
      </span>
      {label}
    </button>
  );
}
function Calculator() {
  const {
    s: { a, b },
    settings,
    save,
  } = useApp();
  const ways = lookup(a, b);
  return (
    <section class="panel center">
      <div class="formula big-formula">
        <Choice field="a" label="Родитель А" />
        <Plus />
        <Choice field="b" label="Родитель Б" />
        <ArrowRight />
        <div>
          {ways.length ? (
            ways.map((r) => (
              <Tile id={r.result}>
                <span>{rarity[byId.get(r.result).rarity]}</span>
              </Tile>
            ))
          ) : (
            <div class="choice">
              <span class="disc">?</span>Результат
            </div>
          )}
        </div>
      </div>
      <div class="buttons center">
        <button
          class="light"
          disabled={!a && !b}
          onClick={() => settings({ a: b, b: a })}
        >
          <ArrowLeftRight size={16} />
          Поменять
        </button>
        <button
          class="light"
          disabled={!a && !b}
          onClick={() => settings({ a: "", b: "" })}
        >
          <RotateCcw size={16} />
          Сбросить
        </button>
      </div>
      {a && b && !ways.length && (
        <p>
          {byId.get(a).species !== byId.get(b).species
            ? "Нужны цветы одного вида. "
            : ""}
          Нет известного рецепта для этой пары.
        </p>
      )}
      {ways.map((r) => (
        <div class="outcome">
          <h3>
            {byId.get(r.result).name} ·{" "}
            {save.inventory[r.result] ? "В коллекции" : "Новая расцветка"}
          </h3>
          <PairInfo r={r} />
          <Actions id={r.result} receive />
        </div>
      ))}
    </section>
  );
}
const states = {
  cycle: "Цикл",
  enough: "Есть",
  ready: "Можно вывести",
  missing: "Нет",
  unknown: "Рецепт неизвестен",
  steps: "Поэтапно",
};
function weight(node) {
  return Math.max(
    1,
    ...node.routes.map((r) =>
      r.children.reduce((sum, c) => sum + weight(c), 0),
    ),
  );
}
function Branch({ node }) {
  return (
    <div class="branch" style={{ "--weight": weight(node) }}>
      {node.routes.map(({ children }, i) => (
        <div class="arm">
          {node.routes.length > 1 && <b>Способ {i + 1}</b>}
          <div class="siblings">
            {children.map((n) => (
              <Branch node={n} />
            ))}
          </div>
        </div>
      ))}
      <Tile small branch id={node.id}>
        <span class={"tag " + node.state}>
          {states[node.state]}
          {node.required > 1 ? " · нужно " + node.required : ""}
        </span>
        {node.missing > 0 && <small>Ещё ×{node.missing}</small>}
      </Tile>
    </div>
  );
}
function Tree() {
  const { s, free, settings, save, show, close } = useApp();
  const f = byId.get(s.target);
  if (!f)
    return (
      <section class="panel center">
        <Choice field="target" label="Выбрать цветок" />
      </section>
    );
  const node = tree(f.id, free, s.prune);
  return (
    <section class="panel center">
      <div class="buttons center">
        <button
          class="light"
          onClick={() =>
            show({
              type: "pick",
              title: "Выбрать цветок",
              onPick: (target) => {
                settings({ target });
                close();
              },
            })
          }
        >
          {f.name}
          <ChevronDown size={16} />
        </button>
        <label class="check">
          <input
            type="checkbox"
            checked={s.prune}
            onChange={() => settings({ prune: !s.prune })}
          />
          С учётом коллекции
        </label>
      </div>
      <p>
        {s.prune ? "Только недостающие этапы" : "Полное дерево получения"} ·{" "}
        {methods[f.method]}
      </p>
      {node.routes.length ? (
        node.routes.map(({ recipe }, i) => (
          <div class="route">
            {node.routes.length > 1 && <h3>Способ {i + 1}</h3>}
            <PairInfo r={recipe} />
            <Branch node={{ ...node, routes: [node.routes[i]] }} />
          </div>
        ))
      ) : (
        <Branch node={node} />
      )}
      {s.prune && save.inventory[f.id] > 0 && !node.missing && (
        <p>Цветок уже есть. Снимите отметку, чтобы увидеть все этапы.</p>
      )}
      <Actions id={f.id} />
    </section>
  );
}
function Available() {
  const { stats, save } = useApp();
  if (!stats.ready.length)
    return (
      <Empty title="Нет свободных пар" art="water">
        <p>
          Укажите количество родительских цветов в коллекции или освободите их в
          планировщике.
        </p>
      </Empty>
    );
  return [false, true].map((owned) => {
    const list = stats.ready.filter(
      (r) => !!save.inventory[r.result] === owned,
    );
    return list.length ? (
      <section class="panel">
        <h2>{owned ? "Уже в коллекции" : "Новые для коллекции"}</h2>
        {list.map((r) => (
          <div class="recipe">
            <div class="formula">
              <Tile small id={r.parents[0]} />
              <Plus size={16} />
              <Tile small id={r.parents[1]} />
              <ArrowRight size={18} />
              <Tile small id={r.result} />
            </div>
            <div>
              <PairInfo r={r} />
              <Actions id={r.result} receive />
            </div>
          </div>
        ))}
      </section>
    ) : null;
  });
}
export function Breed() {
  const { s, settings, stats } = useApp();
  return (
    <>
      <div class="tabs">
        {[
          ["pair", "Что получится?"],
          ["tree", "Как получить?"],
          ["available", "Можно вывести · " + stats.ready.length],
        ].map(([key, title]) => (
          <button
            class={key === s.mode ? "active" : ""}
            onClick={() => settings({ mode: key })}
          >
            {title}
          </button>
        ))}
      </div>
      {s.mode === "pair" ? (
        <Calculator />
      ) : s.mode === "tree" ? (
        <Tree />
      ) : (
        <Available />
      )}
      <details class="panel">
        <summary>Как работает скрещивание</summary>
        <p>
          Посадите рядом два цветка одного вида, оставьте свободное место рядом
          с парой и поливайте каждый день. Дополнительный полив гостями или
          соседями повышает шанс. Проверяйте новые ростки на следующий день.
          Результат не гарантирован, точные сроки и вероятность неизвестны.
        </p>
        <p>
          Число пар рассчитано для каждого рецепта отдельно, без повторного
          использования занятых цветов. Одну пару можно использовать повторно на
          следующих этапах. После нескольких сборов редкий цветок может
          вернуться к обычной расцветке своего вида.
        </p>
      </details>
    </>
  );
}
