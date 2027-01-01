import {useState} from "react";
import {Plus} from "lucide-react";
import {activities} from "./library";
import {day,stamp,showDate} from "./model";
import {useApp,Modal} from "./ui";

export function Quick({shared}:{shared:boolean}){
  const {s,save}=useApp();
  const [visible,show]=useState(false),[busy,wait]=useState(false);
  const [name,pick]=useState(s.quick?.at(-1)?.name??"Отжимания");
  const item=activities.find(a=>a.name===name)??activities[0];
  const [amount,change]=useState(String(item.reps)),[count,sets]=useState("1");
  const history=[...(s.quick??[])].reverse();
  return <>
    <button aria-label="Отметить упражнение" className="clubLink" onClick={()=>show(true)}><Plus/>Отметить упражнение<span>Без тренировки</span></button>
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
