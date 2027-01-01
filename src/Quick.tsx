import type {Member} from "./score";
import {useState} from "react";
import {Plus} from "lucide-react";
import {activities,normalize,validName,unitsQuick,validActivity,unitOf} from "./library";
import {day,stamp,showDate} from "./model";
import {useApp,Modal} from "./ui";

export function Quick({shared,showToday,confirmed,status}:{
  shared:boolean;showToday:boolean;confirmed?:Member["rows"];status:string;
}){
  const {s,save}=useApp();
  const [visible,show]=useState(false),[busy,wait]=useState(false);
  const history=[...(s.quick??[])].reverse();
  const personal=history.filter(q=>validActivity(q.name,q.unit)&&!activities.some(a=>a.name===q.name));
  const choices=[...activities,...[...new Map(personal.map(q=>[q.name,{name:q.name,unit:q.unit,reps:q.reps,category:"Мои"}])).values()]];
  const [name,pick]=useState(history[0]?.name??"Отжимания");
  const [search,query]=useState(""),[category,group]=useState("Все");
  const [own,custom]=useState(false),[title,rename]=useState(""),[unit,measure]=useState("повт.");
  const matches=choices.filter(a=>(category==="Все"||a.category===category)&&
    normalize(search).split(" ").every(w=>normalize(a.name+" "+a.category).includes(w.replace(/(ия|ие|ые|ая|ья)$/u,""))));
  const selected=matches.find(a=>a.name===name)??matches[0];
  const item=own?{name:title.trim().replace(/\s+/g," "),unit}:selected??{name:"",unit:"повт."};
  const duplicate=own&&choices.find(a=>normalize(a.name)===normalize(item.name));
  const allowed=!!item.name&&!duplicate&&validActivity(item.name,item.unit);
  const [amount,change]=useState(String(choices.find(a=>a.name===name)?.reps??10)),[count,sets]=useState("1");
  function choose(next:string){
    const a=choices.find(x=>x.name===next);
    if(!a)return;
    custom(false);query("");group("Все");pick(a.name);change(String(a.reps));sets("1");
  }
  const [all,expand]=useState(false);
  const today=day();
  const recent=history.filter(q=>q.date===today);
  function delivery(q:typeof history[number]){
    if(!shared)return "Только у тебя";
    if(confirmed?.some(r=>r.quick&&r.at===q.updated&&r.date===q.date&&
        r.blocks.some(b=>b.name===q.name&&unitOf(b)===q.unit&&b.reps.length===q.count&&b.reps.every(n=>n===q.reps))))return "В клубе";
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
          choose(q.name);sets(String(q.count));change(String(q.reps));show(true);
        }}>Повторить</button>
      </div>)}
      {recent.length>3&&<button aria-expanded={all} onClick={()=>expand(!all)}>{all?"Свернуть":"Все отметки за сегодня"}</button>}
    </section>}
    {visible&&<Modal close={()=>show(false)}>
      <h2>Отметить упражнение</h2>
      <form className="stack" onSubmit={async e=>{
        e.preventDefault();
        if(busy||!allowed)return;
        wait(true);
        const ok=await save(d=>{
          (d.quick??=[]).push({...stamp(),date:day(),name:item.name,unit:item.unit,reps:Number(amount),count:Number(count)});
        },shared?"Сохранено · отправим в клуб при связи":"Упражнение сохранено");
        wait(false);
        if(ok){pick(item.name);custom(false);query("");group("Все");rename("");show(false);}
      }}>
        <div className="wrap">
          <button type="button" aria-pressed={!own} onClick={()=>custom(false)}>Каталог · {choices.length}</button>
          <button type="button" aria-pressed={own} onClick={()=>{custom(true);rename(search);change("");sets("1")}}>Своё упражнение</button>
        </div>
        {own?<>
          <label>Название упражнения<input required maxLength={60} value={title} placeholder="Например, тяга саней" onChange={e=>rename(e.target.value)}/></label>
          <label>Единица измерения<select value={unit} onChange={e=>measure(e.target.value)}>{unitsQuick.map(u=><option key={u}>{u}</option>)}</select></label>
          {duplicate?<button type="button" onClick={()=>choose(duplicate.name)}>Уже есть · выбрать «{duplicate.name}»</button>:
            <small>{title&&!validName(item.name)?"Начни с буквы или цифры. Убери специальные символы.":"После сохранения ищи упражнение в группе «Мои». Название будет видно клубу."}</small>}
        </>:<>
          {history.length>0&&<div className="wrap">{[...new Set(history.map(q=>q.name))].slice(0,3).map(n=><button className="link" type="button" key={n} onClick={()=>choose(n)}>{n}</button>)}</div>}
          <input type="search" aria-label="Поиск упражнения" placeholder="Найти упражнение" value={search} onChange={e=>{query(e.target.value);pick("");change("");sets("1")}}/>
          <select aria-label="Группа упражнений" value={category} onChange={e=>{group(e.target.value);pick("");change("");sets("1")}}>
            {["Все",...new Set(choices.map(a=>a.category))].map(g=><option key={g}>{g}</option>)}
          </select>
          {selected?<label>Упражнение<select value={item.name} onChange={e=>choose(e.target.value)}>
            {[...matches].sort((a,b)=>a.name.localeCompare(b.name,"ru")).map(a=><option key={a.name}>{a.name}</option>)}
          </select></label>:<small>Совпадений нет. Выбери «Своё упражнение» или сбрось фильтр.</small>}
        </>}
        <div className="row">
          <label className="grow">Подходов<input type="number" inputMode="numeric" min="1" max="12" required value={count} onChange={e=>sets(e.target.value)}/></label>
          <label className="grow">За подход, {item.unit}<input required type="number" inputMode="numeric" min="1" max="9999" value={amount} onChange={e=>change(e.target.value)}/></label>
        </div>
        <small>{shared?"Клуб увидит упражнение, время и результат.":"Сохранится на телефоне. После вступления в клуб команда увидит отметки текущей недели."}</small>
        <button className="primary" disabled={busy||!allowed||!Number(amount)||!Number(count)}>Выполнено · {Number(amount)*Number(count)} {item.unit}</button>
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
