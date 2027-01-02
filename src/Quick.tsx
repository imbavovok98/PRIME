import {FocusFilter} from "./FocusFilter";
import {exerciseFocus,focuses,type Focus} from "./library";
import type {Member} from "./score";
import {useState} from "react";
import {Plus} from "lucide-react";
import {activities,matchesExercise,normalize,validName,unitsQuick,validActivity,unitOf} from "./library";
import {day,stamp,showDate,quickValues,sum,formatSets,type QuickEntry} from "./model";
import {useApp,Modal} from "./ui";

export function Quick({shared,showToday,confirmed,status,arena}:{
  arena?:(answer:(name:string)=>void)=>import("react").ReactNode;
  shared:boolean;showToday:boolean;confirmed?:Member["rows"];status:string;
}){
  const {s,save}=useApp();
  const [visible,show]=useState(false),[busy,wait]=useState(false);
  const history=[...(s.quick??[])].reverse();
  const personal=history.filter(q=>validActivity(q.name,q.unit)&&!activities.some(a=>a.name===q.name));
  const choices=[...activities,...[...new Map(personal.map(q=>[q.name,{name:q.name,unit:q.unit,reps:q.reps,category:"Мои",focus:personal.find(x=>x.name===q.name)?.focus}])).values()]];
  const [name,pick]=useState(history[0]?.name??"Отжимания");
  const [search,query]=useState(""),[category,group]=useState("Все");
  const [own,custom]=useState(false),[title,rename]=useState(""),[unit,measure]=useState("повт.");
  const [focus,goal]=useState<Focus|"">("");
  const matches=choices.filter(a=>(category==="Все"||a.category===category)&&
    (!focus||exerciseFocus(a).includes(focus))&&matchesExercise(a.name,a.category,search));
  const selected=matches.find(a=>a.name===name)??matches[0];
  const item=own?{name:title.trim().replace(/\s+/g," "),unit}:selected??{name:"",unit:"повт."};
  const duplicate=own&&choices.find(a=>normalize(a.name)===normalize(item.name));
  const allowed=!!item.name&&!duplicate&&validActivity(item.name,item.unit);
  const [amount,change]=useState(String(choices.find(a=>a.name===name)?.reps??10)),[count,sets]=useState("1");
  const [weight,weigh]=useState("");
  const [editing,edit]=useState<QuickEntry|null>(null);
  const [individual,split]=useState<string[]|null>(null);
  const countNumber=Number(count);
  const values=individual?.map(Number)??(Number.isInteger(countNumber)&&countNumber>0&&countNumber<=12?Array<number>(countNumber).fill(Number(amount)):[]);
  const ready=allowed&&values.length>0&&values.every(n=>Number.isInteger(n)&&n>=1&&n<=9999);
  function close(){weigh("");show(false);edit(null);split(null);custom(false);query("");group("Все");goal("");rename("");sets("1")}
  function loadEntry(q:QuickEntry,correct:boolean){
    choose(q.name);weigh(q.loadKg?String(q.loadKg):"");sets(String(q.count));change(String(q.reps));
    split(q.perSet?.map(String)??null);edit(correct?q:null);show(true);
  }
  function choose(next:string){
    weigh("");split(null);
    const a=choices.find(x=>x.name===next);
    if(!a)return;
    custom(false);query("");group("Все");goal("");pick(a.name);change(String(a.reps));sets("1");
  }
  const [all,expand]=useState(false);
  const today=day();
  const recent=history.filter(q=>q.date===today);
  function delivery(q:typeof history[number]){
    if(!shared)return "Только у тебя";
    if(confirmed?.some(r=>r.quick&&r.at===q.created&&r.date===q.date&&
        r.blocks.some(b=>b.name===q.name&&unitOf(b)===q.unit&&b.reps.length===q.count&&b.reps.every((n,i)=>n===(q.perSet?.[i]??q.reps)))))return "В клубе";
    if(status.startsWith("Срок"))return "Нужен вход в клуб";
    return status.startsWith("Нет связи")?"Нет связи · сохранено на телефоне":"На телефоне · ждём подтверждения";
  }
  return <>
    <button aria-label="Отметить упражнение" className="clubLink" onClick={()=>show(true)}><Plus/>Отметить упражнение<span>Вне плана</span></button>
    {arena?.(next=>{choose(next);change("");edit(null);show(true)})}
    {showToday&&recent.length>0&&<section className="extras" aria-label="Сегодня вне плана">
      <h3>Вне плана сегодня · {recent.length}</h3>
      {(all?recent:recent.slice(0,3)).map(q=><div className="line" key={q.id}>
        <div className="grow">
          <b>{q.name}</b>
          <div>{formatSets(quickValues(q))} {q.unit}{q.loadKg?" · "+q.loadKg+" кг":""}</div>
          <small>{new Date(q.created).toLocaleTimeString("ru",{hour:"2-digit",minute:"2-digit"})} · {delivery(q)}</small>
        </div>
        <div style={{display:"grid"}}>
          <button type="button" className="link" onClick={()=>loadEntry(q,false)}>Повторить</button>
          <button type="button" className="link" aria-label={"Исправить "+q.name} onClick={()=>loadEntry(q,true)}>Исправить</button>
        </div>
      </div>)}
      {recent.length>3&&<button aria-expanded={all} onClick={()=>expand(!all)}>{all?"Свернуть":"Все отметки за сегодня"}</button>}
    </section>}
    {visible&&<Modal close={close}>
      <h2>{editing?"Исправить отметку":"Отметить упражнение"}</h2>
      <form className="stack" onSubmit={async e=>{
        e.preventDefault();
        if(busy||!ready)return;
        wait(true);
        const ok=await save(d=>{
          const fields={focus:own?focus||undefined:personal.find(q=>q.name===item.name)?.focus,loadKg:item.unit==="повт."&&Number(weight)>0?Number(weight):undefined,name:item.name,unit:item.unit,reps:values[0],count:values.length,perSet:individual?values:undefined};
          if(editing){
            const entry=d.quick?.find(q=>q.id===editing.id);
            if(!entry)throw Error("Запись удалена");
            Object.assign(entry,fields,{updated:Date.now()});
          }else (d.quick??=[]).push({...stamp(),date:day(),...fields});
        },editing?"Отметка исправлена":shared?"Сохранено · отправим в клуб при связи":"Упражнение сохранено");
        wait(false);
        if(ok){pick(item.name);close()}
      }}>
        <div className="wrap">
          <button type="button" aria-pressed={!own} onClick={()=>custom(false)}>Каталог · {choices.length}</button>
          <button type="button" aria-pressed={own} onClick={()=>{custom(true);rename(search);weigh("");change("");sets("1");split(null)}}>Своё упражнение</button>
        </div>
        {own?<>
          <label>Название упражнения<input required maxLength={60} value={title} placeholder="Например, тяга саней" onChange={e=>rename(e.target.value)}/></label>
          <label>Единица измерения<select value={unit} onChange={e=>measure(e.target.value)}>{unitsQuick.map(u=><option key={u}>{u}</option>)}</select></label>
          <label>Цель упражнения<select value={focus} onChange={e=>goal(e.target.value as Focus|"")}><option value="">По единице измерения</option>{focuses.map(f=><option key={f}>{f}</option>)}</select></label>
          {duplicate?<button type="button" onClick={()=>choose(duplicate.name)}>Уже есть · выбрать «{duplicate.name}»</button>:
            <small>{title&&!validName(item.name)?"Начни с буквы или цифры. Убери специальные символы.":"После сохранения ищи упражнение в группе «Мои». Название будет видно клубу."}</small>}
        </>:<>
          {!editing&&history.length>0&&<div className="wrap">{[...new Set(history.map(q=>q.name))].slice(0,3).map(n=><button className="link" type="button" key={n} onClick={()=>choose(n)}>{n}</button>)}</div>}
          <FocusFilter label="Цель быстрой отметки" value={focus} change={f=>{goal(f);pick("");weigh("");change("");sets("1");split(null)}}/>
          <input type="search" aria-label="Поиск упражнения" placeholder="Найти упражнение" value={search} onChange={e=>{query(e.target.value);pick("");weigh("");change("");sets("1");split(null)}}/>
          <select aria-label="Группа упражнений" value={category} onChange={e=>{group(e.target.value);pick("");weigh("");change("");sets("1");split(null)}}>
            {["Все",...new Set(choices.map(a=>a.category))].map(g=><option key={g}>{g}</option>)}
          </select>
          {selected?<label>Упражнение<select value={item.name} onChange={e=>choose(e.target.value)}>
            {[...matches].sort((a,b)=>a.name.localeCompare(b.name,"ru")).map(a=><option key={a.name}>{a.name}</option>)}
          </select></label>:<small>Совпадений нет. Выбери «Своё упражнение» или сбрось фильтр.</small>}
        </>}
        <div className="wrap">
          <button type="button" aria-pressed={!individual} onClick={()=>{
            if(!individual)return;
            if(individual.some(n=>n!==individual[0])&&!confirm("Использовать первое значение для всех подходов?"))return;
            change(individual[0]);sets(String(individual.length));split(null);
          }}>Одинаковые</button>
          <button type="button" aria-pressed={!!individual} onClick={()=>{
            if(!individual)split(Array<string>(values.length||1).fill(amount));
          }}>По подходам</button>
        </div>
        {individual?<div className="stack">
          {individual.map((n,i)=><div className="row" key={i}>
            <label className="grow">Подход {i+1}, {item.unit}<input required type="number" inputMode="numeric" min="1" max="9999" value={n} onChange={e=>split(individual.map((v,j)=>i===j?e.target.value:v))}/></label>
            <button type="button" disabled={individual.length===1} aria-label={"Убрать подход "+(i+1)} onClick={()=>split(individual.filter((_,j)=>i!==j))}>−</button>
          </div>)}
          <button type="button" disabled={individual.length>=12} onClick={()=>split([...individual,""])}>Добавить подход</button>
        </div>:<div className="row">
          <label className="grow">Подходов<input type="number" inputMode="numeric" min="1" max="12" required value={count} onChange={e=>sets(e.target.value)}/></label>
          <label className="grow">За подход, {item.unit}<input required type="number" inputMode="numeric" min="1" max="9999" value={amount} onChange={e=>change(e.target.value)}/></label>
        </div>}
        {item.unit==="повт."&&<label>Рабочий вес, кг<input type="number" step="0.01" min="0" max="500" inputMode="decimal" placeholder="Без веса" value={weight} onChange={e=>weigh(e.target.value)}/>
          <small>Один вес для всех подходов. Только в личном дневнике.{Number(weight)>0&&ready?" Объём · "+(sum(values)*Number(weight)).toLocaleString("ru")+" кг":""}</small></label>}
        <small>{shared?"Клуб увидит упражнение, время и результат.":"Сохранится на телефоне. После вступления в клуб команда увидит отметки текущей недели."}</small>
        <button className="primary" disabled={busy||!ready}>{editing?"Сохранить":"Выполнено"} · {ready?sum(values):0} {item.unit}</button>
      </form>
      {history.length>0&&<details><summary>Мои отметки ({history.length})</summary>
        {history.map(q=><div className="line" key={q.id}>
          <div className="grow">{q.name}<small>{showDate(q.date)} · {new Date(q.created).toLocaleTimeString("ru")} · {formatSets(quickValues(q))} {q.unit}{q.loadKg?" · "+q.loadKg+" кг":""}</small></div>
          <button disabled={busy} onClick={()=>loadEntry(q,true)}>Исправить</button>
          <button disabled={busy} onClick={async()=>{
            if(!confirm("Убрать отметку из дневника и ленты клуба?"))return;
            wait(true);await save(d=>{d.quick=d.quick?.filter(x=>x.id!==q.id)});wait(false);
          }}>Убрать</button>
        </div>)}
      </details>}
    </Modal>}
  </>;
}
