import { useState } from "react";
import {
  Plus,
  Trash2,
  Pencil,
  ChevronLeft,
  ChevronRight,
  CalendarDays,
  Sunrise,
  Coffee,
  BriefcaseBusiness,
  Utensils,
  Footprints,
  Dumbbell,
  Moon,
  Sunset,
  HeartPulse,
  Scale,
  Droplets,
  BedDouble,
  ArrowUpRight,
  Zap,
  Clock3,
  Check,
  Flame,
  ListChecks,
} from "lucide-react";
import {
  type EventItem,
  type State,
  type LogKind,
  day,
  now,
  shift,
  showDate,
  fmt,
  kinds,
  units,
  scales,
  stamp,
  minutes,
  clock,
} from "./model";
import {
  mark,
  schedule,
  overlaps,
  energy,
  latest,
  journal,
  advice,
  readiness,
  warning,
} from "./engine";
import { Field, Num, Days, Tick, Bar, useApp } from "./ui";
import { MealEditor } from "./Nutrition";
const eventIcons = [
  Sunrise,
  Coffee,
  BriefcaseBusiness,
  Utensils,
  Footprints,
  Dumbbell,
  Utensils,
  Sunset,
  Moon,
  CalendarDays,
];
export function EventForm({ item, date }: { item?: EventItem; date: string }) {
  const { s, save, close } = useApp();
  const [e, set] = useState<EventItem>(
    () =>
      item ?? {
        ...stamp(),
        kind: "Своё событие",
        name: "",
        days: [],
        date,
        start: "12:00",
        end: "12:15",
        auto: false,
      },
  );
  const [move, toggle] = useState(false);
  const conflicts = s.schedule.events.filter((a) => overlaps(e, a));
  const p = s.profile.values;
  const late = ["Прогулка", "Тренировка"].includes(e.kind) && e.end > p.end;
  const valid =
    e.start < e.end && !!(e.date || e.days.length) && !!e.name.trim();
  return (
    <>
      <h2>{item ? "Изменить событие" : "Новое событие"}</h2>
      <form
        className="stack"
        onSubmit={async (ev) => {
          ev.preventDefault();
          if (!valid) return;
          if (
            await save((d) => {
              const x = { ...e, auto: false, updated: Date.now() };
              if (move && item) {
                mark(d, item, date, "move");
                d.schedule.events.push({ ...x, ...stamp(), from: date });
              } else if (item)
                Object.assign(
                  d.schedule.events.find((a) => a.id === item.id)!,
                  x,
                );
              else d.schedule.events.push(x);
              d.schedule.updated = Date.now();
            }, "План сохранён")
          )
            close();
        }}
      >
        {item && (
          <label className="inline">
            <input
              type="checkbox"
              checked={move}
              onChange={() => {
                set(move ? item : { ...item, date, days: [] });
                toggle(!move);
              }}
            />
            Перенести только {showDate(date)}
          </label>
        )}
        <label>
          Тип
          <select
            value={e.kind}
            onChange={(ev) => {
              const kind = ev.target.value as EventItem["kind"];
              set({ ...e, kind, name: kind });
            }}
          >
            {kinds.map((k) => (
              <option key={k}>{k}</option>
            ))}
          </select>
        </label>
        <Field
          label="Название"
          maxLength={70}
          value={e.name}
          onChange={(ev) => set({ ...e, name: ev.target.value })}
        />
        <div className="grid">
          <Field
            label="Начало"
            type="time"
            value={e.start}
            onChange={(ev) => set({ ...e, start: ev.target.value })}
          />
          <Field
            label="Конец"
            type="time"
            value={e.end}
            onChange={(ev) => set({ ...e, end: ev.target.value })}
          />
        </div>
        {!move && (
          <label className="inline">
            <input
              type="checkbox"
              checked={!e.date}
              onChange={() =>
                set(
                  e.date
                    ? { ...e, date: undefined, days: [...p.work] }
                    : { ...e, date, days: [] },
                )
              }
            />
            Повторять по дням недели
          </label>
        )}
        {e.date !== undefined ? (
          <Field
            label="Дата"
            type="date"
            value={e.date}
            onChange={(ev) => set({ ...e, date: ev.target.value })}
          />
        ) : (
          <>
            <div className="wrap">
              <button type="button" onClick={() => set({ ...e, days: p.work })}>
                Рабочие
              </button>
              <button
                type="button"
                onClick={() =>
                  set({
                    ...e,
                    days: [0, 1, 2, 3, 4, 5, 6].filter(
                      (n) => !p.work.includes(n),
                    ),
                  })
                }
              >
                Выходные
              </button>
            </div>
            <Days value={e.days} set={(days) => set({ ...e, days })} />
          </>
        )}
        {e.end <= e.start && (
          <p role="alert">Конец должен быть позже начала.</p>
        )}
        {late && (
          <p role="alert">
            Позже вашего предела нагрузки ({p.end}). Выберите другое время.
          </p>
        )}
        {conflicts.length > 0 && (
          <p className="notice">
            Пересечение —{" "}
            {conflicts.map((c) => c.name + " " + c.start).join(", ")}
          </p>
        )}
        <button className="primary" disabled={!valid || late}>
          {move ? "Перенести" : "Сохранить"}
        </button>
        {item && !move && (
          <button
            type="button"
            className="danger"
            onClick={async () => {
              if (
                confirm(
                  "Удалить событие со всеми повторами? История отметок сохранится.",
                ) &&
                (await save((d) => {
                  d.schedule.events = d.schedule.events.filter(
                    (a) => a.id !== item.id,
                  );
                  d.schedule.updated = Date.now();
                }))
              )
                close();
            }}
          >
            Удалить событие
          </button>
        )}
      </form>
    </>
  );
}
function Planner() {
  const { s, save, open } = useApp();
  const [selected, set] = useState<string>();
  const date = selected ?? day(),
    events = schedule(s, date);
  const done = events.filter((e) => e.state === "done").length;
  return (
    <section>
      <div className="row">
        <h2>
          <CalendarDays />
          План дня
        </h2>
        <button
          className="icon"
          aria-label="Добавить событие"
          onClick={() => open(<EventForm date={date} />)}
        >
          <Plus />
        </button>
      </div>
      <div className="row calendar">
        <button
          className="icon"
          aria-label="Вчера"
          onClick={() => set(shift(date, -1))}
        >
          <ChevronLeft />
        </button>
        <button onClick={() => set(undefined)}>
          {date === day() ? "Сегодня" : showDate(date)} · {done} из{" "}
          {events.length}
        </button>
        <button
          className="icon"
          aria-label="Завтра"
          onClick={() => set(shift(date, 1))}
        >
          <ChevronRight />
        </button>
      </div>
      {!events.length && <p>На этот день событий нет.</p>}
      {events.map((e) => {
        const Icon = eventIcons[kinds.indexOf(e.kind)];
        return (
          <div key={e.id} className={"line " + (e.state ? "muted" : "")}>
            <Tick
              label={"Выполнено — " + e.name}
              on={e.state === "done"}
              click={() =>
                save((d) =>
                  mark(d, e, date, e.state === "done" ? undefined : "done"),
                )
              }
            />
            <button
              className="plain grow event"
              onClick={() => open(<EventForm date={date} item={e} />)}
            >
              <Icon />
              <span>
                {e.name}
                <small>
                  {e.start} – {e.end}
                  {e.from ? " · с " + showDate(e.from) : ""}
                </small>
              </span>
            </button>
            <button
              className="link"
              onClick={() =>
                save((d) => mark(d, e, date, e.state ? undefined : "skip"))
              }
            >
              {e.state === "skip" ? "Вернуть" : e.state ? "Снять" : "Пропуск"}
            </button>
          </div>
        );
      })}
      {[
        ...s.marks.filter(
          (m) => m.date === date && !events.some((e) => e.id === m.event),
        ),
      ].map((m) => (
        <p key={m.id}>
          {m.start} · {m.name} —{" "}
          {m.state === "move"
            ? "перенос"
            : m.state === "done"
              ? "выполнено"
              : "пропуск"}
        </p>
      ))}
    </section>
  );
}
export function record(
  d: State,
  kind: LogKind,
  amount: number,
  date = day(),
  time = now(),
) {
  const old =
    ["Вес", "Сон"].includes(kind) &&
    d.logs.find((l) => l.kind === kind && l.date === date);
  if (old) Object.assign(old, { amount, time, updated: Date.now() });
  else d.logs.push({ ...stamp(), kind, amount, time, date });
}
export function LogForm({ kind, initialDate=day() }: { kind: LogKind; initialDate?:string }) {
  const { s, save, close } = useApp(),
    [date, set] = useState(initialDate);
  const list = s.logs.filter((l) => l.kind === kind && l.date === date);
  const value = (
    {
      Вода: 250,
      Кофе: 1,
      Сон: list[0]?.amount,
      Вес: list[0]?.amount,
      Прогулка: 20,
    } as Partial<Record<LogKind, number>>
  )[kind];
  return (
    <>
      <h2>{kind}</h2>
      <form
        className="stack"
        onSubmit={async (e) => {
          e.preventDefault();
          const f = new FormData(e.currentTarget);
          if (
            await save(
              (d) => record(d, kind, +f.get("n")!, date, String(f.get("time"))),
              "Запись сохранена",
            )
          )
            close();
        }}
      >
        <Field
          label="Дата"
          type="date"
          max={day()}
          value={date}
          onChange={(e) => set(e.target.value)}
        />
        <div className="grid">
          <Num
            key={date}
            label={kind + ", " + units[kind]}
            name="n"
            min={kind === "Вес" ? 30 : 0.1}
            max={
              (
                {
                  Сон: 24,
                  Вес: 500,
                  Вода: 20000,
                  Кофе: 30,
                  Прогулка: 1440,
                  Рука: 200,
                } as Partial<Record<LogKind, number>>
              )[kind] ?? 400
            }
            defaultValue={value}
          />
          <Field label="Время" type="time" name="time" defaultValue={now()} />
        </div>
        <button className="primary">Сохранить</button>
      </form>
      {list.map((l) => (
        <div key={l.id} className="row">
          {l.time} · {fmt(l.amount)} {units[l.kind]}
          <button
            aria-label="Удалить запись"
            onClick={() =>
              save((d) => {
                d.logs = d.logs.filter((a) => a.id !== l.id);
              })
            }
          >
            <Trash2 />
          </button>
        </div>
      ))}
    </>
  );
}
export function Recovery() {
  const { s, save, close } = useApp();
  const j = journal(s, day());
  const [r, set] = useState(
    j.recovery ?? {
      ...stamp(),
      date: day(),
      quality: 3,
      energy: 3,
      mood: 3,
      stress: 3,
      soreness: 3,
      alarm: false,
    },
  );
  return (
    <>
      <h2>Как вы сегодня?</h2>
      <form
        className="stack"
        onSubmit={async (e) => {
          e.preventDefault();
          const sleep = Number(new FormData(e.currentTarget).get("sleep"));
          if (
            await save((d) => {
              record(d, "Сон", sleep, r.date);
              d.recovery = [
                ...d.recovery.filter((a) => a.date !== r.date),
                { ...r, updated: Date.now() },
              ];
            }, "Опрос сохранён")
          )
            close();
        }}
      >
        <Num
          name="sleep"
          label="Сон, часов"
          min={0.1}
          max={24}
          defaultValue={j.total("Сон") || undefined}
        />
        <p>
          1 — минимум, 5 — максимум. Оценка ориентировочная и не является
          медицинским измерением.
        </p>
        {(Object.keys(scales) as (keyof typeof scales)[]).map((k) => (
          <div key={k}>
            <label>{scales[k]}</label>
            <div className="days">
              {[1, 2, 3, 4, 5].map((n) => (
                <button
                  type="button"
                  key={n}
                  aria-pressed={r[k] === n}
                  onClick={() => set({ ...r, [k]: n })}
                >
                  {n}
                </button>
              ))}
            </div>
          </div>
        ))}
        <label className="inline">
          <input
            type="checkbox"
            checked={r.alarm}
            onChange={() => set({ ...r, alarm: !r.alarm })}
          />
          Острая боль, головокружение или другие тревожные симптомы
        </label>
        {r.alarm && <p role="alert">{warning}</p>}
        <button className="primary">Сохранить</button>
      </form>
    </>
  );
}
function Habits({coffee=false,date=day()}:{coffee?:boolean;date?:string}) {
  const { s, save } = useApp(),
    habits = s.habits.filter((h) => !h.archived && /кофе/i.test(h.name)===coffee);
  function edit(h?: (typeof habits)[number]) {
    const name = prompt("Название привычки", h?.name)?.trim();
    if (!name || name.length > 100 || s.habits.some((a) => !a.archived&&a.name === name))
      return;
    void save((d) => {
      if (h)
        Object.assign(
          d.habits.find((a) => a.id === h.id)!,
          { name, updated: Date.now() },
        );
      else d.habits.push({ ...stamp(), name, archived: false });
    });
  }
  return (
    <section>
      <div className="row">
        <h2>
          <ListChecks />
          {coffee?"Привычки · кофе":"Привычки"}
        </h2>
        <button
          className="icon"
          aria-label={coffee?"Добавить привычку про кофе":"Новая привычка"}
          onClick={() => edit()}
        >
          <Plus />
        </button>
      </div>
      {habits.map((h) => {
        const c = s.checks.find((a) => a.habit === h.id && a.date === date);
        return (
          <div key={h.id} className="line">
            <Tick
              label={h.name}
              on={!!c}
              click={() =>
                save((d) => {
                  if (
                    d.checks.some((a) => a.habit === h.id && a.date === date)
                  )
                    d.checks = d.checks.filter(
                      (a) => a.habit !== h.id || a.date !== date,
                    );
                  else d.checks.push({ ...stamp(), habit: h.id, date });
                })
              }
            />
            <span className="grow">{h.name}</span>
            <button
              aria-label={"Изменить " + h.name}
              className="plain"
              onClick={() => edit(h)}
            >
              <Pencil />
            </button>
            <button
              className="plain"
              aria-label={"Скрыть " + h.name}
              onClick={() => {
                if (confirm("Убрать привычку из списка?"))
                  void save((d) =>
                    Object.assign(
                      d.habits.find((a) => a.id === h.id)!,
                      { archived: true, updated: Date.now() },
                    ),
                  );
              }}
            >
              <Trash2 />
            </button>
          </div>
        );
      })}
    </section>
  );
}
export function CoffeePanel({date}:{date:string}){
  const {s,save,open}=useApp();
  const p=s.profile.values,j=journal(s,date),total=j.total("Кофе");
  const delta=minutes(p.cutoff)-minutes(now());
  const late=j.logs.some(l=>l.kind==="Кофе"&&l.time>p.cutoff);
  return <>
    <section className="coffeePanel stack">
      <div className="row">
        <h2><Coffee/>Кофе · {fmt(total)} / {p.coffee}</h2>
        <button aria-label="Записи кофе" onClick={()=>open(<LogForm kind="Кофе" initialDate={date}/>)}>Журнал</button>
      </div>
      {p.coffee>0&&<Bar n={total} max={p.coffee}/>}
      <small>Ориентир до {p.cutoff} · {total>p.coffee?"Выше цели":late?"Есть поздняя запись":date===day()&&delta>=0&&delta<=60?"Осталось "+delta+" мин.":"Осталось чашек "+fmt(p.coffee-total)}</small>
      {date===day()&&<button onClick={()=>save(d=>record(d,"Кофе",1,date),"+1 чашка кофе")}><Plus/>Кофе +1</button>}
    </section>
    <Habits coffee date={date}/>
  </>;
}
export function Dashboard() {
  const { s, open, go, save } = useApp(),
    p = s.profile.values,
    date = day(),
    j = journal(s, date),
    events = schedule(s, date),
    next = events.find((e) => !e.state && e.end > now()),
    done = events.filter((e) => e.state === "done").length,
    r = readiness(s);
  const active = s.sessions.some((w) => !w.finished);
  const actions = [
    ["Питание", Utensils, () => open(<MealEditor />)],
    [
      "Вода",
      Droplets,
      () => save((d) => record(d, "Вода", 250), "+250 мл воды"),
    ],
    ["Вес", Scale, () => open(<LogForm kind="Вес" />)],
    ["Прогулка", Footprints, () => open(<LogForm kind="Прогулка" />)],
    ["Тренировка", Dumbbell, () => go("Тренировки")],
    ["Самочувствие", HeartPulse, () => open(<Recovery />)],
  ] as const;
  const metrics = [
    ["Калории", Flame, Math.round(j.kcal), energy(p, latest(s)).target, "ккал"],
    ["Белок", Utensils, Math.round(j.protein), p.protein, "г"],
    ["Вода", Droplets, j.total("Вода"), p.water, "мл"],
    ["Сон", BedDouble, j.total("Сон"), p.sleep, "ч"],
  ] as const;
  return (
    <div className="stack">
      <div className="lead">
        <div className="hero">
          <small>
            <Clock3 />
            {active
              ? "В ПРОЦЕССЕ"
              : next
                ? next.start <= now()
                  ? "СЕЙЧАС"
                  : "ДАЛЬШЕ В ПЛАНЕ"
                : "ПЛАН ДНЯ"}
          </small>
          <h2>{active ? "Тренировка" : (next?.name ?? "Свободное время")}</h2>
          <span>
            {active
              ? "Подходы сохранены"
              : next
                ? next.start +
                  " – " +
                  next.end +
                  " · " +
                  (minutes(next.end) - minutes(next.start)) +
                  " мин"
                : "На сегодня больше нет событий"}
          </span>
          {active || next?.kind === "Тренировка" ? (
            <button className="primary" onClick={() => go("Тренировки")}>
              {active ? "Продолжить" : "К тренировке"}
              <ArrowUpRight />
            </button>
          ) : next ? (
            <button
              className="primary"
              onClick={() => save((d) => mark(d, next, date, "done"))}
            >
              <Check />
              Выполнено
            </button>
          ) : (
            <button
              className="primary"
              onClick={() => open(<EventForm date={date} />)}
            >
              <Plus />
              Событие
            </button>
          )}
        </div>
        <section className="status">
          <div className="row">
            <h2>Итоги дня</h2>
            <b>
              {done} / {events.length}
            </b>
          </div>
          <Bar n={done} max={events.length} />
          <button className="line plain" onClick={() => open(<Recovery />)}>
            <HeartPulse />
            {j.recovery || r.rank ? r.title : "Оценить самочувствие"}
            <ChevronRight />
          </button>
          <button className="line plain" onClick={() => go("Тренировки")}>
            <Dumbbell />
            {events.some((e) => e.kind === "Тренировка")
              ? "Тренировки · " +
                j.sessions.length +
                " из " +
                events.filter((e) => e.kind === "Тренировка").length
              : j.sessions.length
                ? "Тренировок · " + j.sessions.length
                : "День без тренировки"}
            <ChevronRight />
          </button>
        </section>
      </div>
      <div className="quick">
        {actions.map(([label, Icon, click]) => (
          <button key={label} onClick={click}>
            <Icon />
            {label}
            {label === "Вода" ? " +250 мл" : ""}
          </button>
        ))}
      </div>
      <div className="metrics">
        {metrics.map(([name, Icon, n, max, unit], i) => (
          <button
            key={name}
            onClick={() =>
              i < 2
                ? go("Питание")
                : open(<LogForm kind={i === 2 ? "Вода" : "Сон"} />)
            }
          >
            <span className="inline">
              <Icon />
              {name}
            </span>
            <span>
              <strong>{fmt(n)}</strong> / {fmt(max)} {unit}
            </span>
            <Bar n={n} max={max} />
          </button>
        ))}
      </div>
      <div className="columns">
        <Planner />
        <div className="stack">
          <section className="coach">
            <h2>
              <Zap />
              PRIME
            </h2>
            {advice(s).map((t) => (
              <p key={t}>{t}</p>
            ))}
          </section>
          <section>
            <div className="row">
              <button onClick={()=>open(<LogForm kind="Сон"/>)}><BedDouble/>Сон · {fmt(j.total("Сон"))} ч</button>
              <button onClick={() => open(<LogForm kind="Прогулка" />)}>
                <Footprints />
                {j.total("Прогулка")} мин <Plus />
              </button>
            </div>
            <p>
              Сон в {clock(minutes(p.bed))}
            </p>
          </section>
          <Habits />
        </div>
      </div>
    </div>
  );
}
