import type {Member} from "./score";
import {useState} from "react";
import {Plus} from "lucide-react";
import {activities} from "./library";
import {day,stamp,showDate} from "./model";
import {useApp,Modal} from "./ui";

export function Quick({shared,showToday,confirmed,status}:{
  shared:boolean;showToday:boolean;confirmed?:Member["rows"];status:string;
}){
  const {s,save}=useApp();
  const [visible,show]=useState(false),[busy,wait]=useState(false);
  const [name,pick]=useState(s.quick?.at(-1)?.name??"Отжимания");
  const item=activities.find(a=>a.name===name)??activities[0];
  const [amount,change]=useState(String(item.reps)),[count,sets]=useState("1");
  const history=[...(s.quick??[])].reverse();
  const [all,expand]=useState(false);
  const today=day();
  const recent=history.filter(q=>q.date===today);
  function delivery(q:typeof history[number]){
    if(!shared)return "Только у тебя";
    if(confirmed?.some(r=>r.quick&&r.at===q.updated&&r.date===q.date&&
        r.blocks.some(b=>b.name===q.name&&b.reps.length===q.count&&b.reps.every(n=>n===q.reps))))return "В клубе";
    if(status.startsWith("Срок"))return "Нужен вход в клуб";
    return status.startsWith("Нет связи")?"Нет связи · сохранено на телефоне":"На телефоне · ждём подтверждения";
  }
  return <>
    <button aria-label="Отметить упражнение" className="clubLink" onClick={()=>show(true)}><Plus/>Отметить упражнение<span>Вне плана</span></button>
    {showToday&&recent.length>0&&<section className="extras" aria-label="Сегодня вне плана">
      <h3>Вне плана сегодня · {recent.length}</h3>
      {(all?recent:recent.slice(0,3)).map(q=><div className="line" key={q.id}>
        <div className="grow">
          <b>{q.name}</b>
          <div>{q.count>1&&<>{q.count} × {q.reps} = </>}{q.count*q.reps} {q.unit}</div>
          <small>{new Date(q.updated).toLocaleTimeString("ru",{hour:"2-digit",minute:"2-digit"})} · {delivery(q)}</small>
        </div>
        <button type="button" className="link" onClick={()=>{
          pick(q.name);sets(String(q.count));change(String(q.reps));show(true);
        }}>Повторить</button>
      </div>)}
      {recent.length>3&&<button aria-expanded={all} onClick={()=>expand(!all)}>{all?"Свернуть":"Все отметки за сегодня"}</button>}
    </section>}
    {visible&&<Modal close={()=>show(false)}>
      <h2>Отметить упражнение</h2>
      <form className="stack" onSubmit={async e=>{
        e.preventDefault();
        if(busy)return;
        wait(true);
        const ok=await save(d=>{
          (d.quick??=[]).push({...stamp(),date:day(),name:item.name,unit:item.unit,reps:Number(amount),count:Number(count)});
        },shared?"Сохранено · отправим в клуб при связи":"Упражнение сохранено");
        wait(false);
        if(ok)show(false);
      }}>
        <label>Упражнение<select value={item.name} onChange={e=>{
          const next=activities.find(a=>a.name===e.target.value)!;
          pick(next.name);change(String(next.reps));sets("1");
        }}>{[...activities].sort((a,b)=>a.name.localeCompare(b.name,"ru")).map(a=><option key={a.name}>{a.name}</option>)}</select></label>
        <div className="row">
          <label className="grow">Подходов<input type="number" inputMode="numeric" min="1" max="12" required value={count} onChange={e=>sets(e.target.value)}/></label>
          <label className="grow">За подход, {item.unit}<input required type="number" inputMode="numeric" min="1" max="9999" value={amount} onChange={e=>change(e.target.value)}/></label>
        </div>
        <small>{shared?"Клуб увидит упражнение, время и результат.":"Сохранится на телефоне. После вступления в клуб команда увидит отметки текущей недели."}</small>
        <button className="primary" disabled={busy}>Выполнено · {Number(amount)*Number(count)} {item.unit}</button>
      </form>
      {history.length>0&&<details><summary>Мои отметки ({history.length})</summary>
        {history.map(q=><div className="line" key={q.id}>
          <div className="grow">{q.name}<small>{showDate(q.date)} · {new Date(q.updated).toLocaleTimeString("ru")} · {q.count} × {q.reps} {q.unit}</small></div>
          <button disabled={busy} onClick={async()=>{
            if(!confirm("Убрать отметку из дневника и ленты клуба?"))return;
            wait(true);await save(d=>{d.quick=d.quick?.filter(x=>x.id!==q.id)});wait(false);
          }}>Убрать</button>
        </div>)}
      </details>}
    </Modal>}
  </>;
}
