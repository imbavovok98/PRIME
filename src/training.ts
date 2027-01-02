import {
  type State,
  type Block,
  type Session,
  day,
  stamp,
  shift,weekday,showDate,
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
export type Program=NonNullable<State["settings"]["program"]>;
export function workload(s:State,today=day()){
  const counts=new Map<string,number>();
  const add=(date:string,n:number)=>{if(n&&date<=today)counts.set(date,(counts.get(date)??0)+n)};
  for(const w of s.sessions)add(w.date,w.blocks.reduce((v,b)=>v+b.sets.filter(t=>t.done).length,0));
  for(const q of s.quick??[])add(q.date,q.count);
  const recent=shift(today,-6),earlier=shift(today,-13);
  let current=0,previous=0;
  for(const [date,n] of counts)if(date>=recent)current+=n;else if(date>=earlier)previous+=n;
  return {current,previous,today:counts.get(today)??0};
}

export function programList(s:State,config:Program,index:number){
  const pool=available(s);
  const warm=exercise("Круги плечами")!,end=exercise("Повороты корпуса")!;
  const light=[warm,exercise("Круги кистями")!,end];
  if(!config.days.includes(index))return {list:light,missing:[],title:"День отдыха"};
  const template=config.templates.find(t=>t.day===index);
  if(template){
    const missing:string[]=[],list:Exercise[]=[];
    for(const name of template.names){
      const e=exercise(name);
      if(!e||(e.level>0&&!pool.includes(e)))missing.push(name);else list.push(e);
    }
    return {list,missing,title:"Мой набор"};
  }
  if(config.goal==="Подвижность")return {list:light,missing:[],title:config.goal};
  const candidates=pool.filter(e=>e.level<3&&!["Мобильность","Разминка","Ходьба"].includes(e.gear));
  const strength=config.goal==="Сила";
  const endurance=config.goal==="Выносливость";
  const order=[...config.days].sort((a,b)=>a-b).indexOf(index);
  const offset=order+s.sessions.filter(w=>w.finished&&w.date<shift(day(),-weekday(day()))).length;
  const rotated=candidates.slice(offset%candidates.length).concat(candidates.slice(0,offset%candidates.length));
  const recently=new Set((s.quick??[]).filter(q=>q.date===day()).map(q=>q.name));
  const priority=(e:Exercise)=>Number(recently.has(e.name))*4+Number(strength&&e.gear==="Свой вес");
  rotated.sort((a,b)=>priority(a)-priority(b));
  const muscles=new Set<string>();
  const distinct=rotated.filter(e=>{
    const group=e.muscle.split(",")[0];
    if(muscles.has(group))return false;
    muscles.add(group);return true;
  });
  const core=[...new Set([...distinct,...rotated])].slice(0,endurance?2:3);
  const list=endurance?[warm,exercise(s.profile.values.office?"Шаг на месте":"Быстрая ходьба")!,...core,end]:[warm,...core,end];
  return {list,missing:[],title:config.goal};
}
export function plan(s: State) {
  if(s.settings.program)return programList(s,s.settings.program,weekday(day())).list;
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
  const load=adapt&&last?workload(s):undefined;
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
    } else if (e.level>0&&s.quick?.some(q=>q.date===day()&&q.name===e.name)){
      const n=s.quick.filter(q=>q.date===day()&&q.name===e.name).reduce((a,q)=>a+q.count,0);
      count=Math.max(1,count-n);
      reason="Сегодня уже отмечено вне плана: "+n+" подх. Оставлен минимум один, можно пропустить.";
    } else if(complete&&last.date<day()&&last.difficulty!<=2&&e.level>0&&
      !["Разминка","Мобильность"].includes(e.gear)&&last.date>=shift(day(),-14)&&
      load&&load.previous>0&&load.current>load.previous){
      reason="За 7 дней уже больше подходов, чем за предыдущие 7. Оставляем прошлый объём.";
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
  if(last&&previous)reason+=" · "+showDate(last.date)+", "+done.length+" подх., сложность "+last.difficulty+"/5";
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
