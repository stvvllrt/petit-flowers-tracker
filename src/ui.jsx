import { createContext } from "preact";
import { useContext, useRef, useEffect, useState } from "preact/hooks";
import {
  Plus,
  Minus,
  X,
  Search,
  ChevronDown,
  Check,
  Flower2,
} from "lucide-preact";
import { flowers, byId, rarity, matches } from "./catalog";
import { validCount } from "./storage";
export const Context = createContext();
export const useApp = () => useContext(Context);
export function Art({ id, cls = "" }) {
  const f = byId.get(id);
  const [failed, fail] = useState(false);
  return failed ? (
    <Flower2 class={cls} />
  ) : (
    <img
      class={cls}
      src={
        globalThis.plannerImages?.[id] ??
        "./" + (f?.image || "flowers/" + id + ".webp")
      }
      onError={() => fail(true)}
      alt={f?.name || ""}
      draggable={false}
    />
  );
}
export function Select({ value, set, icon: Icon, label, items }) {
  return (
    <label class={"select " + (value ? "chosen" : "")}>
      <Icon size={18} />
      <select
        aria-label={label}
        value={value}
        onChange={(e) => set(e.currentTarget.value)}
      >
        <option value="">{label}</option>
        {items.map(([id, text]) => (
          <option key={id} value={id}>
            {text}
          </option>
        ))}
      </select>
      <ChevronDown size={16} />
    </label>
  );
}
export function SearchBox({ value, set, autofocus = false }) {
  return (
    <label class="search">
      <Search size={20} />
      <input
        autoFocus={autofocus}
        aria-label="Поиск цветов"
        placeholder="Найти цветок…"
        value={value}
        onInput={(e) => set(e.currentTarget.value)}
      />
      {value && (
        <button aria-label="Очистить поиск" onClick={() => set("")}>
          <X size={17} />
        </button>
      )}
    </label>
  );
}
export function Counter({ name, count, onChange, min = 0, edit }) {
  const [draft, setDraft] = useState(null);
  const parse = (value) =>
    /^\d+$/.test(value) && validCount(Number(value)) && Number(value) >= min;
  return (
    <div class="counter">
      <button
        disabled={count <= min}
        aria-label={"Уменьшить " + name}
        onClick={() => onChange(count - 1)}
      >
        <Minus size={17} />
      </button>
      <input
        aria-label={"Количество " + name}
        inputMode="numeric"
        pattern="[0-9]*"
        value={draft ?? count}
        onFocus={(e) => {
          e.currentTarget.select();
          edit?.(true);
        }}
        onInput={(e) => {
          const val = e.currentTarget.value;
          if (!val || parse(val)) {
            setDraft(val);
            if (val) onChange(Number(val), true);
          } else e.currentTarget.value = draft ?? count;
        }}
        onKeyDown={(e) => {
          if (e.key === "Enter") e.currentTarget.blur();
        }}
        onBlur={() => {
          if (draft === "") onChange(min);
          else if (draft !== null && Number(draft) !== count)
            onChange(Number(draft));
          setDraft(null);
          edit?.(false);
        }}
      />
      <button
        disabled={!validCount(count + 1)}
        aria-label={"Увеличить " + name}
        onClick={() => onChange(count + 1)}
      >
        <Plus size={17} />
      </button>
    </div>
  );
}
export function Tile({ id, children, click, small = false, branch = false }) {
  const { save, show, free } = useApp();
  const f = byId.get(id);
  if (!f) return <span>{id}</span>;
  const count = save.inventory[id] || 0;
  return (
    <button
      class={"tile " + (small ? "small" : "")}
      onClick={click || (() => show({ type: "detail", id }))}
    >
      <span class={"disc " + f.rarity} title={rarity[f.rarity]}>
        <Art id={id} />
      </span>
      <b title={f.name}>{branch ? f.color : f.name}</b>
      <small>
        На базе {count}
        {free[id] !== undefined &&
          count !== free[id] &&
          " · свободно " + free[id]}
      </small>
      {children}
    </button>
  );
}
export function Modal({ title, children, wide = false }) {
  const { close } = useApp();
  const ref = useRef();
  useEffect(() => {
    const d = ref.current;
    d.showModal();
    return () => d.close();
  }, []);
  return (
    <dialog
      ref={ref}
      aria-label={title}
      class={wide ? "wide" : ""}
      onCancel={close}
      onClick={(e) => {
        if (e.target === ref.current) close();
      }}
    >
      <div class="dialog-body">
        <div class="row heading">
          <h2>{title}</h2>
          <button class="round" aria-label="Закрыть" onClick={close}>
            <X size={20} />
          </button>
        </div>
        {children}
      </div>
    </dialog>
  );
}
export function Picker({ title, onPick }) {
  const [q, set] = useState("");
  const { save } = useApp();
  const list = flowers.filter((f) => matches(f, q));
  return (
    <Modal title={title} wide>
      <SearchBox value={q} set={set} autofocus />
      <div class="picks">
        {list.map((f) => (
          <button key={f.id} onClick={() => onPick(f.id)}>
            <span class={"disc " + f.rarity}>
              <Art id={f.id} />
            </span>
            <span>
              <b>{f.name}</b>
              <small>{f.ru}</small>
            </span>
            <strong>×{save.inventory[f.id] || 0}</strong>
          </button>
        ))}
        {!list.length && <p>Цветов не найдено</p>}
      </div>
    </Modal>
  );
}
export function Actions({ id, receive = false }) {
  const { goal, increment, save } = useApp();
  return (
    <div class="buttons">
      <button class="primary" onClick={() => goal(id)}>
        <Plus size={17} />
        {save.goals.some((g) => g.id === id)
          ? "Изменить цель"
          : "В планировщик"}
      </button>
      {receive && (
        <button class="light" onClick={() => increment(id)}>
          <Check size={17} />
          Получено +1
        </button>
      )}
    </div>
  );
}
export function Empty({ title, children, art = "bouquet" }) {
  return (
    <div class="empty">
      <Art id={art} />
      <h3>{title}</h3>
      {children}
    </div>
  );
}
