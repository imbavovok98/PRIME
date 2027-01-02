import "fake-indexeddb/auto";
import { describe, it, expect } from "vitest";
import Dexie from "dexie";
import {
  profileSchema,
  stamp,
  day,
  shift,
  parse,
  csv,
  database,
  commit,
  read,
  db,
  id,
} from "../src/model";
import {
  initial,
  totals,
  recipe,
  baseFoods,
  energy,
  schedule,
  mark,
  overlaps,
  readiness,
  advice,
} from "../src/engine";
import {
  plan,
  start,
  suggestion,
  available,
  remaining,
  pause,
} from "../src/training";
const profile = profileSchema.parse({
  age: 40,
  sex: "m",
  height: 180,
  weight: 80,
  target: 78,
  activity: 1.4,
  deficit: 10,
  cal: 0,
  water: 2000,
  protein: 100,
  coffee: 2,
  cutoff: "15:00",
  sleep: 8,
  wake: "07:00",
  start: "09:00",
  lunch: "12:00",
  end: "18:00",
  bed: "22:00",
  work: [0, 1, 2, 3, 4],
  shortDay: 4,
  shortEnd: "14:00",
  gear: ["Гантели"],
  plate: 0,
  office: true,
  noFloor: true,
});
const fresh = () => initial(profile, "dark");
describe("nutrition", () => {
  it("uses Mifflin, maintenance, adjusted target and override warning", () => {
    expect(energy(profile)).toEqual({
      maintenance: 2422,
      target: 2180,
      warning: false,
    });
    expect(energy({ ...profile, sex: "f", cal: 900 })).toEqual({
      maintenance: 2190,
      target: 900,
      warning: true,
    });
  });
  it("scales macros by portion and divides by actual yield", () => {
    const a = [
      { ...baseFoods[0], grams: 150 },
      { ...baseFoods[1], grams: 100 },
    ];
    expect(totals(a).kcal).toBe(167);
    expect(recipe(a, 200, "Mix").kcal).toBe(83.5);
    expect(totals(a).protein).toBeCloseTo(1.48);
  });
});
describe("calendar and history", () => {
  it("uses local calendar dates across DST and leap days", () => {
    expect(shift("2024-02-28", 1)).toBe("2024-02-29");
    expect(shift("2026-03-29", 1)).toBe("2026-03-30");
    expect(shift("2026-01-01", -1)).toBe("2025-12-31");
  });
  it("builds work, short and rest days with no overlaps or late activity", () => {
    const s = fresh();
    for (let i = 0; i < 7; i++) {
      const all = schedule(s, shift("2025-01-06", i));
      expect(all.some((a) => all.some((b) => overlaps(a, b)))).toBe(false);
      expect(all.some((e) => e.kind === "Работа")).toBe(i < 5);
      expect(
        all
          .filter((e) => ["Прогулка", "Тренировка"].includes(e.kind))
          .every(
            (e) =>
              e.start >= profile.lunch &&
              e.end <= (i === 4 ? profile.shortEnd : profile.end),
          ),
      ).toBe(true);
    }
  });
  it("preserves one mark per occurrence", () => {
    const s = fresh(),
      e = schedule(s, day())[0];
    mark(s, e, day(), "done");
    mark(s, e, day(), "move");
    expect(s.marks).toHaveLength(1);
    expect(schedule(s, day()).some((x) => x.id === e.id)).toBe(false);
  });
});
describe("training", () => {
  it("respects equipment and floor constraints", () => {
    expect(
      available(fresh()).some(
        (e) =>
          ["Турник", "Брусья", "Блин"].includes(e.gear) ||
          e.name.startsWith("Планка"),
      ),
    ).toBe(false);
  });
  it("increases only after a complete easy session on an earlier day", () => {
    const s = fresh(),
      e = available(s).find((x) => x.gear === "Гантели")!,
      w = start(s, [e], true);
    w.difficulty = 2;
    w.finished = Date.now();
    w.blocks[0].sets.forEach((t) =>
      Object.assign(t, { done: true, reps: 12, kg: 10 }),
    );
    s.sessions.push(w);
    expect(suggestion(s, e).result.sets[0].kg).toBe(10);
    w.date = shift(day(), -1);
    expect(suggestion(s, e).result.sets[0].kg).toBe(10.5);
    expect(suggestion(s, e, false).result.sets[0].kg).toBe(10);
    w.blocks[0].sets[0].done = false;
    expect(suggestion(s, e).result.sets.length).toBe(1);
  });
  it("reduces for sleep debt and switches to recovery for symptoms", () => {
    const s = fresh();
    s.logs.push({
      ...stamp(),
      kind: "Сон",
      amount: 6,
      time: "07:10",
      date: day(),
    });
    expect(readiness(s).rank).toBe(1);
    s.recovery.push({
      ...stamp(),
      date: day(),
      quality: 3,
      energy: 3,
      mood: 3,
      stress: 2,
      soreness: 1,
      alarm: true,
    });
    expect(readiness(s).rank).toBe(2);
    expect(advice(s)[0]).toContain("Прекратите");
  });
  it("pauses the deadline, clamps negative time and resumes", () => {
    const s = fresh(),
      w = start(s, plan(s), true);
    w.until = Date.now() + 5000;
    pause(w);
    expect(remaining(w, Date.now() + 12000)).toBeGreaterThan(4000);
    pause(w);
    expect(remaining(w, Date.now() + 12000)).toBe(0);
  });
});
describe("persistence", () => {
  it("rejects invalid versions, duplicate IDs and invalid nested fields", () => {
    const s = fresh();
    expect(() => parse({ ...s, version: 3 })).toThrow();
    expect(() => parse({ ...s, logs: [...s.logs, ...s.logs] })).toThrow();
    s.profile.values.height = -1;
    expect(() => parse(s)).toThrow();
  });
  it("guards formula fields and quotes in CSV", () => {
    const s = fresh();
    s.habits[0].name = '=SUM("42")';
    s.checks.push({ ...stamp(), date: day(), habit: s.habits[0].id });
    expect(csv(s)).toContain(`"'=SUM(""42"")"`);
  });
  it("migrates a real version-one object store without losing history", async () => {
    const name = "prime-test-" + id(),
      old = new Dexie(name);
    old.version(1).stores({ journal: "id" });
    const data = JSON.parse(JSON.stringify(fresh()));
    data.version = 1;
    delete data.settings.stars;
    await old.table("journal").put({ id: "local", data });
    old.close();
    const next = database(name),
      row = await next.table("journal").get("local");
    expect(parse(row.data).settings.stars).toEqual([]);
    expect(row.data.logs).toEqual(data.logs);
    await next.delete();
  });
  it("blocks stale writes and clears local state", async () => {
    const s = fresh();
    await commit(null, s);
    expect(await read()).toEqual(s);
    await expect(commit(null, fresh())).rejects.toThrow("другой вкладке");
    await commit(s, null);
    expect(await read()).toBeNull();
    await db.delete();
  });
});

