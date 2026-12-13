import { useState, useRef } from "preact/hooks";
import { Download, Upload, Undo2, Trash2 } from "lucide-preact";
import { useApp, Modal } from "./ui";
import { empty, parseSave, BACKUP, download } from "./storage";
import { localDate, stock } from "./planner";
import { summary } from "./breeding";
import { byId } from "./catalog";
export function Settings() {
  const { save, s, settings, close, commit, notify, broken } = useApp();
  const [preview, set] = useState(null);
  const [error, warn] = useState("");
  const input = useRef();
  function read(raw) {
    try {
      const next = parseSave(raw);
      const stats = summary(next.inventory, stock(next).free);
      const unknown = Object.keys(next.inventory).filter((id) => !byId.has(id));
      set({ next, stats, unknown });
      warn("");
    } catch (e) {
      warn(e.message);
    }
  }
  function confirm() {
    if (commit(preview.next, true)) {
      close();
      notify(preview.reset ? "Коллекция сброшена" : "Сохранение восстановлено");
    } else
      warn(
        "Не удалось записать данные. Проверьте доступ к хранилищу и свободное место.",
      );
  }
  return (
    <Modal
      title={
        preview
          ? preview.reset
            ? "Сброс коллекции"
            : "Импорт сохранения"
          : "Настройки"
      }
    >
      {preview ? (
        <>
          <p>
            {preview.reset
              ? "Обнулить коллекцию, удалить цели и активные посадки?"
              : "Заменить текущие данные выбранным сохранением?"}
          </p>
          {!preview.reset && (
            <div class="preview">
              Всего цветов — {preview.stats.total}
              <br />
              Разновидностей — {preview.stats.unique}
              <br />
              Целей — {preview.next.goals.length}
              <br />
              Посадок — {preview.next.activePairs.length}
              {!!preview.unknown.length && (
                <p>
                  Вне справочника — {preview.unknown.length}. Данные сохранятся.
                </p>
              )}
            </div>
          )}
          <p>
            Перед заменой текущие данные будут записаны в локальную резервную
            копию.
          </p>
          <div class="buttons">
            <button
              class="light"
              onClick={() => {
                set(null);
                warn("");
              }}
            >
              Отмена
            </button>
            <button class="primary" onClick={confirm}>
              {preview.reset ? "Подтвердить сброс" : "Заменить данные"}
            </button>
          </div>
        </>
      ) : (
        <>
          <h3>Отображение</h3>
          {[
            ["showRu", "Русские названия в коллекции"],
            ["compact", "Компактные карточки"],
          ].map(([key, title]) => (
            <label class="check">
              <input
                type="checkbox"
                checked={s[key]}
                onChange={() => settings({ [key]: !s[key] })}
              />
              {title}
            </label>
          ))}
          <h3>Сохранение</h3>
          <p>
            Прогресс хранится только в этом браузере. Для переноса на другое
            устройство экспортируйте JSON и импортируйте его там. Автоматической
            синхронизации между устройствами нет.
          </p>
          {broken !== null && (
            <button
              class="light"
              onClick={() => download(broken, "petit-planet-damaged")}
            >
              Скачать исходные данные
            </button>
          )}
          <input
            ref={input}
            hidden
            type="file"
            accept=".json,application/json"
            onChange={async (e) => {
              const file = e.currentTarget.files[0];
              if (!file) return;
              e.currentTarget.value = "";
              try {
                read(await file.text());
              } catch {
                warn("Не удалось прочитать файл.");
              }
            }}
          />
          <div class="file-actions">
            <button
              class="light"
              onClick={() =>
                download(
                  JSON.stringify(save, null, 2),
                  "petit-planet-save-" + localDate(),
                )
              }
            >
              <Download size={17} />
              Экспорт сохранения
            </button>
            <button class="light" onClick={() => input.current.click()}>
              <Upload size={17} />
              Импорт сохранения
            </button>
            <button
              class="light"
              onClick={() => {
                try {
                  const raw = localStorage.getItem(BACKUP);
                  if (raw === null) warn("Пока нет резервной копии.");
                  else read(raw);
                } catch {
                  warn("Нет доступа к хранилищу.");
                }
              }}
            >
              <Undo2 size={17} />
              Восстановить копию
            </button>
            <button
              class="light danger"
              onClick={() => {
                warn("");
                set({ next: { ...empty(), settings: s }, reset: true });
              }}
            >
              <Trash2 size={17} />
              Сбросить коллекцию
            </button>
          </div>
          <small>
            Последнее изменение ·{" "}
            {new Date(save.updatedAt).toLocaleString("ru-RU")}
          </small>
        </>
      )}
      {error && (
        <p role="alert" class="danger">
          {error}
        </p>
      )}
    </Modal>
  );
}
