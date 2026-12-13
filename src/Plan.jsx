import { useState, useEffect } from "preact/hooks";
import {
  Droplets,
  Plus,
  Check,
  Trash2,
  Pencil,
  Sprout,
  GitFork,
} from "lucide-preact";
import { useApp, Tile, Counter, Modal, Empty } from "./ui";
import { byId, sources, methods } from "./catalog";
import { assess, tree, nextSteps } from "./breeding";
import { setGoal, plant, water, localDate, release } from "./planner";
import { PairInfo, Parents } from "./Breed";
export function GoalEditor({ id, minimum = 1 }) {
  const { save, commit, close, notify } = useApp();
  const old = save.goals.find((g) => g.id === id);
  const [count, set] = useState(
    Math.max(
      old?.target || 0,
      minimum,
      old
        ? 0
        : Math.min(Number.MAX_SAFE_INTEGER, (save.inventory[id] || 0) + 1),
    ),
  );
  return (
    <Modal title={old ? "Изменить цель" : "Добавить цель"}>
      <div class="center">
        <Tile id={id} click={() => {}} />
        <p>Итоговое количество на базе</p>
        <Counter
          name={byId.get(id).name}
          count={count}
          min={1}
          onChange={set}
        />
        <div class="buttons end">
          <button
            class="primary"
            onClick={() => {
              commit(setGoal(save, id, count));
              close();
              notify("Цель сохранена в планировщике");
            }}
          >
            {old ? "Сохранить" : "Добавить цель"}
          </button>
        </div>
      </div>
    </Modal>
  );
}
function Goal({ g }) {
  const { save, free, goal, commit, increment, goTree } = useApp();
  const { id, target } = g;
  const f = byId.get(id);
  const count = save.inventory[id] || 0;
  const remaining = Math.max(0, target - count);
  const node = tree(id, free, true, target);
  const steps = nextSteps(node);
  const planted = save.activePairs.filter((p) => p.result === id).length;
  const status = !remaining
    ? "Цель достигнута"
    : planted
      ? "Посажено · " + planted
      : node.state === "ready"
        ? "Можно скрещивать"
        : node.state === "missing"
          ? "Купить семена"
          : node.state === "unknown"
            ? "Рецепт неизвестен"
            : steps.some((s) => s.action === "breed")
              ? "Требуется промежуточное скрещивание"
              : "Не хватает родителей";
  return (
    <section class="panel goal">
      <div class="row">
        <strong class="status">{status}</strong>
        <div class="buttons">
          {f && (
            <button
              class="round"
              aria-label="Изменить цель"
              onClick={() => goal(id)}
            >
              <Pencil size={16} />
            </button>
          )}
          <button
            class="round"
            aria-label="Удалить цель"
            onClick={() => commit(setGoal(save, id, 0))}
          >
            <Trash2 size={16} />
          </button>
        </div>
      </div>
      <div class="goal-body">
        <div class="center">
          <Tile id={id} />
          <h3>
            {count} / {target} · осталось {remaining}
          </h3>
          <progress max={target} value={Math.min(target, count)} />
          <div class="buttons center">
            <button class="primary" disabled={!f} onClick={() => increment(id)}>
              <Check size={17} />
              Получено +1
            </button>
            {f?.hasRecipe && (
              <button class="light" onClick={() => goTree(id)}>
                <GitFork size={16} />
                Дерево
              </button>
            )}
          </div>
        </div>
        <div class="routes">
          {!f?.hasRecipe && (
            <p>
              {f ? methods[f.method] : "Вид отсутствует в текущем справочнике"}
            </p>
          )}
          {sources(id).map((r) => (
            <div class="parents">
              <Parents r={r} />
              <PairInfo r={r} />
              <button
                class="light"
                disabled={!assess(r, free).pairs}
                onClick={() => commit(plant(save, r, crypto.randomUUID()))}
              >
                <Sprout size={16} />
                Пара посажена
              </button>
            </div>
          ))}
          {!!remaining &&
            f?.hasRecipe &&
            steps
              .filter((step) => step.id !== id)
              .map((step) => (
                <button
                  class="link"
                  onClick={() => goal(step.id, step.required)}
                >
                  {step.action === "breed" ? "Сначала вывести" : "Нужны семена"}{" "}
                  · {byId.get(step.id).name} × {step.missing} <Plus size={14} />
                </button>
              ))}
        </div>
      </div>
    </section>
  );
}
function useToday() {
  const [day, set] = useState(localDate());
  useEffect(() => {
    let timer;
    function refresh() {
      clearTimeout(timer);
      const now = new Date();
      set(localDate(now));
      timer = setTimeout(
        refresh,
        new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1) -
          now +
          100,
      );
    }
    refresh();
    window.addEventListener("focus", refresh);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      clearTimeout(timer);
      window.removeEventListener("focus", refresh);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, []);
  return day;
}
export function Plan() {
  const { save, show, goal, commit, increment } = useApp();
  const { goals, activePairs } = save;
  const today = useToday();
  const add = () =>
    show({ type: "pick", title: "Выберите цель", onPick: goal });
  return (
    <>
      {!!activePairs.length && (
        <section class="panel">
          <div class="row">
            <h2>Посадки · {activePairs.length}</h2>
            <button
              class="primary"
              disabled={activePairs.every((p) => p.watered === today)}
              onClick={() => commit(water(save, localDate()))}
            >
              <Droplets size={18} />
              Полить все
            </button>
          </div>
          {activePairs.map((p) => (
            <div class="plant" key={p.id}>
              <div>
                <b>{byId.get(p.result)?.name || p.result}</b>
                <small>
                  {p.parents.map((id) => byId.get(id)?.name || id).join(" + ")}
                </small>
              </div>
              <div class="buttons">
                <button
                  class="light"
                  onClick={() =>
                    commit(
                      water(
                        save,
                        p.watered === today ? null : localDate(),
                        p.id,
                      ),
                    )
                  }
                >
                  <Droplets size={16} />
                  {p.watered === today ? "Сегодня полито" : "Полить"}
                </button>
                <button class="light" onClick={() => increment(p.result)}>
                  Получено +1
                </button>
                <button
                  class="primary"
                  onClick={() => commit(release(save, p.id))}
                >
                  Завершить
                </button>
                <button
                  class="link"
                  onClick={() => commit(release(save, p.id))}
                >
                  Отменить
                </button>
              </div>
            </div>
          ))}
          <small>
            Завершение и отмена освобождают пару. Отмечайте полученные цветы
            отдельно.
          </small>
        </section>
      )}
      <div class="row title">
        <h2>Мои цели · {goals.length}</h2>
        <button class="primary" onClick={add}>
          <Plus size={18} />
          Добавить цель
        </button>
      </div>
      {!goals.length ? (
        <Empty title="Какой цветок вы хотите вырастить?" art="water">
          <p>Выберите расцветку и укажите, сколько цветов нужно собрать.</p>
          <button class="light" onClick={add}>
            Выбрать цветок
          </button>
        </Empty>
      ) : (
        goals.map((g) => <Goal key={g.id} g={g} />)
      )}
    </>
  );
}
