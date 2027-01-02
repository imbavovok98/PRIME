import {focuses} from "./library";
import { z } from "zod";
import Dexie from "dexie";
export const id = () => crypto.randomUUID();
export const stamp = () => ({
  id: id(),
  created: Date.now(),
  updated: Date.now(),
});
export function day(d = new Date()) {
  return [
    d.getFullYear(),
    String(d.getMonth() + 1).padStart(2, "0"),
    String(d.getDate()).padStart(2, "0"),
  ].join("-");
}
export function shift(date: string, n: number) {
  const d = new Date(date + "T12:00");
  d.setDate(d.getDate() + n);
  return day(d);
}
export const weekday = (date: string) =>
  (new Date(date + "T12:00").getDay() + 6) % 7;
export const week = ["Пн", "Вт", "Ср", "Чт", "Пт", "Сб", "Вс"];
export const minutes = (s: string) =>
  Number(s.slice(0, 2)) * 60 + Number(s.slice(3));
export const clock = (n: number) =>
  String(Math.floor(n / 60)).padStart(2, "0") +
  ":" +
  String(n % 60).padStart(2, "0");
export const now = () => new Date().toTimeString().slice(0, 5);
export const sum = (a: number[]) => a.reduce((s, n) => s + n, 0);
export const average = (a: number[]) => (a.length ? sum(a) / a.length : null);
export const fmt = (n: number | null) =>
  n === null ? "—" : Number(n.toFixed(1)).toLocaleString("ru-RU");
export const showDate = (s: string) =>
  new Date(s + "T12:00").toLocaleDateString("ru", {
    day: "numeric",
    month: "short",
  });
const uuid = z.uuid(),
  date = z.iso.date(),
  time = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/),
  label = z.string().trim().min(1).max(100);
const num = (max = 10000, min = 0) => z.number().min(min).max(max);
const meta = z.object({
  id: uuid,
  created: z.int().nonnegative(),
  updated: z.int().nonnegative(),
});
const daily = meta.extend({ date });
export const equipment = ["Гантели", "Блин", "Турник", "Брусья"] as const;
const days = z
  .array(z.int().min(0).max(6))
  .max(7)
  .refine((a) => a.length === new Set(a).size);
export const profileSchema = z
  .object({
    sex: z.enum(["m", "f"]),
    age: z.int().min(18).max(110),
    height: num(250, 100),
    weight: num(500, 30),
    target: num(500, 30),
    activity: num(2.5, 1),
    deficit: num(30),
    cal: num(10000),
    protein: num(500, 1),
    water: num(10000, 100),
    coffee: num(20),
    cutoff: time,
    sleep: num(16, 1),
    wake: time,
    start: time,
    end: time,
    lunch: time,
    bed: time,
    shortEnd: time,
    shortDay: z.int().min(-1).max(6),
    work: days,
    gear: z.array(z.enum(equipment)),
    plate: num(200),
    office: z.boolean(),
    noFloor: z.boolean(),
  })
  .refine(
    (p) =>
      p.bed < "23:59" &&
      p.wake < p.start &&
      p.start < p.lunch &&
      p.lunch < p.end &&
      p.end < p.bed &&
      (p.shortDay < 0 || (p.shortEnd > p.start && p.shortEnd <= p.end)),
    "Проверьте порядок времени от подъёма до сна и конец короткого дня",
  );
export type Profile = z.infer<typeof profileSchema>;
export const kinds = [
  "Подъём",
  "Завтрак",
  "Работа",
  "Обед",
  "Прогулка",
  "Тренировка",
  "Ужин",
  "Восстановление",
  "Сон",
  "Своё событие",
] as const;
const eventSchema = meta
  .extend({
    kind: z.enum(kinds),
    name: label,
    start: time,
    end: time,
    days,
    date: date.optional(),
    auto: z.boolean(),
    from: date.optional(),
  })
  .refine((e) => e.end > e.start && !!e.date !== !!e.days.length);
