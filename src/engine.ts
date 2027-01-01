import {catalog} from "./catalog";
import {
  type State,
  type Profile,
  type EventItem,
  type Portion,
  type Food,
  day,
  clock,
  now,
  minutes,
  stamp,
  shift,
  weekday,
  id,
  sum,
  average,
} from "./model";
export const routine = [
  "Контроль кофе",
  "Без позднего кофе",
  "Режим сна",
  "Физическая активность",
  "Контроль питания",
  "Взвешивание",
];
export function template(p: Profile) {
  const events: EventItem[] = [];
  const groups = [
    p.work.filter((d) => d !== p.shortDay),
    [0, 1, 2, 3, 4, 5, 6].filter((d) => !p.work.includes(d)),
    p.work.includes(p.shortDay) ? [p.shortDay] : [],
  ];
  groups.forEach((days, i) => {
    if (!days.length) return;
    const wake = minutes(p.wake),
      start = minutes(p.start),
      end = minutes(i === 2 ? p.shortEnd : p.end),
      bed = minutes(p.bed),
      lunch = minutes(p.lunch);
    function add(kind: EventItem["kind"], a: number, b: number, repeat = days) {
      if (a < b && repeat.length)
        events.push({
          ...stamp(),
          kind,
          name: kind,
          start: clock(a),
          end: clock(b),
          days: repeat,
          auto: true,
        });
    }
    add("Подъём", wake, Math.min(wake + 10, start));
    add("Завтрак", wake + 10, Math.min(start, wake + 35));
    if (i !== 1) add("Работа", start, Math.min(end, lunch));
    add("Обед", lunch, Math.min(lunch + 30, bed));
    const limit = Math.min(end, minutes(p.end)),
      walk = lunch + 30;
    add("Прогулка", walk, Math.min(walk + 20, limit));
    const training = days.filter((d) => [0, 2, 4].includes(d));
    const t = Math.min(walk + 140, limit - 35);
    if (t >= walk + 20) add("Тренировка", t, t + 35, training);
    if (i !== 1) {
      if (t >= walk + 20 && training.length) {
        add("Работа", walk + 20, t, training);
        add("Работа", t + 35, end, training);
        add(
          "Работа",
          walk + 20,
          end,
          days.filter((d) => !training.includes(d)),
        );
      } else add("Работа", walk + 20, end);
    }
    const dinner = Math.max(lunch + 30, minutes(p.end));
    add("Ужин", dinner, Math.min(dinner + 35, bed));
    add("Восстановление", Math.max(dinner + 35, bed - 60), bed);
    add("Сон", bed, Math.min(1439, bed + 10));
  });
  return events;
}
export function initial(p: Profile, theme: State["settings"]["theme"]): State {
  return {
    version: 2,
    revision: id(),
    profile: { ...stamp(), values: structuredClone(p) },
    settings: { ...stamp(), theme, stars: [] },
    schedule: { ...stamp(), events: template(p) },
    habits: routine.map((name) => ({ ...stamp(), name, archived: false })),
    checks: [],
    marks: [],
    sessions: [],
    foods: [],
    meals: [],
    recovery: [],
    logs: [
      { ...stamp(), date: day(), time: now(), kind: "Вес", amount: p.weight },
    ],
  };
}
export function schedule(s: State, date: string) {
  return s.schedule.events
    .filter((e) => e.date === date || e.days.includes(weekday(date)))
    .map((e) => ({
      ...e,
      state: s.marks.find((m) => m.date === date && m.event === e.id)?.state,
    }))
    .filter((e) => e.state !== "move")
    .sort((a, b) => a.start.localeCompare(b.start));
}
export function overlaps(a: EventItem, b: EventItem) {
  return (
    a.id !== b.id &&
    a.start < b.end &&
    a.end > b.start &&
    (a.date
      ? b.date === a.date || b.days.includes(weekday(a.date))
      : b.date
        ? a.days.includes(weekday(b.date))
        : a.days.some((d) => b.days.includes(d)))
  );
}
export function mark(
  s: State,
  e: EventItem,
  date: string,
  state?: "done" | "skip" | "move",
) {
  s.marks = s.marks.filter((m) => m.event !== e.id || m.date !== date);
  if (state)
    s.marks.push({
      ...stamp(),
      date,
      state,
      event: e.id,
      name: e.name,
      start: e.start,
      end: e.end,
    });
}
export function totals(items: Portion[]) {
  const count = (k: "kcal" | "protein" | "fat" | "carb") =>
    sum(items.map((f) => (f[k] * f.grams) / 100));
  return {
    kcal: count("kcal"),
    protein: count("protein"),
    fat: count("fat"),
    carb: count("carb"),
  };
}
export function recipe(items: Portion[], weight: number, name: string) {
  const t = totals(items);
  return {
    name,
    source: "≈ По рецепту",
    kcal: (t.kcal * 100) / weight,
    protein: (t.protein * 100) / weight,
    fat: (t.fat * 100) / weight,
    carb: (t.carb * 100) / weight,
  };
}
export function energy(p: Profile, kg = p.weight) {
  const base =
    10 * kg + 6.25 * p.height - 5 * p.age + (p.sex === "m" ? 5 : -161);
  const maintenance = Math.round(base * p.activity);
  const target = p.cal || Math.round(maintenance * (1 - p.deficit / 100));
  return {
    maintenance,
    target,
    warning: target < base || target < maintenance * 0.8 || target < 1200,
  };
}
export function latest(s: State) {
  return (
    s.logs
      .filter((l) => l.kind === "Вес")
      .sort((a, b) => b.date.localeCompare(a.date))[0]?.amount ??
    s.profile.values.weight
  );
}
export function journal(s: State, date: string) {
  const logs = s.logs.filter((l) => l.date === date);
  const total = (kind: string) =>
    sum(logs.filter((l) => l.kind === kind).map((l) => l.amount));
  const meals = s.meals.filter((m) => m.date === date);
  return {
    logs,
    total,
    meals,
    ...totals(meals.flatMap((m) => m.items)),
    sessions: s.sessions.filter((w) => w.finished && w.date === date),
    checks: s.checks.filter((c) => c.date === date),
    recovery: s.recovery.find((r) => r.date === date),
  };
}
export const warning =
  "Прекратите тренировку при острой боли, головокружении или других тревожных симптомах. Обратитесь за медицинской помощью. При сильной боли в груди или обмороке вызовите экстренную помощь.";