import { ranking, monday } from "../src/score";
import { test as checkClub, expect as verifyClub } from "vitest";
checkClub("Зачёт по дням, граница года и лимит",()=>{
  verifyClub(monday("2027-01-01")).toBe("2026-12-28");
  const rows=["2026-12-27","2026-12-28","2026-12-28","2026-12-29","2026-12-30","2026-12-31"].map(date=>({date,at:1,complete:true,blocks:[]}));
  verifyClub(ranking([{nick:"a",rows},{nick:"b",rows:rows.slice(0,3)},{nick:"c",rows:[{...rows[2],complete:false}]}],"2027-01-01").map(m=>m.points)).toEqual([30,10,0]);
});

import {snapshot} from "../src/score";
import {bpm,applePulse} from "../src/pulse";
it("Две отметки за день дают один балл и не отправляют замеры",()=>{
  const s=fresh();
  s.quick=[1,2].map(count=>({...stamp(),name:"Отжимания",date:day(),count,reps:15,unit:"повт."}));
  s.logs.push({...stamp(),kind:"Пульс",amount:83,date:day(),time:"11:20"});
  const rows=snapshot(parse(s));
  expect(rows).toHaveLength(2);
  expect(JSON.stringify(rows)).not.toContain("Пульс");
  expect(ranking([{nick:"А",rows}])[0]).toMatchObject({points:1,days:1,sets:3});
  expect(s.sessions).toHaveLength(0);
  expect(csv(s)).toContain("Отжимания");
});
it("Уникальные продукты и готовые блюда",()=>{
  expect(new Set(baseFoods.map(f=>f.name)).size).toBe(190);
  expect(baseFoods.find(f=>f.name==="Сырники")?.kcal).toBe(216);
});
it("Пульс BLE и последний замер дня XML",async()=>{
  const readBpm=(...bytes:number[])=>bpm(new DataView(Uint8Array.from(bytes).buffer));
  expect(readBpm(0,84)).toBe(84);
  expect(readBpm(1,111,0)).toBe(111);
  expect(readBpm(1,10)).toBeNull();
  expect(readBpm(4,70)).toBeNull();
  const xml=new Blob(["12","09"].map(t=>'<Record type="HKQuantityTypeIdentifierHeartRate" startDate="2027-01-01 '+t+':00:00 +0300" value="81"/>'));
  expect(await applePulse(xml,"2026-12-29","2027-01-01")).toEqual([{date:"2027-01-01",time:"12:00",amount:81}]);
});

