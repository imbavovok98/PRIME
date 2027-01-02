import {useState,useMemo} from "react";
import {CalendarDays} from "lucide-react";
import {day,shift,weekday,showDate} from "./model";
import {personal} from "./Results";
import {useApp} from "./ui";

export function ActivityYear(){
  const {s}=useApp();
  const today=day(),thisYear=today.slice(0,4);
  const [picked,select]=useState(today);
  const year=picked.slice(0,4);
  const all=useMemo(()=>personal(s),[s]);
  const years=[...new Set([thisYear,String(+thisYear-1),...all.filter(r=>r.date<=today).map(r=>r.date.slice(0,4))])].sort().reverse();
  const totals=new Map<string,number>();
  for(const r of all)if(r.date<=today&&r.date.startsWith(year))totals.set(r.date,(totals.get(r.date)??0)+r.count);
  const cells=Array.from({length:12},(_,i)=>{
    const prefix=year+"-"+String(i+1).padStart(2,"0");
    const start=prefix+"-01";
    return {start,label:new Date(start+"T12:00").toLocaleDateString("ru",{month:"long"}),
      dates:Array.from({length:new Date(+year,i+1,0).getDate()},(_,j)=>shift(start,j))};
  });
  const chosen=all.filter(r=>r.date===picked);
  return <section className="activityYear stack">
    <div className="row"><h2><CalendarDays/> Карта активности</h2>
      <select aria-label="Год активности" value={year} onChange={e=>select(e.target.value===thisYear?today:e.target.value+"-01-01")}>
        {years.map(n=><option key={n}>{n}</option>)}
      </select>
    </div>
    <b>Активных дней · {totals.size} · Подходов · {[...totals.values()].reduce((a,b)=>a+b,0)}</b>
    <div className="yearGrid">{cells.map(m=><div key={m.start}>
      <small>{m.label} · {m.dates.filter(d=>totals.has(d)).length}</small>
      <div className="monthGrid">{m.dates.map((date,i)=>{
        const n=totals.get(date)??0;
        const label=showDate(date)+" · подходов "+n;
        return <button key={date} style={i===0?{gridColumnStart:weekday(date)+1}:undefined} disabled={date>today}
          data-volume={n===0?0:n<=3?1:n<=8?2:3} aria-label={label} title={label} aria-pressed={date===picked} onClick={()=>select(date)}/>;
      })}</div>
    </div>)}</div>
    <div className="wrap activityKey">{["Нет","1–3","4–8","9+"].map((n,i)=><small key={i}><i data-volume={i}/>{n}</small>)}<small>подходов в день</small></div>
    <div className="compare">
      <label>День на карте<input type="date" min={year+"-01-01"} max={year===thisYear?today:year+"-12-31"} value={picked} onChange={e=>{if(e.target.value&&e.target.validity.valid)select(e.target.value)}}/></label>
      {!chosen.length&&<small>Нет отмеченных подходов</small>}
      {chosen.map((r,i)=><div className="row" key={i}><span>{r.name}</span><b>{r.count} подх. · {r.total} {r.unit}</b></div>)}
    </div>
    <small>Карта учитывает тренировку и отдельные упражнения. Нажми на день, чтобы увидеть записи. Период других графиков на карту не влияет.</small>
  </section>;
}