export function readiness(s: State, date = day()) {
  const { total, recovery: r } = journal(s, date);
  const sleep = total("Сон"),
    reasons: string[] = [];
  if (sleep && sleep < s.profile.values.sleep - 0.5)
    reasons.push("сон короче цели");
  if (r) {
    if (r.quality < 3) reasons.push("плохой сон");
    if (r.energy < 3) reasons.push("мало энергии");
    if (r.soreness > 3) reasons.push("болят мышцы");
    if (r.mood < 3 || r.stress > 3) reasons.push("стресс или спад настроения");
  }
  if (
    s.sessions.filter(
      (w) => w.finished && w.date > shift(date, -3) && w.date <= date,
    ).length >= 3
  )
    reasons.push("частые тренировки");
  const rank =
    r?.alarm ||
    reasons.length >= 3 ||
    (sleep > 0 && sleep < 4) ||
    r?.soreness === 5
      ? 2
      : reasons.length
        ? 1
        : 0;
  return {
    rank,
    alarm: r?.alarm,
    title: [
      "Обычная нагрузка",
      "Облегчённая нагрузка",
      "Восстановительный день",
    ][rank],
    why: r?.alarm
      ? warning
      : reasons.join(", ") ||
        (r
          ? "По ответам нет признаков усталости"
          : "Заполните опрос для оценки нагрузки"),
  };
}
export function advice(s: State) {
  const date = day(),
    p = s.profile.values,
    j = journal(s, date),
    r = readiness(s);
  const lines: string[] = [];
  if (r.rank) lines.push(r.title + " — " + r.why);
  const delta = minutes(p.cutoff) - minutes(now());
  if (delta >= 0 && delta <= 60)
    lines.push("До конца времени для кофе осталось " + delta + " мин.");
  if (
    j.total("Кофе") > p.coffee ||
    j.logs.some((l) => l.kind === "Кофе" && l.time > p.cutoff)
  )
    lines.push("Кофе вышел за ваши ориентиры. Можно выбрать воду.");
  if (j.meals.length && j.protein < p.protein)
    lines.push(
      "До цели по белку осталось " + Math.ceil(p.protein - j.protein) + " г.",
    );
  const avg = (end: string) =>
    average(
      s.logs
        .filter(
          (l) => l.kind === "Вес" && l.date > shift(end, -7) && l.date <= end,
        )
        .map((l) => l.amount),
    );
  const a = avg(date),
    b = avg(shift(date, -7));
  if (
    a &&
    b &&
    [date, shift(date, -7)].every(
      (end) =>
        s.logs.filter(
          (l) => l.kind === "Вес" && l.date > shift(end, -7) && l.date <= end,
        ).length >= 3,
    ) &&
    Math.abs(a - p.target) < Math.abs(b - p.target)
  )
    lines.push("Средний вес за неделю стал ближе к цели.");
  const next = schedule(s, date).find(
    (e) => e.kind === "Тренировка" && !e.state,
  );
  if (next && next.end > now() && !r.alarm)
    lines.push(
      "В плане на " + next.start + " — " + next.name.toLowerCase() + ".",
    );
  if (!j.recovery)
    lines.push("Отметьте сон и самочувствие, чтобы подобрать нагрузку.");
  return lines.length ? lines : ["Самочувствие учтено. " + r.title + "."];
}
export const baseFoods: Food[] = catalog((
  [
    ["Яблоко", 52, 0.26, 0.17, 13.81],
    ["Банан", 89, 1.09, 0.33, 22.84],
    ["Апельсин", 47, 0.94, 0.12, 11.75],
    ["Авокадо", 160, 2, 14.66, 8.53],
    ["Помидор", 18, 0.88, 0.2, 3.89],
    ["Огурец с кожурой", 15, 0.65, 0.11, 3.63],
    ["Морковь", 41, 0.93, 0.24, 9.58],
    ["Брокколи", 34, 2.82, 0.37, 6.64],
    ["Гречка варёная", 92, 3.38, 0.62, 19.94],
    ["Рис белый варёный", 130, 2.69, 0.28, 28.17],
    ["Макароны варёные", 158, 5.8, 0.93, 30.86],
    ["Овсяная каша на воде", 71, 2.54, 1.52, 12],
    ["Картофель варёный", 87, 1.87, 0.1, 20.13],
    ["Яйцо варёное", 155, 12.58, 10.61, 1.12],
    ["Куриная грудка запечённая без кожи", 165, 31.02, 3.57, 0],
    ["Лосось атлантический запечённый", 206, 22.1, 12.35, 0],
    ["Тунец в воде без жидкости", 116, 25.51, 0.82, 0],
    ["Йогурт греческий нежирный (0%)", 59, 10.19, 0.39, 3.6],
    ["Молоко 3,25%", 61, 3.15, 3.25, 4.8],
    ["Яичница-болтунья", 149, 9.99, 10.98, 1.61],
    ["Хлеб белый", 266, 8.85, 3.33, 49.42],
    ["Миндаль", 579, 21.15, 49.93, 21.55],
    ["Масло оливковое", 884, 0, 100, 0],
    ["Чечевица варёная", 116, 9.02, 0.38, 20.13],
    ["Сыр чеддер", 403, 24.9, 33.14, 1.28],
    ["Мёд", 304, 0.3, 0, 82.4],
  ] as [string, number, number, number, number][]
).map(([name, kcal, protein, fat, carb]) => ({
  name,
  kcal,
  protein,
  fat,
  carb,
  source: "≈ USDA SR Legacy",
})));
