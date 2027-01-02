import {ActivityYear} from "./ActivityYear";
import {Records} from "./Results";
import {Body,measures} from "./Body";
import { useState } from "react";
import { Plus, TrendingUp, Scale } from "lucide-react";
import {
  type LogKind,
  day,
  shift,
  showDate,
  fmt,
  average,
  units,
} from "./model";
import { latest, totals } from "./engine";
import { useApp, Bar } from "./ui";
import { LogForm } from "./Daily";
import { exercise } from "./training";
type Point = { date: string; amount: number };
export function Chart({ points, unit }: { points: Point[]; unit: string }) {
  if (points.length < 2)
    return <p>Пока мало данных. Нужны хотя бы две записи.</p>;
  const values = points.map((p) => p.amount),
    min = Math.min(...values),
    max = Math.max(...values);
  const start = points[0],
    end = points.at(-1)!;
  return (
    <div className="chart">
      <div className="row">
        <small>
          {showDate(start.date)} · {fmt(start.amount)} {unit}
        </small>
        <small>
          {showDate(end.date)} · {fmt(end.amount)} {unit}
        </small>
      </div>
      <svg
        viewBox="0 0 360 94"
        role="img"
        aria-label={
          "Изменение от " +
          fmt(start.amount) +
          " до " +
          fmt(end.amount) +
          " " +
          unit
        }
      >
        {[12, 47, 82].map((y) => (
          <path
            key={y}
            d={"M0 " + y + "h360"}
            stroke="var(--border)"
            strokeDasharray="4 4"
          />
        ))}
        <polyline
          fill="none"
          stroke="var(--accent)"
          strokeLinejoin="round"
          strokeWidth="3"
          points={values
            .map((n, i) =>
              [
                5 + (i / (values.length - 1)) * 350,
                max === min ? 47 : 82 - ((n - min) / (max - min)) * 70,
              ].join(","),
            )
            .join(" ")}
        />
      </svg>
    </div>
  );
}
export function Progress() {
  const { s, open } = useApp();
  const [period, set] = useState(30),
    [body, measure] = useState<LogKind>("Талия"),
    [lift, select] = useState("");
  const date = day(),
    first = period ? shift(date, 1 - period) : "0001-01-01",
    p = s.profile.values;
  const recent = (a: { date: string }) => a.date >= first && a.date <= date;
  const logs = s.logs
    .filter(recent)
    .sort((a, b) => a.date.localeCompare(b.date));
  const weights = logs.filter((l) => l.kind === "Вес");
  const mean = (a: Point[]) => average(a.map((l) => l.amount));
  const week = s.logs.filter(
    (l) => l.kind === "Вес" && l.date > shift(date, -7) && l.date <= date,
  );
  const mealDays = new Map<string, typeof s.meals>();
  for (const m of s.meals.filter(recent))
    mealDays.set(m.date, [...(mealDays.get(m.date) ?? []), m]);
  const daily = [...mealDays.values()].map((ms) =>
    totals(ms.flatMap((m) => m.items)),
  );
  const sessions = s.sessions
    .filter((w) => w.finished && recent(w))
    .sort((a, b) => a.date.localeCompare(b.date));
  const names = [
    ...new Set(
      sessions.flatMap((w) =>
        w.blocks.filter((b) => b.sets.some((t) => t.done)).map((b) => b.name),
      ),
    ),
  ];
  const name = names.includes(lift) ? lift : names[0];
  const points = (key: "kg" | "reps") =>
    sessions.flatMap((w) => {
      const sets = w.blocks
        .filter((b) => b.name === name)
        .flatMap((b) => b.sets.filter((t) => t.done));
      return sets.length
        ? [{ date: w.date, amount: Math.max(...sets.map((t) => t[key])) }]
        : [];
    });
  const current = latest(s);
  const trend = (n: number) => {
    const a = s.logs
      .filter(
        (l) => l.kind === "Вес" && l.date > shift(date, -n) && l.date <= date,
      )
      .sort((a, b) => a.date.localeCompare(b.date));
    return a.length >= 2
      ? fmt(a.at(-1)!.amount - a[0].amount) + " кг"
      : "Мало данных";
  };
  return (
    <div className="stack">
      <div className="wrap">
        {[7, 30, 90, 0].map((n) => (
          <button key={n} aria-pressed={period === n} onClick={() => set(n)}>
            {n ? n + " дней" : "Всё время"}
          </button>
        ))}
      </div>
      <ActivityYear/>
      <div className="columns">
        <div className="stack">
          <section>
            <div className="row">
              <h2>
                <Scale />
                Вес
              </h2>
              <button onClick={() => open(<LogForm kind="Вес" />)}>
                <Plus />
                Вес
              </button>
            </div>
            <h1>{fmt(current)} кг</h1>
            <p>
              Старт {fmt(p.weight)} · Цель {fmt(p.target)} кг
            </p>
            <Bar
              n={Math.abs(p.weight - p.target) - Math.abs(current - p.target)}
              max={Math.abs(p.weight - p.target)}
            />
            <Chart points={weights} unit="кг" />
            <p>
              Средний за 7 дней ·{" "}
              {week.length >= 2 ? fmt(mean(week)) + " кг" : "Мало данных"}
              <br />
              Изменение за 7 дней · {trend(7)}
              <br />
              За 30 дней · {trend(30)}
            </p>
          </section>
          <section>
            <h2>В среднем за день</h2>
            <p>Учитываются дни с записями за выбранный период.</p>
            {[
              ["Калории, ккал", average(daily.map((a) => a.kcal))],
              ["Белок, г", average(daily.map((a) => a.protein))],
              ["Сон, ч", mean(logs.filter((l) => l.kind === "Сон"))],
            ].map(([k, n]) => (
              <div key={k} className="line">
                <span>{k}</span>
                <b>{fmt(n as number | null)}</b>
              </div>
            ))}
          </section>
          <section>
            <h2>Привычки</h2>
            {s.habits
              .filter((h) => !h.archived)
              .map((h) => (
                <div className="line" key={h.id}>
                  <span>{h.name}</span>
                  <b>
                    {
                      s.checks.filter((c) => c.habit === h.id && recent(c))
                        .length
                    }{" "}
                    дн.
                  </b>
                </div>
              ))}
          </section>
        </div>
        <div className="stack">
          <section>
            <h2>
              <TrendingUp />
              Тренировки · {sessions.length}
            </h2>
            <p>
              Дней с тренировками — {new Set(sessions.map((w) => w.date)).size}
            </p>
            {names.length ? (
              <>
                <select
                  aria-label="Упражнение"
                  value={name}
                  onChange={(e) => select(e.target.value)}
                >
                  {names.map((n) => (
                    <option key={n}>{n}</option>
                  ))}
                </select>
                <h3>Максимальный рабочий вес</h3>
                <Chart unit="кг" points={points("kg")} />
                <h3>Лучший подход</h3>
                <Chart
                  unit={exercise(name)?.unit ?? "повт."}
                  points={points("reps")}
                />
              </>
            ) : (
              <p>Завершите тренировку, чтобы увидеть результаты.</p>
            )}
          </section>
          <section>
            <div className="row">
              <h2>Замеры</h2>
              <button onClick={() => open(<Body />)}>
                <Plus />
                Замер
              </button>
            </div>
            <select
              aria-label="Область замера"
              value={body}
              onChange={(e) => measure(e.target.value as LogKind)}
            >
              {[...measures,"Пульс"].map((k) => (
                <option key={k}>{k}</option>
              ))}
            </select>
            <Chart
              unit={units[body]}
              points={logs.filter((l) => l.kind === body)}
            />
          </section>
          <Records first={first} end={date}/>
          <section>
            <h2>Журнал</h2>
            {!logs.length && <p>За период нет записей.</p>}
            {logs
              .slice(-60)
              .reverse()
              .map((l) => (
                <div className="line" key={l.id}>
                  <span>
                    {showDate(l.date)} · {l.kind}
                  </span>
                  <b>
                    {fmt(l.amount)} {units[l.kind]}
                  </b>
                </div>
              ))}
          </section>
        </div>
      </div>
    </div>
  );
}
