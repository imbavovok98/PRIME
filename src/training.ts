import {
  type State,
  type Block,
  type Session,
  day,
  stamp,
  shift,
} from "./model";
import { readiness } from "./engine";
export const library = (
  [
    [
      "Круги плечами",
      "Разминка",
      "Плечевой пояс",
      "Встаньте прямо, плавно вращайте плечами назад и вперёд.",
      "Рывки и прогиб спины",
      1,
      1,
      10,
      20,
    ],
    [
      "Шаг на месте",
      "Разминка",
      "Ноги",
      "Мягко ставьте стопу, двигайте руками в такт.",
      "Удары пятками",
      1,
      1,
      30,
      20,
    ],
    [
      "Приседание",
      "Свой вес",
      "Ноги, ягодицы",
      "Отведите таз назад, согните колени по линии носков и встаньте с опорой на всю стопу.",
      "Колени сводятся внутрь",
      1,
      2,
      8,
      60,
    ],
    [
      "Отжимания от стены",
      "Свой вес",
      "Грудь, трицепс",
      "Поставьте ладони на стену, согните локти, сохраняя корпус прямым. Оттолкнитесь.",
      "Провисание таза",
      1,
      2,
      8,
      60,
    ],
    [
      "Подъём на носки",
      "Свой вес",
      "Икры",
      "Держась за устойчивую опору, поднимите пятки и медленно опуститесь.",
      "Раскачивание",
      1,
      2,
      12,
      45,
    ],
    [
      "Планка на предплечьях",
      "Свой вес",
      "Корпус",
      "Обопритесь на предплечья и носки на коврике, держите корпус прямо.",
      "Провисание поясницы",
      2,
      2,
      15,
      60,
    ],
    [
      "Тяга гантелей в наклоне",
      "Гантели",
      "Спина, бицепс",
      "Слегка согните колени и наклонитесь от таза. Тяните локти к поясу.",
      "Округление спины",
      2,
      2,
      8,
      75,
    ],
    [
      "Сгибание рук",
      "Гантели",
      "Бицепс",
      "Прижмите локти к бокам и плавно сгибайте руки, затем опустите.",
      "Помощь корпусом",
      1,
      2,
      10,
      60,
    ],
    [
      "Жим гантелей стоя",
      "Гантели",
      "Плечи, трицепс",
      "Поднимите гантели от плеч вверх, не отклоняясь назад.",
      "Прогиб в пояснице",
      2,
      2,
      8,
      75,
    ],
    [
      "Присед с блином",
      "Блин",
      "Ноги, ягодицы",
      "Удерживайте блин у груди двумя руками, опустите таз до комфортной глубины и встаньте.",
      "Пятки отрываются",
      2,
      2,
      8,
      90,
    ],
    [
      "Удержание блина",
      "Блин",
      "Предплечья, корпус",
      "Держите диск за края у груди обеими руками, дышите ровно.",
      "Слабый хват и задержка дыхания",
      2,
      2,
      15,
      60,
    ],
    [
      "Подтягивания",
      "Турник",
      "Спина, бицепс",
      "Проверьте крепление. Сведите лопатки и плавно подтянитесь, контролируйте спуск.",
      "Рывки и махи",
      3,
      2,
      3,
      120,
    ],
    [
      "Сведение лопаток в висе",
      "Турник",
      "Спина",
      "На закреплённой перекладине мягко опустите плечи, удерживая локти прямыми, и вернитесь.",
      "Запрокидывание головы",
      2,
      2,
      5,
      90,
    ],
    [
      "Отжимания на брусьях",
      "Брусья",
      "Грудь, трицепс",
      "Из устойчивого упора слегка согните локти, опускайтесь до комфортной глубины и выжмите себя вверх.",
      "Слишком глубокий спуск",
      3,
      2,
      4,
      120,
    ],
    [
      "Упор на брусьях",
      "Брусья",
      "Плечевой пояс",
      "Обопритесь на устойчивые брусья, опустите плечи, сохраняйте вертикаль.",
      "Поднятые плечи",
      2,
      2,
      10,
      75,
    ],
    [
      "Спокойная ходьба",
      "Ходьба",
      "Ноги",
      "Идите в темпе, при котором легко говорить.",
      "Слишком широкий шаг",
      1,
      1,
      10,
      20,
    ],
    [
      "Быстрая ходьба",
      "Ходьба",
      "Ноги",
      "Ускорьте шаги, оставляя плечи расслабленными.",
      "Резкий старт",
      2,
      1,
      15,
      30,
    ],
    [
      "Повороты корпуса",
      "Мобильность",
      "Корпус",
      "Стоя, медленно поворачивайте грудную клетку в обе стороны, сохраняя таз неподвижным.",
      "Рывки в конце движения",
      1,
      1,
      8,
      20,
    ],
    [
      "Круги кистями",
      "Мобильность",
      "Предплечья",
      "Плавно вращайте кисти в обе стороны.",
      "Движение через боль",
      1,
      1,
      10,
      20,
    ],
  ] as [
    string,
    string,
    string,
    string,
    string,
    number,
    number,
    number,
    number,
  ][]
).map(([name, gear, muscle, form, error, level, count, reps, rest]) => ({
  name,
  gear,
  muscle,
  form,
  error,
  level,
  count,
  reps,
  rest,
  unit:
    gear === "Ходьба"
      ? "мин"
      : /Планка|Удержание|Упор/.test(name)
        ? "сек"
        : "повт.",
}));
export type Exercise = (typeof library)[number];
export const exercise = (name: string) => library.find((e) => e.name === name);
export function available(s: State) {
  const p = s.profile.values;
  return library.filter(
    (e) =>
      ["Мобильность", "Разминка", "Ходьба", "Свой вес", ...p.gear].includes(
        e.gear,
      ) &&
      (!p.noFloor || !e.name.startsWith("Планка")),
  );
}
export function alternatives(s: State, e: Exercise) {
  return available(s)
    .filter((a) => a.name !== e.name)
    .sort(
      (a, b) =>
        Number(b.muscle.split(",").some((m) => e.muscle.includes(m.trim()))) -
        Number(a.muscle.split(",").some((m) => e.muscle.includes(m.trim()))),
    );
}
export function plan(s: State) {
  const choices = available(s);
  const candidates = choices.filter(
    (e) =>
      !["Разминка", "Мобильность", "Ходьба"].includes(e.gear) && e.level < 3,
  );
  const offset = s.sessions.filter((w) => w.finished).length * 2;
  return [
    s.profile.values.office ? choices[0] : exercise("Спокойная ходьба")!,
    ...Array.from(
      { length: 3 },
      (_, i) => candidates[(offset + i) % candidates.length],
    ),
    exercise("Повороты корпуса")!,
  ];
}
export function suggestion(s: State, e: Exercise, adapt = true) {
  const past = s.sessions
    .filter((w) => w.finished && w.blocks.some((b) => b.name === e.name))
    .sort((a, b) => b.finished! - a.finished!);
  const last = past[0],
    block = last?.blocks.find((b) => b.name === e.name),
    done = block?.sets.filter((t) => t.done) ?? [];
  const previous = done.at(-1),
    r = readiness(s);
  let kg = previous?.kg ?? (e.gear === "Блин" ? s.profile.values.plate : 0),
    reps = previous?.reps ?? e.reps,
    count = block?.sets.length ?? e.count;
  let reason = previous
    ? "Сохраняем результат последнего подхода"
    : "Стартовый объём. Выберите комфортный вес.";
  const complete = block && block.sets.length === done.length && !block.skip;
  if (adapt) {
    if (r.rank === 2) {
      count = 1;
      kg = 0;
      reps = Math.max(1, Math.floor(reps / 2));
      reason = r.alarm
        ? "Прекратите нагрузку."
        : ("Отдых или мягкая разминка — " + r.why).slice(0, 100);
    } else if (r.rank || last?.difficulty === 5 || (block && !complete)) {
      count = Math.max(1, count - 1);
      reps = Math.max(1, Math.floor(reps * 0.85));
      reason =
        "Снижаем объём — " +
        (r.rank
          ? r.why
          : !complete
            ? "не все подходы завершены"
            : "было очень тяжело");
    } else if (
      complete &&
      last.difficulty! <= 2 &&
      last.date < day() &&
      last.date >= shift(day(), -14) &&
      done.every((t) => t.reps >= reps && t.kg === kg) &&
      e.level > 0 &&
      !["Разминка", "Мобильность"].includes(e.gear)
    ) {
      if (reps >= 12 && kg >= 5 && e.gear === "Гантели" && kg < 490) {
        kg = Math.floor(kg * 10.5) / 10;
        reason = "Все подходы дались легко. Можно прибавить до 5% веса.";
      } else if (reps < Math.max(12, e.reps + 3)) {
        reps++;
        reason =
          "Все подходы дались легко. Добавьте одну единицу без роста веса.";
      }
    }
  }
  const result: Block = {
    name: e.name,
    rest: e.rest,
    sets: Array.from({ length: count }, () => ({
      ...stamp(),
      kg,
      reps,
      done: false,
    })),
    skip: false,
  };
  return { result, reason };
}
export function start(s: State, list: Exercise[], adapt: boolean): Session {
  return {
    ...stamp(),
    date: day(),
    index: 0,
    paused: false,
    left: 0,
    until: 0,
    reason: adapt ? "С учётом восстановления" : "Базовый план",
    blocks: list.map((e) => suggestion(s, e, adapt).result),
  };
}
export function remaining(w: Session, at = Date.now()) {
  return Math.max(0, w.paused ? w.left : w.until - at);
}
export function pause(w: Session) {
  const rest = remaining(w);
  w.paused = !w.paused;
  w.left = rest;
  w.until = w.paused ? 0 : Date.now() + rest;
}
