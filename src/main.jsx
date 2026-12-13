import { render } from "preact";
import { useState, useRef, useEffect, useCallback } from "preact/hooks";
import {
  Settings as Gear,
  Flower2,
  Shuffle,
  NotebookTabs,
  CircleHelp,
} from "lucide-preact";
import { Context, Modal, Picker, Art } from "./ui";
import { Garden } from "./Garden";
import { Breed, Detail } from "./Breed";
import { Plan, GoalEditor } from "./Plan";
import { Settings } from "./Settings";
import { byId, rarity } from "./catalog";
import { summary } from "./breeding";
import { stock, adjust } from "./planner";
import { load, persist, KEY, validCount, download } from "./storage";
import "@fontsource-variable/nunito";
import "./style.css";

const tabs = [
  ["garden", "Мои цветы", Flower2],
  ["breed", "Скрещивание", Shuffle],
  ["plan", "Планировщик", NotebookTabs],
];
function App() {
  const [initial] = useState(load);
  const [save, setSave] = useState(initial.save);
  const [error, setError] = useState(initial.error);
  const [broken, setBroken] = useState(initial.error ? initial.raw : null);
  const [modal, show] = useState(null);
  const [toast, setToast] = useState("");
  const current = useRef(initial.save),
    raw = useRef(initial.raw),
    timer = useRef();
  const s = save.settings;
  const { free, reserved } = stock(save);
  const stats = summary(save.inventory, free);
  const notify = (msg) => {
    clearTimeout(timer.current);
    setToast(msg);
    timer.current = setTimeout(() => setToast(""), 2400);
  };
  const close = () => show(null);
  useEffect(() => {
    function sync(e) {
      if (e.key !== KEY && e.key !== null) return;
      const incoming = load();
      raw.current = incoming.raw;
      setError(incoming.error);
      setBroken(incoming.error ? incoming.raw : null);
      if (!incoming.error) {
        current.current = incoming.save;
        setSave(incoming.save);
        close();
      }
    }
    window.addEventListener("storage", sync);
    return () => window.removeEventListener("storage", sync);
  }, []);
  const commit = useCallback(
    (next, backup = false) => {
      next = { ...next, updatedAt: new Date().toISOString() };
      if (broken === null || backup) {
        try {
          raw.current = persist(next, raw.current, backup);
          setBroken(null);
          setError("");
        } catch (e) {
          setError("Не удалось сохранить изменения. " + e.message);
          if (backup) return false;
        }
      }
      current.current = next;
      setSave(next);
      return true;
    },
    [broken],
  );
  function settings(patch) {
    const old = current.current;
    commit({ ...old, settings: { ...old.settings, ...patch } });
    if (patch.section) window.scrollTo(0, 0);
  }
  const change = useCallback(
    (id, n, draft = false) => {
      if (!validCount(n)) return;
      const result = adjust(current.current, id, n);
      if (!result.cancel.length) commit(result.save);
      else if (!draft) show({ type: "adjust", ...result });
    },
    [commit],
  );
  const goal = (id, minimum = 1) => show({ type: "goal", id, minimum });
  const increment = (id) => {
    const n = (current.current.inventory[id] || 0) + 1;
    if (!validCount(n)) return notify("Достигнут предел счётчика");
    change(id, n);
    notify((byId.get(id)?.name || id) + " +1");
  };
  const goTree = (id) => {
    settings({ section: "breed", mode: "tree", target: id });
    close();
  };
  return (
    <Context.Provider
      value={{
        save,
        s,
        free,
        reserved,
        stats,
        settings,
        commit,
        show,
        close,
        change,
        goal,
        increment,
        goTree,
        notify,
        broken,
      }}
    >
      <header>
        <div class="wrap bar">
          <button class="logo" onClick={() => settings({ section: "garden" })}>
            <Art id="planet" />
            <span>
              Petit Planet<small>Flower Planner</small>
            </span>
          </button>
          <nav>
            {tabs.map(([key, title, Icon]) => (
              <button
                aria-current={key === s.section ? "page" : undefined}
                onClick={() => settings({ section: key })}
              >
                <Icon size={20} />
                {title}
                {key === "plan" && !!save.goals.length && (
                  <sup>{save.goals.length}</sup>
                )}
              </button>
            ))}
          </nav>
          <div class="tools">
            <button
              class="round"
              title="Справка"
              aria-label="Справка"
              onClick={() => show({ type: "help" })}
            >
              <CircleHelp size={21} />
            </button>
            <button
              class="round"
              title="Настройки"
              aria-label="Настройки"
              onClick={() => show({ type: "settings" })}
            >
              <Gear size={21} />
            </button>
          </div>
        </div>
      </header>
      <main class={"wrap " + (s.compact ? "compact" : "")}>
        {error && (
          <div class="panel danger" role="alert">
            {error}{" "}
            {broken !== null && (
              <>
                Автосохранение остановлено до импорта или сброса.{" "}
                <button
                  class="link"
                  onClick={() => download(broken, "petit-planet-damaged")}
                >
                  Скачать исходные данные
                </button>
              </>
            )}{" "}
            <button class="link" onClick={() => show({ type: "settings" })}>
              Настройки
            </button>
          </div>
        )}
        {s.section === "garden" ? (
          <Garden />
        ) : s.section === "breed" ? (
          <Breed />
        ) : (
          <Plan />
        )}
      </main>
      <footer>
        Petit Planet Flower Planner · Фан-проект ·{" "}
        <a
          href="https://gameta.gg/petit-planet/flowers/"
          target="_blank"
          rel="noreferrer"
        >
          Gameta
        </a>
      </footer>
      {modal?.type === "detail" && <Detail key={modal.id} id={modal.id} />}
      {modal?.type === "settings" && <Settings />}
      {modal?.type === "goal" && (
        <GoalEditor id={modal.id} minimum={modal.minimum} />
      )}
      {modal?.type === "pick" && <Picker {...modal} />}
      {modal?.type === "adjust" && (
        <Modal title="Освободить цветы?">
          <p>Для нового количества нужно отменить посадки</p>
          {modal.cancel.map((p) => (
            <p>{p.parents.map((id) => byId.get(id)?.name || id).join(" + ")}</p>
          ))}
          <div class="buttons">
            <button class="light" onClick={close}>
              Оставить как есть
            </button>
            <button
              class="primary"
              onClick={() => {
                commit(modal.save);
                close();
              }}
            >
              Отменить посадки
            </button>
          </div>
        </Modal>
      )}
      {modal?.type === "help" && (
        <Modal title="Как пользоваться">
          <p>
            Укажите количество цветов кнопками или введите число. Нажмите на
            изображение, чтобы посмотреть рецепты и добавить цель.
          </p>
          <h3>Редкость</h3>
          <div class="buttons">
            {Object.entries(rarity).map(([k, v]) => (
              <span class={"legend " + k}>{v}</span>
            ))}
          </div>
          <p>
            В разделе «Скрещивание» выберите пару или желаемый цветок. «Можно
            вывести» учитывает свободных родителей. В сводке коллекции указаны
            только новые расцветки.
          </p>
          <p>
            В планировщике отмечайте посадки и полив. Когда появится цветок,
            нажмите «Получено +1». Родители останутся на базе.
          </p>
          <p>
            Источники —{" "}
            <a
              href="https://gameta.gg/petit-planet/flowers/"
              target="_blank"
              rel="noreferrer"
            >
              каталог
            </a>{" "}
            и{" "}
            <a
              href="https://gameta.gg/petit-planet/flowers/breeding/"
              target="_blank"
              rel="noreferrer"
            >
              схемы Gameta
            </a>
            . Иллюстрации созданы специально для планировщика. Права на игру
            принадлежат её правообладателям.
          </p>
        </Modal>
      )}
      {toast && (
        <div class="toast" role="status">
          {toast}
        </div>
      )}
    </Context.Provider>
  );
}
render(<App />, document.querySelector("#app"));
