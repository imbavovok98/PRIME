import {useState} from "react";
import {useApp} from "./ui";
import {day,fmt,now,showDate,stamp,units} from "./model";

export const measures=["Вес","Талия","Живот","Бёдра","Грудь","Рука","Бедро","Голень","Шея"] as const;
const tips=["На одних весах в одинаковых условиях","Между нижним ребром и тазовой костью","На уровне пупка","Вокруг ягодиц по самой широкой части","По широкой части на спокойном выдохе","Середина расслабленной руки","Одно бедро, каждый раз на той же высоте","Самая широкая часть икры","Лента чуть ниже кадыка"];
type Kind=typeof measures[number];
export function Body(){
  const {s,save,close}=useApp();
  const [date,setDate]=useState(day());
  const [edits,set]=useState<Partial<Record<Kind,string>>>({});
  const changed=Object.keys(edits).length>0;
  const entries=measures.map((kind,i)=>{
    const rows=s.logs.filter(r=>r.kind===kind&&r.date<=date)
      .sort((a,b)=>b.date.localeCompare(a.date)||b.updated-a.updated);
    const current=rows.find(r=>r.date===date);
    const last=rows.find(r=>r.date<date);
    const value=edits[kind]??String(current?.amount??"");
    const delta=last&&value?Number(value)-last.amount:null;
    return {kind,current,last,value,delta,tip:tips[i]};
  });
  return <>
    <h2>Замеры тела</h2>
    <label>Дата замеров<input type="date" required max={day()} value={date} onChange={e=>{
      if(changed&&!confirm("Сменить дату и сбросить правки?"))return;
      setDate(e.target.value);set({});
    }}/></label>
    <small>Заполни только нужные строки. Для руки и ноги выбирай одну и ту же сторону. Замеры видны только тебе.</small>
    <form className="stack" onSubmit={async e=>{
      e.preventDefault();
      if(entries.some(r=>r.current&&!r.value)&&!confirm("Удалить очищенные записи за выбранную дату?"))return;
      if(await save(d=>{
        for(const {kind,current,value} of entries){
          if(edits[kind]===undefined)continue;
          if(current&&!value)d.logs=d.logs.filter(r=>r.id!==current.id);
          else if(current)Object.assign(d.logs.find(r=>r.id===current.id)!,{amount:Number(value),updated:Date.now()});
          else if(value)d.logs.push({...stamp(),kind,date,time:now(),amount:Number(value)});
        }
      },"Замеры сохранены"))close();
    }}>
      {entries.map(({kind,last,value,tip,delta})=><div key={kind} className="measure">
        <div><b>{kind}, {units[kind]}</b><small>{tip}</small>
          {last&&<small>{showDate(last.date)} · {fmt(last.amount)} {delta!==null&&<strong> → {delta>0?"+":""}{fmt(delta)} {units[kind]}</strong>}</small>}
        </div>
        <input aria-label={kind+", "+units[kind]} type="number" step="0.1" inputMode="decimal" min={kind==="Вес"?30:0.1}
          max={kind==="Вес"?500:["Талия","Живот","Грудь","Бёдра"].includes(kind)?400:200}
          value={value} placeholder={last?fmt(last.amount):"—"} onChange={e=>set({...edits,[kind]:e.target.value})}/>
      </div>)}
      <button disabled={!changed||!date||date>day()} className="primary">Сохранить замеры</button>
    </form>
  </>;
}