import {activities,validActivity,matchesExercise} from "../src/library";
import {personal} from "../src/Results";
it("Каталог без дублей, единицы и перенос старого профиля",()=>{
  expect(new Set(activities.map(a=>a.name)).size).toBe(activities.length);
  expect(validActivity("Тяга саней","м")).toBe(true);
  expect(validActivity("Отжимания","м")).toBe(false);
  expect(validActivity("Новый вид","кредит")).toBe(false);
  const s=parse(fresh());
  expect(s.settings.activeDays).toBeUndefined();
  s.settings.activeDays=4;
  s.quick=[{...stamp(),name:"Тяга саней",unit:"м",date:day(),count:2,reps:20}];
  const restored=parse(JSON.parse(JSON.stringify(s)));
  expect(personal(restored)[0].total).toBe(40);
  expect(snapshot(restored)[0].blocks[0].unit).toBe("м");
  expect(restored.settings.activeDays).toBe(4);
});

import {manual} from "../src/training";
it("Расширенный каталог доступен вручную и попадает в клуб",()=>{
  const s=fresh();
  const pick=manual.find(e=>e.name==="Тяга верхнего блока")!;
  expect(plan(s)).not.toContain(pick);
  const workout=start(s,[pick],false);
  workout.blocks[0].sets[0].done=true;
  s.sessions.push(workout);
  expect(snapshot(s)[0].blocks[0].name).toBe(pick.name);
});

import {quickValues,formatSets} from "../src/model";
it("Подходы вне плана сохраняют объём, рекорд и время в клубе и копии",()=>{
  const s=fresh();
  const entry={...stamp(),name:"Отжимания",unit:"повт.",date:day(),count:3,reps:20};
  s.quick=[entry];
  expect(quickValues(parse(s).quick![0])).toEqual([20,20,20]);
  s.quick=[{...entry,updated:entry.created+5000,perSet:[20,15,12]}];
  const saved=parse(JSON.parse(JSON.stringify(s)));
  expect(personal(saved)[0]).toMatchObject({best:20,total:47,count:3});
  const rows=snapshot(saved);
  expect(rows[0].at).toBe(entry.created);
  expect(formatSets(rows[0].blocks[0].reps)).toEqual("20 + 15 + 12 = 47");
  expect(ranking([{nick:"А",rows}])[0]).toMatchObject({points:1,sets:3});
  expect(csv(saved)).toContain('"47"');
  for(const perSet of [[20],[19,15,12],[20,15,0],[20,1.5,2]])
    expect(()=>parse({...s,quick:[{...entry,perSet}]})).toThrow();
});

import {activityStats} from "../src/score";
it("Дни и серии на границе года, без будущих записей",()=>{
  const rows=["2026-12-31","2027-01-01","2027-01-01","2027-01-05"].map(date=>({date,count:2}));
  expect(activityStats(rows,"2027-01-02")).toEqual({best:2,streak:2,totals:{month:"2027-01",current:{days:1,sets:4},all:{days:2,sets:6}}});
  expect(activityStats(rows,"2027-01-03").streak).toBe(0);
});
it("Рабочий вес остаётся в личных данных",()=>{
  const s=fresh();
  s.quick=[{...stamp(),name:"Отжимания",unit:"повт.",date:day(),count:3,reps:12,loadKg:12.5}];
  const saved=parse(JSON.parse(JSON.stringify(s)));
  expect(personal(saved)[0].kg).toBe(12.5);
  expect(csv(saved)).toContain("12.5 кг");
  expect(JSON.stringify(snapshot(saved))).not.toContain("12.5");
});

