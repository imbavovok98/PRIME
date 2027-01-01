import {
  type State,
  type Block,
  type Session,
  day,
  stamp,
  shift,
} from "./model";
import { readiness } from "./engine";
import { activities,library } from "./library";
export { library };
export type Exercise = (typeof library)[number];
export const manual:Exercise[]=activities.filter(a=>!library.some(e=>e.name===a.name)).map(a=>({
  name:a.name,gear:a.category,muscle:"Ручной выбор",level:0,count:1,reps:a.reps,rest:60,unit:a.unit,
  form:"Техника для этого упражнения не описана. Укажи свой объём и проверь инвентарь до начала.",
  error:"Автоматический подбор нагрузки для этого упражнения отключён.",
}));
export const exercise = (name: string) => library.find((e) => e.name === name)??manual.find(e=>e.name===name);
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
  if(e.level===0&&r.rank===0)reason="Ручной выбор · проверь объём перед выполнением";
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
