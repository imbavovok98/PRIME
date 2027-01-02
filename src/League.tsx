import {activities} from "./library";
import {matchScore} from "./competition";
import {useState} from "react";
import {day,id,shift,showDate} from "./model";
import {monday,type Extras,type Challenge,type ranking} from "./score";
import {Bar} from "./ui";

type Board=ReturnType<typeof ranking>;
export function League({board,me,prefs,change}:{
  board:Board;me:string;prefs:Extras;change:(v:Extras)=>void
}){
  const [exercise,selectExercise]=useState("");
  const [term,termChange]=useState("week");
  const unit=exercise==="$steps"?"шаг.":activities.find(a=>a.name===exercise)?.unit??"подх.";
  const [to,pick]=useState(""),[goal,set]=useState("10");
  const [span,select]=useState<"current"|"all">("current");
  const today=day(),week=monday(today),month=today.slice(0,7),sunday=shift(week,6);
  const ends=Array.from({length:7},(_,i)=>shift(today,i)).filter(d=>d<=sunday);
  const end=ends.includes(term)?term:sunday;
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
    const x=matchScore(from,c,today),y=opponent?matchScore(opponent,c,today):null;
    const measure=c.steps?"шаг.":activities.find(a=>a.name===c.exercise)?.unit??"подх.";
    const first=c.start??week,last=c.end??sunday,closed=today>last;
    const diff=x!==null&&y!==null?x-y:null;
    const mine=outgoing?x:y,theirs=outgoing?y:x;
    const result=diff===null?"Нет данных для сравнения":diff===0?(closed?"Ничья":"Поровну"):
      (closed?"Победитель · ":"Лидирует ")+(diff>0?from.nick:c.to);
    return <article className="compare" key={from.nick+c.id}>
      <b>{from.nick} против {c.to}</b>
      <small>{c.steps?"Шаги":c.exercise??"Все подходы"} · цель {c.target} {measure} · {first===last?showDate(last):showDate(first)+" — "+showDate(last)}</small>
      {accepted?<div className="matchResult">
        <strong>{x??"—"} : {y??"—"}</strong>
        <div className="duo">{[from,opponent!].map((p,i)=>{
          const n=i?y:x;
          return <div key={p.nick}><b>{p.nick}</b><Bar n={n??0} max={c.target}/>
            <small>{n===null?"Нет данных":n>=c.target?"Цель достигнута":"Осталось "+(c.target-n)+" "+measure}</small></div>;
        })}</div>
        <b>{result}</b>
        {!closed&&mine!==null&&theirs!==null&&<small>{mine>theirs?"Ты впереди на "+(mine-theirs):"До лидерства ещё "+(theirs-mine+1)} {measure}</small>}
        {closed&&<small>Итог по последней синхронизации</small>}
      </div>:<small>{!opponent?"Соперник вышел":closed?"Время вышло":outgoing?"Ждём ответа":"Тебя вызывают на дуэль"}</small>}
      {outgoing?<button onClick={()=>change({...prefs,challenge:undefined})}>Снять вызов</button>:
        <button disabled={closed&&!accepted} onClick={()=>{
          if(!accepted&&incoming.some(m=>m.extras?.challenge?.id===prefs.accepted)&&!confirm("Заменить принятую дуэль?"))return;
          change({...prefs,accepted:accepted?undefined:c.id});
        }}>{accepted?"Выйти из дуэли":"Принять вызов"}</button>}
    </article>;
  }
  const offer=prefs.challenge?.week===week?prefs.challenge:undefined;
  const incoming=board.filter(m=>m.nick!==me&&m.extras?.challenge?.to===me&&m.extras.challenge.week===week);
  const pending=incoming.filter(m=>m.extras!.challenge!.id!==prefs.accepted&&(m.extras!.challenge!.end??sunday)>=today).length;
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
        <small>Выбери срок в пределах недели. Считаем все отметки за выбранные дни, включая сделанные до приглашения. Выигрывает больший результат к концу срока. Цель нужна для прогресса. В понедельник счёт сбрасывается. Можно отправить один вызов и принять один.</small>
        {board.map(m=>{
          const c=m.extras?.challenge;
          return c&&c.to===me&&c.week===week&&m.nick!==me?card(m,c):null;
        })}
        {mine&&offer?card(mine,offer):others.length?<form className="stack" onSubmit={e=>{
          e.preventDefault();
          if(others.some(m=>m.nick===to))change({...prefs,challenge:{id:id(),week,to,target:Number(goal),
            ...(term==="week"?{}:{start:today,end}),
            ...(exercise==="$steps"?{steps:true}:{exercise:exercise||undefined})}});
        }}>
          <label>Соперник<select aria-label="Соперник" required value={to} onChange={e=>pick(e.target.value)}>
            <option value="">Выбери товарища</option>
            {others.map(m=><option key={m.nick}>{m.nick}</option>)}
          </select></label>
          <label>Упражнение дуэли<select aria-label="Упражнение дуэли" value={exercise} onChange={e=>{const next=e.target.value;selectExercise(next);if(next==="$steps")set("10000");else if(exercise==="$steps")set("10")}}>
            <option value="">Все подходы</option><option value="$steps">Шаги</option>
            {[...activities].sort((a,b)=>a.name.localeCompare(b.name,"ru")).map(a=><option key={a.name} value={a.name}>{a.name} · {a.unit}</option>)}
          </select></label>
          {exercise==="$steps"&&<small>Считаются опубликованные суммы за дни дуэли из любых источников, включая ручной ввод. Без данных счёт не сравнивается.</small>}
          <label>Срок дуэли<select aria-label="Срок дуэли" value={term} onChange={e=>termChange(e.target.value)}>
            <option value="week">Вся неделя с понедельника</option>
            {ends.map((d,i)=><option value={d} key={d}>{i?"С сегодняшнего дня по "+showDate(d):"Только сегодня"}</option>)}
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
