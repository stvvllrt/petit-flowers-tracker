import { useState } from "preact/hooks";
import { memo } from "preact/compat";
import {
  Flower2,
  Sprout,
  Palette,
  Gem,
  ListFilter,
  RotateCcw,
  ChevronDown,
  SlidersHorizontal,
  CircleDashed,
  ChevronsDownUp,
  ChevronsUpDown,
  Shuffle,
  X,
} from "lucide-preact";
import { flowers, groups, colors, rarity, matches } from "./catalog";
import { defaults } from "./storage";
import { useApp, Counter, SearchBox, Select, Art, Empty } from "./ui";
function Stats() {
  const {
    stats: { total, unique, fresh, missing },
    settings,
  } = useApp();
  return (
    <section class="summary">
      <div class="stat">
        <Art id="bouquet" />
        <div>
          <span>Всего цветов</span>
          <strong>{total}</strong>
        </div>
      </div>
      <div class="stat progress">
        <i>
          <Sprout />
        </i>
        <div>
          <span>Коллекция</span>
          <strong>
            {unique} <em>/ {flowers.length}</em>
          </strong>
          <progress value={unique} max={flowers.length} />
        </div>
      </div>
      <div class="stat">
        <i>
          <CircleDashed />
        </i>
        <div>
          <span>Не хватает</span>
          <strong>{missing}</strong>
        </div>
      </div>
      <button
        class="stat"
        onClick={() => settings({ section: "breed", mode: "available" })}
      >
        <i>
          <Shuffle />
        </i>
        <div>
          <span>Можно вывести</span>
          <strong>{fresh.size}</strong>
        </div>
      </button>
    </section>
  );
}
function Filters() {
  const { s, settings } = useApp();
  const [open, toggle] = useState(false);
  const bind = (key) => ({ value: s[key], set: (v) => settings({ [key]: v }) });
  const active = Object.keys(defaults).filter(
    (k) => k !== "query" && s[k],
  ).length;
  return (
    <div class={"filters " + (open ? "open" : "")}>
      <SearchBox {...bind("query")} />
      <button
        class={"mobile-filter round " + (active ? "chosen" : "")}
        aria-label="Фильтры"
        aria-expanded={open}
        onClick={() => toggle(!open)}
      >
        {open ? <X size={18} /> : <SlidersHorizontal size={18} />}
        {active || ""}
      </button>
      <Select
        {...bind("species")}
        icon={Flower2}
        label="Все виды"
        items={Object.entries(groups).map(([id, [f]]) => [id, f.kind])}
      />
      <Select
        {...bind("color")}
        icon={Palette}
        label="Все цвета"
        items={colors.map((c) => [c, c])}
      />
      <Select
        {...bind("rarity")}
        icon={Gem}
        label="Редкость"
        items={Object.entries(rarity)}
      />
      <Select
        {...bind("status")}
        icon={ListFilter}
        label="Наличие"
        items={[
          ["owned", "В наличии"],
          ["missing", "Отсутствуют"],
          ["ready", "Можно вывести"],
        ]}
      />
      <button
        class="round reset"
        title="Сбросить фильтры"
        aria-label="Сбросить фильтры"
        onClick={() => settings(defaults)}
      >
        <RotateCcw size={18} />
      </button>
    </div>
  );
}
const Card = memo(function Card({ f, count, ru, show, change, editing }) {
  return (
    <article class={"card " + (count ? "owned" : "")}>
      <button
        class="info"
        onClick={() => show({ type: "detail", id: f.id })}
        aria-label={"Подробнее о " + f.name}
      >
        <div class={"portrait " + f.rarity}>
          <span
            title={rarity[f.rarity]}
            aria-label={rarity[f.rarity]}
            class="stars"
          >
            {Object.keys(rarity)
              .slice(0, Object.keys(rarity).indexOf(f.rarity) + 1)
              .map(() => (
                <svg
                  width="11"
                  height="13"
                  viewBox="0 0 12 14"
                  aria-hidden="true"
                >
                  <path
                    fill="currentColor"
                    d="M6 0Q7 5.7 12 7Q7 8.3 6 14Q5 8.3 0 7Q5 5.7 6 0"
                  />
                </svg>
              ))}
          </span>
          <Art id={f.id} />
        </div>
        <div class="names">
          <b>{f.name}</b>
          {ru && <small>{f.ru}</small>}
        </div>
      </button>
      <Counter
        name={f.name}
        count={count}
        edit={(on) => editing(on ? f.id : "")}
        onChange={(v, draft) => change(f.id, v, draft)}
      />
    </article>
  );
});
export function Garden() {
  const { save, s, settings, stats, show, change } = useApp();
  const [edit, editing] = useState("");
  const owned = (f) => save.inventory[f.id] > 0;
  const visible = (f) =>
    f.id === edit ||
    ((!s.species || f.species === s.species) &&
      (!s.color || f.color === s.color) &&
      (!s.rarity || f.rarity === s.rarity) &&
      matches(f, s.query) &&
      (!s.status ||
        (s.status === "owned"
          ? owned(f)
          : s.status === "missing"
            ? !owned(f)
            : stats.fresh.has(f.id))));
  const sections = Object.entries(groups)
    .map(([slug, all]) => ({ slug, all, list: all.filter(visible) }))
    .filter((a) => a.list.length);
  const closed = s.closed;
  const folded = sections.every((a) => closed.includes(a.slug));
  return (
    <>
      <Stats />
      <Filters />
      {sections.length > 1 && (
        <div class="group-tools">
          <button
            onClick={() =>
              settings({ closed: folded ? [] : sections.map((a) => a.slug) })
            }
          >
            {folded ? (
              <ChevronsUpDown size={15} />
            ) : (
              <ChevronsDownUp size={15} />
            )}
            {folded ? "Развернуть все" : "Свернуть все"}
          </button>
        </div>
      )}
      {!sections.length && (
        <Empty title="Цветы не найдены">
          <button class="light" onClick={() => settings(defaults)}>
            Сбросить фильтры
          </button>
        </Empty>
      )}
      {sections.map(({ slug, all, list }) => {
        const f = all[0],
          hidden = closed.includes(slug);
        return (
          <section class="species" key={slug}>
            <button
              class="band"
              aria-expanded={!hidden}
              onClick={() =>
                settings({
                  closed: hidden
                    ? closed.filter((k) => k !== slug)
                    : [...closed, slug],
                })
              }
            >
              <span class="spec-icon">
                <Art id={f.id} />
              </span>
              <h2>{f.kind}</h2>
              {s.showRu && <span class="ru">{f.kindRu}</span>}
              <strong>
                {all.filter(owned).length} / {all.length}
              </strong>
              <ChevronDown size={20} />
            </button>
            {!hidden && (
              <div class="grid" style={{ "--cols": all.length }}>
                {list.map((f) => (
                  <Card
                    key={f.id}
                    f={f}
                    count={save.inventory[f.id] || 0}
                    ru={s.showRu}
                    show={show}
                    change={change}
                    editing={editing}
                  />
                ))}
              </div>
            )}
          </section>
        );
      })}
    </>
  );
}
