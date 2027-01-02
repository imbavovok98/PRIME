import {activities} from "./library";
import {duelScore} from "./score";
import {useState} from "react";
import {day,id} from "./model";
import {monday,type Extras,type Challenge,type ranking} from "./score";
import {Bar} from "./ui";

type Board=ReturnType<typeof ranking>;
export function League({board,me,prefs,change}:{
  board:Board;me:string;prefs:Extras;change:(v:Extras)=>void
}){
  const [exercise,selectExercise]=useState("");
  const unit=activities.find(a=>a.name===exercise)?.unit??"подх.";
  const [to,pick]=useState(""),[goal,set]=useState("10");
  const [span,select]=useState<"current"|"all">("current");
  const week=monday(day()),month=day().slice(0,7);
  const others=board.filter(m=>m.nick!==me);
  const leaders=board.flatMap(m=>{
    const t=m.extras?.totals;
    if(!t||(span==="current"&&t.month!==month))return [];
    return [{nick:m.nick,...t[span]}];
  }).sort((a,b)=>b.days-a.days||b.sets-a.sets);
  const target=board.length*3;
  const progress=board.reduce((n,m)=>n+Math.min(3,m.days),0);
  function card(from:Board[number],c:Challenge){
    const opponent=board.find(m=>m.nick===c.to);
    const accepted=opponent?.extras?.accepted===c.id;
    const outgoing=from.nick===me;
    const x=duelScore(from,c.exercise),y=opponent?duelScore(opponent,c.exercise):0;
    const diff=x-y;
    const measure=activities.find(a=>a.name===c.exercise)?.unit??"подх.";
    return <article className="compare" key={from.nick+c.id}>
      <b>{from.nick} против {c.to}</b>
      <small>{c.exercise??"Все подходы"} · цель {c.target} {measure} за неделю</small>
      {accepted?<><strong>{x} : {y}</strong>
        <small>{diff===0?"Поровну":"Лидирует "+(diff>0?from.nick:c.to)} · {Math.max(x,y)>=c.target?"Цель достигнута":"Идёт дуэль"}</small></>:
        <small>{!opponent?"Соперник вышел":outgoing?"Ждём ответа":"Тебя вызывают на дуэль"}</small>}
      {outgoing?<button onClick={()=>change({...prefs,challenge:undefined})}>Снять вызов</button>:
        <button onClick={()=>{
          if(!accepted&&incoming.some(m=>m.extras?.challenge?.id===prefs.accepted)&&!confirm("Заменить принятую дуэль?"))return;
          change({...prefs,accepted:accepted?undefined:c.id});
        }}>{accepted?"Выйти из дуэли":"Принять вызов"}</button>}
    </article>;
  }
  const offer=prefs.challenge?.week===week?prefs.challenge:undefined;
  const incoming=board.filter(m=>m.nick!==me&&m.extras?.challenge?.to===me&&m.extras.challenge.week===week);
  const pending=incoming.filter(m=>m.extras!.challenge!.id!==prefs.accepted).length;
  const mine=board.find(m=>m.nick===me);
  return <>
    <div className="compare">
      <b>Испытание · три активных дня</b>
      <p>Каждый приносит команде до трёх дней с отметками за неделю.</p>
      <Bar n={progress} max={Math.max(1,target)}/>
      <small>{progress} из {target} · {target&&progress===target?"🏆 Команда справилась":"До конца недели"}</small>
    </div>
    <details id="duels">
      <summary>Дуэли недели{pending>0?" · Вызовов "+pending:""}</summary>
      <div className="stack">
        <small>Считаем объём выбранного упражнения или число всех подходов с понедельника, включая сделанные до приглашения. Счёт общий для клуба и сбрасывается в понедельник. Можно отправить один вызов и принять один.</small>
        {board.map(m=>{
          const c=m.extras?.challenge;
          return c&&c.to===me&&c.week===week&&m.nick!==me?card(m,c):null;
        })}
        {mine&&offer?card(mine,offer):others.length?<form className="stack" onSubmit={e=>{
          e.preventDefault();
          if(others.some(m=>m.nick===to))change({...prefs,challenge:{id:id(),week,to,target:Number(goal),exercise:exercise||undefined}});
        }}>
          <label>Соперник<select aria-label="Соперник" required value={to} onChange={e=>pick(e.target.value)}>
            <option value="">Выбери товарища</option>
            {others.map(m=><option key={m.nick}>{m.nick}</option>)}
          </select></label>
          <label>Упражнение дуэли<select aria-label="Упражнение дуэли" value={exercise} onChange={e=>selectExercise(e.target.value)}>
            <option value="">Все подходы</option>
            {[...activities].sort((a,b)=>a.name.localeCompare(b.name,"ru")).map(a=><option key={a.name} value={a.name}>{a.name} · {a.unit}</option>)}
          </select></label>
          <label>Цель, {unit}<input type="number" inputMode="numeric" min="1" max="1000000" required value={goal} onChange={e=>set(e.target.value)}/></label>
          <button disabled={!to}>Вызвать на дуэль</button>
        </form>:<small>Пригласи товарища в клуб.</small>}
      </div>
    </details>
    <details>
      <summary>Рейтинг за месяц и всё время</summary>
      <div className="stack">
        <small>Учитываются личные записи до вступления в клуб. Передаются только суммы активных дней и подходов за месяц и всю историю. При равенстве дней выше тот, у кого больше подходов.</small>
        <label className="inline"><input type="checkbox" checked={!!prefs.totals} onChange={e=>{
          const empty={days:0,sets:0};
          change({...prefs,totals:e.target.checked?{month,current:empty,all:empty}:undefined});
        }}/>Делиться итогами</label>
        <div className="wrap">
          <button aria-pressed={span==="current"} onClick={()=>select("current")}>Месяц</button>
          <button aria-pressed={span==="all"} onClick={()=>select("all")}>Всё время</button>
        </div>
        {!leaders.length&&<small>Пока никто не поделился итогами.</small>}
        {leaders.map(m=><div className="line" key={m.nick}>
          <b>#{leaders.findIndex(a=>a.days===m.days&&a.sets===m.sets)+1}</b>
          <span className="grow">{m.nick}</span><b>{m.days} дн. · {m.sets} подх.</b>
        </div>)}
      </div>
    </details>
  </>;
}
