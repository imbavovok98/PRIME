import {useState} from "react";
import {CalendarDays} from "lucide-react";
import {day,weekday,week,shift,showDate} from "./model";
import {type Program,type Exercise,programList,workload} from "./training";
import {useApp} from "./ui";

export function ProgramPanel({list,apply,reset,rest,alarm,adapt}:{
  list:Exercise[];apply:(items:Exercise[])=>void;reset:()=>void;rest:boolean;alarm:boolean;adapt:boolean
}){
  const {s,save}=useApp();
  const active=s.settings.program;
  const [goal,choose]=useState<Program["goal"]>(active?.goal??"Общая форма");
  const [days,select]=useState<number[]>(active?.days??[0,2,4]);
  const today=day(),index=weekday(today);
  const [slot,pick]=useState(index);
  const config={goal,days,templates:active?.templates??[]};
  const pending=!active||goal!==active.goal||days.join()!==active.days.join();
  const preview=programList(s,config,slot);
  const scheduled=active?programList(s,active,index):undefined;
  const load=workload(s),start=shift(today,-index);
  async function store(program?:Program){
    if(await save(d=>{d.settings.program=program;d.settings.updated=Date.now()},program?"Программа сохранена":"Возвращён базовый план"))reset();
  }
  return <section className="stack programPanel">
    <h2><CalendarDays/> Моя программа</h2>
    <b>{active?active.goal+" · "+active.days.map(n=>week[n]).join(", "):"Базовый план"}</b>
    {active&&scheduled&&<small>Сегодня · {scheduled.title}{!active.days.includes(index)?" · в списке только разминка по желанию":""}</small>}
    {scheduled&&scheduled.missing.length>0&&<small>По профилю недоступны · {scheduled.missing.join(", ")}</small>}
    <details>
      <summary>Настроить программу</summary>
      <div className="stack">
        <label>Цель программы<select value={goal} onChange={e=>choose(e.target.value as Program["goal"])}>
          {["Общая форма","Сила","Выносливость","Подвижность"].map(g=><option key={g}>{g}</option>)}
        </select></label>
        <small>Выбери дни занятий. В остальные дни предлагается только разминка. Автоподбор учитывает профиль и сегодняшние отметки. Свой набор имеет приоритет.</small>
        <div className="programDays">{week.map((name,i)=><button key={i} aria-pressed={days.includes(i)} onClick={()=>{
          select(days.includes(i)?days.filter(n=>n!==i):[...days,i].sort((a,b)=>a-b));pick(i);
        }}>{name}</button>)}</div>
        <button className="primary" disabled={!days.length||!pending} onClick={()=>store(config)}>Сохранить программу</button>
        <label>Просмотр дня<select value={slot} onChange={e=>pick(+e.target.value)}>
          {week.map((n,i)=><option key={i} value={i}>{n} · {showDate(shift(start,i))}</option>)}
        </select></label>
        <div className="compare"><b>{preview.title}</b><ol>{preview.list.map((e,i)=><li key={i}>{e.name}</li>)}</ol>
          {preview.missing.length>0&&<small>Проверь инвентарь · {preview.missing.join(", ")}</small>}
        </div>
        <button disabled={pending||rest||alarm||!preview.list.length} onClick={()=>apply(preview.list)}>Взять этот список на сегодня</button>
        <small>Измени список ниже и закрепи его за выбранным днём. Сохраняются названия, объём рассчитывается заново. Для ручных упражнений проверяй инвентарь.</small>
        <button disabled={pending||rest||alarm||!days.includes(slot)||!list.length||list.length>50} onClick={()=>{
          if(config.templates.some(t=>t.day===slot)&&!confirm("Заменить сохранённый набор на "+week[slot]+"?"))return;
          void store({...config,templates:[...config.templates.filter(t=>t.day!==slot),{day:slot,names:list.map(e=>e.name)}]});
        }}>Закрепить список · {week[slot]}</button>
        {config.templates.some(t=>t.day===slot)&&<button disabled={pending} onClick={()=>store({...config,templates:config.templates.filter(t=>t.day!==slot)})}>Вернуть автоподбор на {week[slot]}</button>}
        {active&&<button onClick={()=>{if(confirm("Убрать программу и сохранённые наборы? История останется."))void store()}}>Отключить программу</button>}
      </div>
    </details>
    <div className="coachLoad">
      <small>ТРЕНЕР · ПОДХОДЫ ЗА 7 ДНЕЙ</small>
      <div className="row"><strong>{load.current}</strong><span>Предыдущие 7 дней · {load.previous}</span></div>
      <small>Сегодня · {load.today} подх. Включены тренировки и быстрые отметки.</small>
      {load.previous>0&&load.current>load.previous&&adapt&&<small>Объём вырос. Автоматическую прибавку после лёгкой тренировки пропускаем.</small>}
      <p>{alarm?"Старт заблокирован по самочувствию.":!adapt?"Коррекция объёма выключена.":rest?"План заменён восстановительной разминкой.":load.today?"Повторные упражнения учитывают уже отмеченные вне плана подходы.":"Под каждым упражнением указано, как выбран объём."}</p>
    </div>
  </section>;
}