it("Блин · поиск, ручной план и обмен с клубом",()=>{
  const plates=activities.filter(a=>a.category==="Блин");
  expect(plates).toHaveLength(18);
  for(const [query,name] of [
    ["приседания с блином","Присед с блином"],
    ["вращения вокруг оси","Вращение блина вокруг своей оси"],
    ["толЧок блина перед собой","Толчок блина перед собой"],
    ["вращения корпуса","Повороты с блином"],
  ])expect(plates.find(a=>matchesExercise(a.name,a.category,query))?.name).toBe(name);
  const s=fresh();
  const added=manual.filter(e=>e.gear==="Блин");
  expect(added).toHaveLength(16);
  const w=start(s,added,false);
  for(const b of w.blocks)b.sets[0].done=true;
  s.sessions.push(w);
  expect(snapshot(parse(s))[0].blocks.map(b=>b.name)).toEqual(added.map(e=>e.name));
});

import {exerciseFocus} from "../src/library";
it("Фильтры охватывают весь каталог и сохраняют цель своей отметки",()=>{
  expect(activities).toHaveLength(188);
  for(const a of activities)expect(exerciseFocus(a).length).toBeGreaterThan(0);
  expect(exerciseFocus({name:"Спринт",unit:"м"})).toEqual(["Скорость"]);
  const s=fresh();
  s.quick=[{...stamp(),name:"Тяга саней",date:day(),unit:"м",count:1,reps:15,focus:"Сила"}];
  expect(exerciseFocus(parse(s).quick![0])).toEqual(["Сила"]);
});

import {races,duelGap} from "../src/score";
it("Дневной зачёт разделяет даты и единицы, ничья требует ещё одного повтора",()=>{
  const rows=(n:number)=>[{date:day(),at:Date.now(),complete:false,blocks:[{name:"Отжимания",reps:[n]}]}];
  const board=[{nick:"А",rows:rows(45)},{nick:"Б",rows:rows(60)}];
  const t=races(board).get("Отжимания · повт.")!;
  expect(duelGap(t,"А").need).toBe(16);
  expect(duelGap(t,"Б").need).toBe(0);
  t.set("А",60);
  expect(duelGap(t,"А").need).toBe(1);
  expect(races(board,shift(day(),1)).size).toBe(0);
});

import {victories} from "../src/score";
it("Победы только за прошедшие дни с соперником, без ничьих",()=>{
  const results=(nick:string,reps:number[])=>({nick,rows:reps.map((n,i)=>({date:shift("2027-01-04",i),at:1,complete:false,blocks:[{name:"Отжимания",reps:[n]}]}))});
  const wins=victories([results("А",[5,4,3,7]),results("Б",[4,4,5])],"2027-01-08");
  expect(wins.get("А")).toHaveLength(1);
  expect(wins.get("Б")).toHaveLength(1);
});

import {level,duelScore} from "../src/score";
import {administer} from "../hosting/prime-club-admin";
it("Опыт ограничен активными днями, дуэль считает только нужные повторы",()=>{
  expect(level(1,1000).xp).toBe(50);
  expect(level(7,105).title).toBe("Легенда");
  const s=fresh();
  s.quick=["Отжимания","Подтягивания"].map(name=>({...stamp(),name,date:day(),count:2,reps:5,unit:"повт."}));
  const [m]=ranking([{nick:"А",rows:snapshot(s)}]);
  expect(duelScore(m)).toBe(4);
  expect(duelScore(m,"Подтягивания")).toBe(10);
});
it("Для старой команды обязательно единогласие, чужой идентификатор не даёт прав",async()=>{
  const keys=["a","b","c"];
  const users=keys.map(key=>({key,nick:key,vote:"a".repeat(32)}));
  const digest=(s:string)=>s.startsWith("prime-public:")?s.slice(-1).repeat(64):"d".repeat(64);
  const removed:string[]=[];
  const kick=(actor:string)=>administer({manage:"remove",id:"b".repeat(32)},"old",actor,users,digest,key=>!!removed.push(key));
  expect((await kick("c")).status).toBe(403);
  users[1].vote="";
  expect((await kick("a")).status).toBe(403);
  users[1].vote="a".repeat(32);
  expect((await kick("a")).status).toBe(200);
  expect(removed).toEqual(["b"]);
});

