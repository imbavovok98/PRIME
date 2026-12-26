import { useState, type FormEvent } from "react";
import {
  ArrowRight,
  ShieldCheck,
  FileUp,
  Download,
  Settings2,
  Smartphone,
  Sun,
  Moon,
  Monitor,
  TriangleAlert,
} from "lucide-react";
import {
  type State,
  type Profile,
  profileSchema,
  equipment,
  week,
  day,
  parse,
  csv,
} from "./model";
import { initial, template, energy, latest } from "./engine";
import { useApp, Num, Field, Days, download, fileData, Brand } from "./ui";
const defaults: Partial<Profile> = {
  activity: 1.2,
  deficit: 0,
  cal: 0,
  protein: 100,
  water: 2000,
  coffee: 2,
  cutoff: "14:00",
  sleep: 8,
  wake: "07:00",
  start: "09:00",
  lunch: "13:00",
  end: "18:00",
  bed: "22:30",
  shortDay: -1,
  shortEnd: "16:00",
  work: [0, 1, 2, 3, 4],
  gear: [],
  office: true,
  noFloor: true,
  plate: 0,
};
type Replace = (s: State | null) => Promise<boolean>;
export function Load({
  replace,
  preset,
}: {
  replace: Replace;
  preset?: (p: Partial<Profile>) => void;
}) {
  const [backup, set] = useState<State>(),
    [error, fail] = useState(false);
  return (
    <div className="stack">
      <label className="upload">
        <FileUp />
        {preset ? "Загрузить настройки или копию" : "Восстановить из JSON"}
        <input
          type="file"
          accept=".json,application/json"
          onChange={async (e) => {
            const f = e.target.files?.[0];
            e.target.value = "";
            if (!f) return;
            fail(false);
            set(undefined);
            try {
              const raw = await fileData(f);
              if (
                preset &&
                raw &&
                typeof raw === "object" &&
                "primeSetup" in raw
              ) {
                const partial = raw.primeSetup as Partial<Profile>;
                const p = profileSchema.parse({
                  ...defaults,
                  ...partial,
                  sex: partial.sex ?? "m",
                });
                preset({ ...p, sex: partial.sex });
              } else set(parse(raw));
            } catch {
              fail(true);
            }
          }}
        />
      </label>
      {error && (
        <p role="alert">
          Файл повреждён, слишком большой или имеет неподдерживаемую версию.
        </p>
      )}
      {backup && (
        <div className="notice stack">
          <b>Резервная копия · v{backup.version}</b>
          <span>
            Приёмов пищи — {backup.meals.length}, тренировок —{" "}
            {backup.sessions.length}, записей — {backup.logs.length}.
          </span>
          <span>Текущие данные будут полностью заменены.</span>
          <button
            type="button"
            onClick={() => {
              if (confirm("Заменить все данные на этом устройстве?"))
                void replace(backup);
            }}
          >
            Восстановить копию
          </button>
          <button type="button" onClick={() => set(undefined)}>
            Отмена
          </button>
        </div>
      )}
    </div>
  );
}
export function Setup({ state, replace }: { state?: State; replace: Replace }) {
  const app = useApp();
  const [v, set] = useState<Partial<Profile>>(
      state?.profile.values ?? defaults,
    ),
    [step, next] = useState(0),
    [err, error] = useState(""),
    [loaded, loadedSet] = useState(false);
  function change<K extends keyof Profile>(k: K, value: Profile[K]) {
    set((old) => ({ ...old, [k]: value }));
    error("");
  }
  function num(
    k: keyof Profile,
    label: string,
    min: number,
    max: number,
    step = 0.1,
    placeholder = "—",
  ) {
    return (
      <Num
        key={k}
        label={label}
        min={min}
        max={max}
        step={step}
        placeholder={placeholder}
        value={String(v[k] ?? "")}
        onChange={(e) =>
          set({
            ...v,
            [k]: e.target.value === "" ? undefined : +e.target.value,
          })
        }
      />
    );
  }
  function time(k: keyof Profile, label: string) {
    return (
      <Field
        key={k}
        type="time"
        label={label}
        value={String(v[k])}
        onChange={(e) => change(k, e.target.value)}
      />
    );
  }
  async function submit(e: FormEvent) {
    e.preventDefault();
    if (step === 0) {
      next(1);
      const el = e.currentTarget;
      requestAnimationFrame(() => el.scrollIntoView({ block: "start" }));
      return;
    }
    const result = profileSchema.safeParse(v);
    if (!result.success) {
      error(
        result.error.issues[0].code === "custom"
          ? result.error.issues[0].message
          : "Проверьте значения полей",
      );
      return;
    }
    const p = result.data;
    if (!state) {
      await replace(initial(p, "system"));
      return;
    }
    const changed =
      JSON.stringify(
        template(p).map((x) => [x.kind, x.start, x.end, x.days]),
      ) !==
      JSON.stringify(
        template(state.profile.values).map((x) => [
          x.kind,
          x.start,
          x.end,
          x.days,
        ]),
      );
    const rebuild =
      changed &&
      confirm(
        "Обновить автоматические события по новым часам? Ваши события и отметки сохранятся. Отмена оставит расписание без изменений.",
      );
    if (
      await app.save((s) => {
        s.profile.values = p;
        s.profile.updated = Date.now();
        if (rebuild) {
          const old = s.schedule.events;
          s.schedule.events = [
            ...old.filter((x) => !x.auto),
            ...template(p).map((t) => {
              const i = old.findIndex(
                (x) =>
                  x.auto &&
                  x.kind === t.kind &&
                  x.days.join() === t.days.join(),
              );
              if (i >= 0) {
                const x = old.splice(i, 1)[0];
                t.id = x.id;
                t.created = x.created;
              }
              return t;
            }),
          ];
          s.schedule.updated = Date.now();
        }
      }, "Профиль обновлён")
    )
      app.close();
  }
  const form = (
    <form className="stack setup" onSubmit={submit}>
      <div className="row">
        <small>ШАГ 0{step + 1} / 02</small>
        <div className="steps">
          <i />
          <i className={step ? "" : "dim"} />
        </div>
      </div>
      {!step ? (
        <>
          <div>
            <h1>{state ? "Ваш профиль" : "Начнём с вас"}</h1>
            <p>Эти данные нужны для расчёта целей и нагрузки.</p>
          </div>
          <div>
            <label>Пол для расчёта калорий</label>
            <div className="seg">
              {(["m", "f"] as const).map((k, i) => (
                <label key={k}>
                  <input
                    type="radio"
                    name="sex"
                    required
                    checked={v.sex === k}
                    onChange={() => change("sex", k)}
                  />
                  {i ? "Женский" : "Мужской"}
                </label>
              ))}
            </div>
          </div>
          <div className="grid">
            {num("age", "Возраст, лет", 18, 110, 1)}
            {num("height", "Рост, см", 100, 250)}
            {num("weight", "Исходный вес, кг", 30, 500)}
            {num("target", "Цель, кг", 30, 500)}
          </div>
          <label>
            Уровень активности
            <select
              value={v.activity ?? ""}
              onChange={(e) => change("activity", +e.target.value)}
            >
              {[
                [1.2, "Сидячая работа"],
                [1.375, "Лёгкая активность"],
                [1.55, "Средняя активность"],
                [1.725, "Высокая активность"],
                [1.9, "Очень высокая"],
                ...(![1.2, 1.375, 1.55, 1.725, 1.9].includes(v.activity!)
                  ? [[v.activity, "Свой коэффициент"]]
                  : []),
              ].map(([n, name]) => (
                <option key={n} value={n}>
                  {name} · {n}
                </option>
              ))}
            </select>
          </label>
        </>
      ) : (
        <>
          <div>
            <h1>Ваш ритм</h1>
            <p>План на день можно изменить в любой момент.</p>
          </div>
          <div className="grid">
            {time("wake", "Подъём")}
            {time("bed", "Отбой")}
            {time("start", "Начало работы")}
            {time("end", "Конец нагрузки и работы")}
            {time("lunch", "Обед")}
            <label>
              Короткий день
              <select
                value={v.shortDay}
                onChange={(e) => change("shortDay", +e.target.value)}
              >
                <option value="-1">Нет</option>
                {week.map((d, i) => (
                  <option value={i} key={d}>
                    {d}
                  </option>
                ))}
              </select>
            </label>
            {v.shortDay !== -1 && time("shortEnd", "Конец короткого дня")}
          </div>
          <div>
            <label>Рабочие дни</label>
            <Days value={v.work!} set={(d) => change("work", d)} />
          </div>
          <div>
            <label>Оборудование</label>
            <div className="wrap">
              {equipment.map((g) => (
                <button
                  type="button"
                  key={g}
                  aria-pressed={v.gear!.includes(g)}
                  onClick={() =>
                    change(
                      "gear",
                      v.gear!.includes(g)
                        ? v.gear!.filter((a) => a !== g)
                        : [...v.gear!, g],
                    )
                  }
                >
                  {g}
                </button>
              ))}
            </div>
          </div>
          {v.gear?.includes("Блин") && num("plate", "Вес блина, кг", 0, 200)}
          <label className="inline">
            <input
              type="checkbox"
              checked={v.office}
              onChange={(e) => change("office", e.target.checked)}
            />
            Тренировки в кабинете
          </label>
          <label className="inline">
            <input
              type="checkbox"
              checked={v.noFloor}
              onChange={(e) => change("noFloor", e.target.checked)}
            />
            Без упражнений на полу
          </label>
          <details
            open={!!state}
            onInvalidCapture={(e) => (e.currentTarget.open = true)}
          >
            <summary>Питание, вода и сон</summary>
            <div className="grid">
              {num("activity", "Коэффициент", 1, 2.5, 0.001)}
              {num("deficit", "Дефицит, %", 0, 30)}
              {num("cal", "Ккал (0 — авто)", 0, 10000, 1)}
              {num("protein", "Белок, г", 1, 500)}
              {num("water", "Вода, мл", 100, 10000)}
              {num("coffee", "Кофе, чашек", 0, 20)}
              {time("cutoff", "Кофе до")}
              {num("sleep", "Сон, ч", 1, 16)}
            </div>
          </details>
          {profileSchema.safeParse(v).success && (
            <Target p={v as Profile} kg={state && latest(state)} />
          )}
        </>
      )}
      {err && <p role="alert">{err}</p>}
      <div className="inline">
        {step === 1 && (
          <button
            type="button"
            onClick={(e) => {
              const el = e.currentTarget.form;
              next(0);
              requestAnimationFrame(() =>
                el?.scrollIntoView({ block: "start" }),
              );
            }}
          >
            Назад
          </button>
        )}
        <button className="primary grow">
          {!step ? "Продолжить" : state ? "Сохранить" : "Открыть PRIME"}
          <ArrowRight />
        </button>
      </div>
      {!state && !step && (
        <>
          <Load
            replace={replace}
            preset={(p) => {
              set(p);
              loadedSet(true);
            }}
          />
          {loaded && <p>Проверьте параметры и укажите пол для расчёта.</p>}
        </>
      )}
    </form>
  );
  return state ? (
    form
  ) : (
    <main className="onboard">
      <div className="poster">
        <Brand />
        <div className="slogan">
          Каждый день
          <br />
          <em>в своём ритме.</em>
        </div>
        <div className="privacy">
          <ShieldCheck />
          Данные остаются на устройстве
        </div>
      </div>
      <div className="paper">{form}</div>
    </main>
  );
}
export function Target({ p, kg }: { p: Profile; kg?: number }) {
  const e = energy(p, kg);
  return (
    <div>
      <p>
        Поддержание ≈ {e.maintenance} ккал · Цель {e.target} ккал
      </p>
      {e.warning && (
        <p role="alert">
          <TriangleAlert /> Цель может быть слишком низкой. Избегайте резких
          ограничений и обсудите её со специалистом.
        </p>
      )}
    </div>
  );
}
export function ProfilePage() {
  const { s, save, open, replace } = useApp(),
    p = s.profile.values;
  return (
    <div className="columns">
      <div className="stack">
        <section>
          <div className="row">
            <h2>Параметры</h2>
            <button onClick={() => open(<Setup state={s} replace={replace} />)}>
              <Settings2 />
              Изменить
            </button>
          </div>
          <p>
            {p.age} лет · {p.height} см · {latest(s)} кг → {p.target} кг
          </p>
          <Target p={p} kg={latest(s)} />
          <p>Миффлин — Сан Жеор × {p.activity}. Ориентир для взрослых.</p>
          <p>{p.gear.join(" · ") || "Собственный вес"}</p>
        </section>
        <section>
          <h2>Оформление</h2>
          <div className="wrap">
            {(["system", "light", "dark"] as const).map((t, i) => {
              const Icon = [Monitor, Sun, Moon][i];
              return (
                <button
                  key={t}
                  aria-pressed={s.settings.theme === t}
                  onClick={() =>
                    save((d) => {
                      d.settings.theme = t;
                      d.settings.updated = Date.now();
                    })
                  }
                >
                  <Icon />
                  {["Система", "Светлая", "Тёмная"][i]}
                </button>
              );
            })}
          </div>
        </section>
        <section>
          <h2>
            <Smartphone /> Установка PRIME
          </h2>
          <p>
            iPhone и iPad — в Safari нажмите «Поделиться» → «На экран Домой». На
            Android в меню Chrome выберите «Установить приложение» или «Добавить
            на главный экран».
          </p>
          <p>
            Откройте установленное приложение с интернетом один раз. Для
            обновления закройте все окна PRIME и откройте снова.
          </p>
        </section>
      </div>
      <section>
        <h2>Ваши данные</h2>
        <p>
          Всё хранится в этом браузере. Очистка данных сайта может удалить
          дневник. Сохраняйте копии в безопасном месте. Файлы не зашифрованы.
        </p>
        <div className="stack">
          <button
            onClick={() =>
              download("prime-" + day() + ".json", JSON.stringify(s))
            }
          >
            <Download />
            Полная копия JSON
          </button>
          <button onClick={() => download("prime-" + day() + ".csv", csv(s))}>
            <Download />
            Журналы CSV
          </button>
          <Load replace={replace} />
          <button
            className="danger"
            onClick={() => {
              if (
                confirm(
                  "Удалить профиль и все журналы без возможности отмены?",
                ) &&
                prompt("Для удаления введите PRIME") === "PRIME"
              )
                void replace(null);
            }}
          >
            Удалить все данные
          </button>
        </div>
      </section>
    </div>
  );
}