export type EventItem = z.infer<typeof eventSchema>;
const nutrients = z.object({
  name: label,
  kcal: num(1000),
  protein: num(100),
  fat: num(100),
  carb: num(100),
  source: label,
});
export type Food = z.infer<typeof nutrients>;
const portion = nutrients.extend({ grams: num(20000, 0.1) });
export type Portion = z.infer<typeof portion>;
export const meals = ["Завтрак", "Обед", "Ужин", "Перекус"] as const;
const level = z.int().min(1).max(5);
const recovery = daily.extend({
  quality: level,
  energy: level,
  mood: level,
  stress: level,
  soreness: level,
  alarm: z.boolean(),
});
const set = meta.extend({
  kg: num(500),
  reps: z.int().min(1).max(9999),
  done: z.boolean(),
});
const block = z.object({
  name: label,
  sets: z.array(set).min(1).max(12),
  rest: num(600),
  skip: z.boolean(),
});
const session = daily
  .extend({
    blocks: z.array(block).min(1).max(50),
    index: z.int().nonnegative(),
    until: num(1e14),
    paused: z.boolean(),
    left: num(600000),
    difficulty: level.optional(),
    finished: z.number().optional(),
    reason: label,
  })
  .refine((s) => s.index < s.blocks.length && !!s.finished === !!s.difficulty);
export type Session = z.infer<typeof session>;
export type Block = Session["blocks"][number];
const habit = meta.extend({ name: label, archived: z.boolean() });
const log = daily
  .extend({
    kind: z.enum([
      "Вода",
      "Кофе",
      "Сон",
      "Вес",
      "Прогулка",
      "Талия",
      "Бёдра",
      "Грудь",
      "Рука", "Шея", "Живот", "Бедро", "Голень", "Пульс",
    ]),
    amount: num(20000, 0.01),
    time,
  })
  .refine(
    (l) =>
      l.amount <=
      {
        Сон: 24,
        Вес: 500,
        Кофе: 30,
        Прогулка: 1440,
        Вода: 20000,
        Рука: 200, Шея:200, Живот:400, Бедро:200, Голень:200, Пульс:300,
        Бёдра: 400,
        Грудь: 400,
        Талия: 400,
      }[l.kind],
  );
export type LogKind = z.infer<typeof log>["kind"];
const unique = (keys: string[]) => new Set(keys).size === keys.length;
const data = z
  .object({
    version: z.literal(2),
    revision: uuid,
    profile: meta.extend({ values: profileSchema }),
    settings: meta.extend({
      theme: z.enum(["light", "dark", "system"]),
      stars: z.array(label),
      program:z.object({
        goal:z.enum(["Общая форма","Сила","Выносливость","Подвижность"]),
        days:z.array(z.int().min(0).max(6)).min(1).max(7).refine(a=>new Set(a).size===a.length),
        templates:z.array(z.object({day:z.int().min(0).max(6),names:z.array(label).min(1).max(50)}))
          .max(7).refine(a=>new Set(a.map(t=>t.day)).size===a.length)
      }).optional(),
      activeDays: z.int().min(1).max(7).optional(),
    }),
    schedule: meta.extend({ events: z.array(eventSchema) }),
    marks: z.array(
      daily.extend({
        event: uuid,
        state: z.enum(["done", "skip", "move"]),
        name: label,
        start: time,
        end: time,
      }),
    ),
    habits: z.array(habit),
    checks: z.array(daily.extend({ habit: uuid })),
    logs: z.array(log),
    recovery: z.array(recovery),
    sessions: z.array(session),
    quick: z.array(daily.extend({name:label,reps:z.int().min(1).max(9999),count:z.int().min(1).max(12),unit:label,
      loadKg:num(500).optional(),focus:z.enum(focuses).optional(),
      perSet:z.array(z.int().min(1).max(9999)).min(1).max(12).optional(),
    }).refine(q=>!q.perSet||(q.perSet.length===q.count&&q.perSet[0]===q.reps))).optional(),
    foods: z.array(
      meta.extend({
        ...nutrients.shape,
        ingredients: z.array(portion),
        yield: num(30000, 0.1),
      }),
    ),
    meals: z.array(
      daily.extend({ group: z.enum(meals), items: z.array(portion).min(1) }),
    ),
  })
  .refine((s) => {
    const sets = s.sessions.flatMap((w) => w.blocks.flatMap((b) => b.sets));
    return (
      unique(
        [
          s.profile,
          s.settings,
          s.schedule,
          ...s.schedule.events,
          ...s.marks,
          ...s.habits,
          ...s.checks,
          ...s.logs,
          ...s.recovery,
          ...s.sessions,
          ...(s.quick ?? []),
          ...sets,
          ...s.foods,
          ...s.meals,
        ].map((x) => x.id),
      ) &&
      unique(s.marks.map((m) => m.date + m.event)) &&
      unique(s.checks.map((c) => c.date + c.habit)) &&
      unique(s.recovery.map((r) => r.date)) &&
      unique(
        s.logs
          .filter((l) => ["Сон", "Вес"].includes(l.kind))
          .map((l) => l.date + l.kind),
      ) &&
      s.sessions.filter((w) => !w.finished).length <= 1 &&
      s.checks.every((c) => s.habits.some((h) => h.id === c.habit)) &&
      unique(s.foods.map((f) => f.name))
    );
  }, "Нарушена целостность записей");