import {dailyRivals,weekSeries,mergeWins,podium} from "../src/score";
import {newRecord} from "../src/Results";
import {appleSteps} from "../src/pulse";
import {stepInput,writeSteps,preserveSteps} from "../hosting/prime-club-steps";
it("Архив не удваивает воскресенье, график и главная учитывают отрыв, при ничьей нет победы",()=>{
  const date="2027-01-03";
  const member=(nick:string,n:number)=>({nick,rows:[{date,at:1,complete:false,blocks:[{name:"Отжимания",reps:[n]}]}]});
  const board=ranking([member("А",60),member("Б",45)],date);
  expect(podium(board).map(p=>p.length)).toEqual([2,0,0]);
  expect(dailyRivals(board,"Б",date)[0]).toMatchObject({need:16,nick:"А"});
  expect(weekSeries(board,"Отжимания · повт.",date)[6]?.get("А")).toBe(60);
  const win=mergeWins([],board,date);
  expect(mergeWins(win,board,date)).toEqual(win);
  expect(mergeWins(win,[],"2027-01-04")).toEqual(win);
  expect(mergeWins(win,[],"2027-05-01")).toEqual([]);
  expect(mergeWins(win,[member("А",5),member("Б",5)],date)).toEqual([]);
});
it("Новый рекорд только при улучшении",()=>{
  const r={date:day(),name:"Подтягивания",unit:"повт.",count:1,kg:0,best:5,total:5};
  expect(newRecord([], [r])).toBe("");
  expect(newRecord([r], [r])).toBe("");
  expect(newRecord([r], [{...r,best:8}])).toContain("5 → 8");
});
it("Импорт шагов разделяет источники, повторная отправка меняет дневную сумму",async()=>{
  const xml=new Blob(["Часы","Телефон","Часы"].map(n=>'<Record type="HKQuantityTypeIdentifierStepCount" sourceName="'+n+'" startDate="2027-01-01 14:00:00 +0300" value="100"/>'));
  const sources=await appleSteps(xml,"2027-01-01","2027-01-01");
  expect(sources.get("Часы")?.get("2027-01-01")).toBe(200);
  expect(sources.get("Телефон")?.get("2027-01-01")).toBe(100);
  const rows=[{extras:{stepProof:"x"}}];
  const update=stepInput.parse({date:day(),steps:6000});
  expect(writeSteps(rows,"wrong",update)).toBe(false);
  expect(writeSteps(rows,"x",update)).toBe(true);
  writeSteps(rows,"x",{...update,steps:6500});
  expect(preserveSteps(rows,"x").map(s=>s.count)).toEqual([6500]);
  expect(preserveSteps(rows,"wrong")).toEqual([]);
  expect(stepInput.safeParse({date:day(),steps:-1}).success).toBe(false);
});

import {monthlyTotals,monthKey,seasonRanks} from "../src/score";
import {programList,workload,type Program} from "../src/training";
import {weekday} from "../src/model";
it("Переход месяца, ничья в зачёте и защита истории до вступления",()=>{
  const results=monthlyTotals([
    {date:"2026-12-28",count:50},{date:"2026-12-31",count:3},{date:"2026-12-31",count:1},
    {date:"2027-01-01",count:7},{date:"2027-01-04",count:8}
  ],"2026-12-30","2027-01-02");
  expect(monthKey("2027-01-01",-1)).toBe("2026-12");
  expect(results).toEqual([{month:"2026-12",days:1,sets:4},{month:"2027-01",days:1,sets:7}]);
  const members=["А","Б","В"].map((nick,i)=>({nick,rows:[],extras:{seasons:i<2?results:[{month:"2026-12",days:1,sets:2}]}}));
  expect(seasonRanks(members,"2026-12").map(r=>r.place)).toEqual([1,1,3]);
  expect(seasonRanks(members,"2027-01")).toHaveLength(2);
  expect(monthlyTotals([],"2020-03-01","2027-02-01")).toHaveLength(13);
});
it("Программа переносится в копии, соблюдает дни отдыха и исключает отсутствующий инвентарь",()=>{
  const s=fresh(),index=weekday(day());
  expect(parse(s).settings.program).toBeUndefined();
  const program:Program={goal:"Сила",days:[index],templates:[{day:index,names:["Присед с блином","Приседание"]}]};
  s.settings.program=program;
  const saved=parse(JSON.parse(JSON.stringify(s)));
  expect(plan(saved).map(e=>e.name)).toEqual(["Приседание"]);
  expect(programList(saved,program,index).missing).toEqual(["Присед с блином"]);
  expect(programList(saved,program,(index+1)%7).title).toBe("День отдыха");
  expect(()=>parse({...s,settings:{...s.settings,program:{...program,days:[index,index]}}})).toThrow();
});
it("Тренер считает только сделанные подходы, учитывает границы недели и повторное упражнение",()=>{
  const s=fresh(),e=available(s).find(a=>a.gear==="Гантели")!;
  const w=start(s,[e],false);
  w.finished=Date.now();w.difficulty=1;w.date=shift(day(),-1);
  w.blocks[0].sets.forEach(t=>{t.done=true;t.kg=10;t.reps=12});
  s.sessions.push(w);
  s.quick=[0,-6,-7,-13,-14].map(n=>({...stamp(),name:e.name,unit:e.unit,date:shift(day(),n),count:1,reps:5}));
  expect(workload(s)).toEqual({today:1,previous:2,current:w.blocks[0].sets.length+2});
  expect(suggestion(s,e).reason).toContain("вне плана");
  s.quick.shift();
  expect(suggestion(s,e).result.sets[0].kg).toBe(10);
});