export type State = z.infer<typeof data>;
export type QuickEntry=NonNullable<State["quick"]>[number];
export const quickValues=(q:QuickEntry)=>q.perSet??Array<number>(q.count).fill(q.reps);
export function formatSets(values:number[]){
  if(values.length===1)return String(values[0]);
  const parts=values.every(n=>n===values[0])?values.length+" × "+values[0]:values.join(" + ");
  return parts+" = "+sum(values);
}
export function parse(raw: unknown) {
  return data.parse(raw);
}
export function database(name = "prime-personal") {
  const db = new Dexie(name);
  db.version(1).stores({ journal: "id" });
  db.version(2)
    .stores({ journal: "id" })
    .upgrade((tx) =>
      tx
        .table("journal")
        .toCollection()
        .modify((row) => {
          if (row.data.version === 1) {
            row.data.version = 2;
            row.data.settings.stars ??= [];
            row.data = parse(row.data);
          }
        }),
    );
  return db;
}
export const db = database();
export async function read() {
  const row = await db.table("journal").get("local");
  return row ? parse(row.data) : null;
}
export async function commit(previous: State | null, next: State | null) {
  await db.transaction("rw", db.table("journal"), async () => {
    const table = db.table("journal");
    if ((await table.get("local"))?.data.revision !== previous?.revision)
      throw Error("Данные изменились в другой вкладке. Обновите страницу.");
    if (next) await table.put({ id: "local", data: parse(next) });
    else await table.clear();
  });
}
export function csv(s: State) {
  const rows: (number | string)[][] = [
    [
      "Дата",
      "Журнал",
      "Запись",
      "Количество",
      "Единица",
      "Ккал",
      "Белки",
      "Жиры",
      "Углеводы",
    ],
  ];
  for (const l of s.logs)
    rows.push([l.date, l.kind, l.time, l.amount, units[l.kind]]);
  for (const m of s.meals)
    for (const f of m.items)
      rows.push([
        m.date,
        m.group,
        f.name,
        f.grams,
        "г",
        ...[f.kcal, f.protein, f.fat, f.carb].map(
          (n) => +((n * f.grams) / 100).toFixed(2),
        ),
      ]);
  for (const q of s.quick ?? [])
    rows.push([q.date,"Упражнение",q.name,sum(quickValues(q)),q.unit+(q.loadKg?" × "+q.loadKg+" кг":"")]);
  for (const w of s.sessions)
    for (const b of w.blocks)
      for (const t of b.sets)
        if (t.done)
          rows.push([w.date, "Тренировка", b.name, t.reps, t.kg + " кг"]);
  for (const c of s.checks)
    rows.push([
      c.date,
      "Привычки",
      s.habits.find((h) => h.id === c.habit)!.name,
      1,
      "раз",
    ]);
  for (const r of s.recovery)
    for (const [key, name] of Object.entries(scales))
      rows.push([
        r.date,
        "Самочувствие",
        name,
        r[key as keyof typeof scales],
        "/5",
      ]);
  for (const m of s.marks)
    rows.push([m.date, "План", m.name, m.state, m.start]);
  return (
    "\ufeff" +
    rows
      .map((row) =>
        row
          .map(
            (x) =>
              '"' +
              String(x)
                .replace(/^(?=\s*[=+@-])/, "'")
                .replaceAll('"', '""') +
              '"',
          )
          .join(";"),
      )
      .join("\r\n")
  );
}
export const units = {
  Вода: "мл",
  Кофе: "чаш.",
  Сон: "ч",
  Вес: "кг",
  Прогулка: "мин",
  Талия: "см",
  Бёдра: "см",
  Грудь: "см",
  Рука: "см", Шея:"см", Живот:"см", Бедро:"см", Голень:"см", Пульс:"уд/мин",
};
export const scales = {
  quality: "Качество сна",
  energy: "Энергия",
  mood: "Настроение",
  stress: "Стресс",
  soreness: "Боль в мышцах",
};