import {book,career,matchScore,recordAlerts,title} from "../src/competition";
describe("Карьера, рекорды и сроки дуэлей",()=>{
  const today="2027-01-02",name="Отжимания";
  const mark={name,unit:"повт.",date:today,count:1,total:20,best:20};
  const row=(n:number,date=today)=>({date,at:1,complete:false,blocks:[{name,reps:[n]}]});
  const alpha={nick:"А",rows:[row(10),row(10),row(13,"2027-01-01")]};
  const beta={nick:"Б",rows:[row(13)]};
  it("ограничивает опыт по дням и сохраняет лучшую серию после паузы",()=>{
    const r=career([{...mark,count:25,total:500},{...mark,date:shift(today,-1)},{...mark,date:shift(today,-2)},{...mark,date:shift(today,1)}],today);
    expect([r.chain,r.best,r.days,r.credit,title(r).xp]).toEqual([3,3,3,17,94]);
    expect(title(career(Array.from({length:3},(_,i)=>({...mark,date:shift(today,-i),count:15})),today)).name).toBe("Атлет");
    expect(career([{...mark,date:shift(today,-2)}],today).chain).toBe(0);
  });
  it("отделяет подход от суммы, включает ничьи и скрывает историю по умолчанию",()=>{
    expect(book([alpha,beta],false,"best",today)[0].winners).toEqual(["А","Б"]);
    expect(book([alpha,beta],false,"volume",today)[0].top).toBe(20);
    expect(book([alpha,beta],true,"best",today)).toEqual([]);
    const c=career([{...mark,date:"2026-03-01"},mark,mark],today);
    expect(book([{...beta,extras:{career:c}}],true,"volume",today)[0].top).toBe(40);
    expect(c.records[0]).toEqual({name,unit:"повт.",volume:40,best:20});
  });
  it("сообщает об обгоне рекорда один раз",()=>{
    const after=[alpha,{...beta,rows:[row(14)]}];
    expect(recordAlerts([alpha,beta],after,"А",today)).toHaveLength(1);
    expect(recordAlerts(after,after,"А",today)).toEqual([]);
  });
  it("отбирает календарный период и сохраняет старые недельные вызовы",()=>{
    const c={id:id(),week:monday(today),to:"Б",target:15};
    const m=ranking([alpha],today)[0];
    expect(matchScore(m,c,today)).toBe(3);
    expect(matchScore(m,{...c,exercise:name},today)).toBe(33);
    expect(matchScore(m,{...c,start:today,end:today,exercise:name},today)).toBe(20);
    expect(matchScore(m,{...c,end:"2027-01-01",start:c.week},today)).toBe(1);
  });
  it("отличает отсутствие данных браслета от нулевого результата",()=>{
    const c={id:id(),week:monday(today),to:"Б",target:10000,steps:true,start:today,end:today};
    const m=ranking([alpha],today)[0];
    expect(matchScore(m,c,today)).toBeNull();
    const entry={date:today,count:0,source:"Health Connect" as const,updated:1};
    expect(matchScore({...m,extras:{steps:[entry,{...entry,date:shift(today,-1),count:500}]}},c,today)).toBe(0);
  });
});
