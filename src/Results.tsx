import {credited,title as careerTitle,medals} from "./competition";
import {useState} from "react";
import {day,shift,fmt,showDate,week,quickValues,sum,type State} from "./model";
import {unitOf} from "./library";
import {activityStats,monday,type Member} from "./score";
import {useApp,Bar} from "./ui";

export function Board({board,me}:{board:ReturnType<typeof import("./score").ranking>;me:string}){
  const [todayOnly,period]=useState(false),[selected,choose]=useState(""),[rival,compare]=useState("");
  const date=day();
  const key=(b:Member["rows"][number]["blocks"][number])=>b.name+" · "+unitOf(b);
  const filtered=board.map(m=>({...m,rows:m.rows.filter(r=>!todayOnly||r.date===date)}));
  const names=[...new Set(filtered.flatMap(m=>m.rows.flatMap(r=>r.blocks.map(key))))].sort((a,b)=>a.localeCompare(b,"ru"));
  const metric=names.includes(selected)?selected:"";
  const unit=metric?metric.split(" · ").at(-1):todayOnly?"подх.":"очк.";
  const leaders=filtered.map(m=>{
    const sets=m.rows.flatMap(r=>r.blocks.filter(b=>!metric||key(b)===metric).flatMap(b=>b.reps));
    const score=metric?sets.reduce((a,b)=>a+b,0):todayOnly?sets.length:m.points;
    const days=new Set(m.rows.map(r=>r.date)).size;
    const complete=m.rows.filter(r=>r.complete&&!r.quick).length;
    return {...m,score,days,complete,sets:sets.length};
  }).sort((a,b)=>b.score-a.score||a.nick.localeCompare(b.nick,"ru"));
  const mine=leaders.find(m=>m.nick===me),other=leaders.find(m=>m.nick===rival);
  const active=filtered.filter(m=>m.rows.length).length;
  return <div className="stack standings">
    <div className="wrap">
      <button aria-pressed={!todayOnly} onClick={()=>period(false)}>Неделя</button>
      <button aria-pressed={todayOnly} onClick={()=>period(true)}>Сегодня</button>
    </div>
    <select aria-label="Зачёт клуба" value={metric} onChange={e=>choose(e.target.value)}>
      <option value="">{todayOnly?"Все подходы за день":"Общий зачёт по очкам"}</option>
      {names.map(n=><option key={n}>{n}</option>)}
    </select>
    <small>Общая цель · отметились {active} из {board.length} участников {todayOnly?"сегодня":"на неделе"}</small>
    <Bar n={active} max={Math.max(board.length,1)}/>
    {leaders.map(m=><div className="line" key={m.nick}>
      <b>{m.score?"#"+(leaders.findIndex(x=>x.score===m.score)+1):"—"}</b>
      <div className="grow">{m.nick}{me===m.nick?" · ты":""}
        <small>{metric?"Подходов · "+m.sets:"Дней · "+m.days+" / подходов · "+m.sets}</small>
        {!metric&&<small>{m.complete>0?"🏅 План выполнен · "+m.complete:""}{m.days>=3?" 🔥 Активность 3+ дня":""}</small>}
      </div>
      <b>{m.score} {unit}</b>
    </div>)}
    {leaders.length>1&&<label>Сравнить с товарищем<select value={other?rival:""} onChange={e=>compare(e.target.value)}>
      <option value="">Выбери участника</option>
      {leaders.filter(m=>m.nick!==me).map(m=><option key={m.nick}>{m.nick}</option>)}
    </select></label>}
    {other&&mine&&<div className="compare">Ты · {mine.score} &nbsp; / &nbsp; {other.nick} · {other.score}
      <small>{mine.score===other.score?"Поровну":(mine.score>other.score?"Ты впереди на ":"Отставание · ")+Math.abs(mine.score-other.score)+" "+unit}</small></div>}
  </div>;
}

export function personal(s:State){
  const rows=(s.quick??[]).map(q=>({date:q.date,name:q.name,unit:q.unit,count:q.count,kg:q.loadKg??0,best:Math.max(...quickValues(q)),total:sum(quickValues(q))}));
  for(const w of s.sessions)for(const b of w.blocks){
    const sets=b.sets.filter(t=>t.done);
    if(sets.length)rows.push({date:w.date,name:b.name,unit:unitOf(b)||"повт.",count:sets.length,kg:Math.max(...sets.map(t=>t.kg)),
      best:Math.max(...sets.map(t=>t.reps)),total:sets.reduce((n,t)=>n+t.reps,0)});
  }
  return rows;
}
export function WeekGoal(){
  const {s,save}=useApp();
  const today=day(),start=monday(today),goal=s.settings.activeDays??3;
  const history=personal(s);
  const stats=activityStats(history,today);
  const rank=careerTitle({days:stats.totals.all.days,credit:credited(history,today)});
  const next=medals.find(n=>n>stats.best);
  const rows=history.filter(r=>r.date>=start&&r.date<=today);
  const days=new Set(rows.map(r=>r.date));
  return <section className="weekGoal">
    <div className="row"><b>{days.size>=goal?"Цель выполнена":"Активные дни"} · {days.size} из {goal}</b>
      <select aria-label="Цель активных дней" value={goal} onChange={e=>{
        const n=Number(e.target.value);void save(d=>{d.settings.activeDays=n;d.settings.updated=Date.now()});
      }}>{week.map((label,i)=><option key={label} value={i+1}>Цель · {i+1}</option>)}</select>
    </div>
    <div className="seven">{week.map((w,i)=>{
      const date=shift(start,i);
      return <span key={w} aria-current={date===today?"date":undefined} className={days.has(date)?"done":""}>
        {w}<small>{days.has(date)?"✓":date>today?"":"·"}</small>
      </span>;
    })}</div>
    <div className="wrap">
      <b>Серия · {stats.streak} дн.</b><small>Рекорд · {stats.best} дн.</small>
    </div>
    <div className="careerStrip" key={rank.name}>
      <div className="row"><b>{rank.name} · {rank.xp} XP</b><small>{rank.next?"До «"+rank.next[1]+"» · "+(rank.next[0]-rank.xp)+" XP":"Высшее звание"}</small></div>
      <Bar n={rank.xp} max={rank.next?.[0]??rank.xp}/>
      <small>{next?"Следующая награда за серию · "+stats.streak+" из "+next+" дн.":"Все награды за серии получены"}</small>
    </div>
    <details><summary>Медали · {[stats.totals.all.days>0,stats.best>=3,stats.totals.all.days>=10,stats.totals.all.sets>=100].filter(Boolean).length} из 4</summary>
      {[[stats.totals.all.days,1,"Первый активный день"],[stats.best,3,"Три дня подряд"],[stats.totals.all.days,10,"Десять активных дней"],[stats.totals.all.sets,100,"Сто подходов"]].map(([n,k,title])=>
        <div className="line" key={title}>{Number(n)>=Number(k)?"🏅":"○"} {title} · {Math.min(Number(n),Number(k))}/{k}</div>)}
      <small>Серия считается по календарным дням с подходами. Сегодня можно продолжить вчерашнюю серию.</small>
    </details>
    <small>Учитываются отмеченные подходы в плане и вне его. За неделю · {rows.reduce((n,r)=>n+r.count,0)} подх.</small>
  </section>;
}

export function Records({first,end}:{first:string;end:string}){
  const {s}=useApp();
  const [choice,pick]=useState("");
  const rows=personal(s).filter(r=>r.date>=first&&r.date<=end);
  const key=(r:typeof rows[number])=>r.name+" · "+r.unit;
  const names=[...new Set(rows.map(key))].sort((a,b)=>a.localeCompare(b,"ru"));
  const selected=names.includes(choice)?choice:names[0];
  const list=rows.filter(r=>key(r)===selected);
  const maxKg=list.reduce((n,r)=>Math.max(n,r.kg),0);
  const dates=new Map<string,number>();
  for(const r of list)dates.set(r.date,(dates.get(r.date)??0)+r.total);
  const best=[...dates].sort((a,b)=>b[1]-a[1])[0];
  const logs=s.logs.filter(l=>l.date>=first&&l.date<=end).sort((a,b)=>a.date.localeCompare(b.date)||a.updated-b.updated);
  return <section className="stack">
    <h2>Личные рекорды</h2>
    <small>Выбранный период · тренировки и отдельные упражнения</small>
    {best?<><select aria-label="Упражнение для рекордов" value={selected} onChange={e=>pick(e.target.value)}>
      {names.map(n=><option key={n}>{n}</option>)}</select>
      <div className="summary">
        <div><small>За подход</small><b>{list.reduce((n,r)=>Math.max(n,r.best),0)}</b></div>
        <div><small>{showDate(best[0])} · максимум</small><b>{best[1]}</b></div>
        <div><small>Всего</small><b>{list.reduce((n,r)=>n+r.total,0)}</b></div>
      </div>{maxKg>0&&<b>Рабочий вес · максимум {fmt(maxKg)} кг</b>}</>:<small>Запиши первое упражнение, чтобы увидеть рекорд.</small>}
    <details><summary>Сравнить замеры тела</summary>
      {["Вес","Талия","Живот","Бёдра","Грудь","Рука","Бедро","Голень","Шея"].map(kind=>{
        const a=logs.filter(l=>l.kind===kind),last=a.at(-1),unit=kind==="Вес"?"кг":"см";
        if(!last)return <small key={kind}>{kind} · нет данных</small>;
        const delta=last.amount-a[0].amount;
        return <div key={kind} className="line"><div className="grow">{kind}
          <small>{showDate(a[0].date)} → {showDate(last.date)}</small></div>
          <div>{fmt(a[0].amount)} → {fmt(last.amount)} {unit}<small>{a.length>1?(delta>0?"+":"")+fmt(delta)+" "+unit:"Один замер"}</small></div></div>;
      })}
    </details>
  </section>;
}

type ResultRow=ReturnType<typeof personal>[number];
export function newRecord(before:ResultRow[],after:ResultRow[],today=day()){
  const maxima=(rows:ResultRow[])=>{
    const best=new Map<string,number>();
    for(const r of rows)if(r.date<=today){
      const key=r.name+" · "+r.unit;
      best.set(key,Math.max(best.get(key)??0,r.best));
    }
    return best;
  };
  const old=maxima(before);
  for(const r of after){
    const was=old.get(r.name+" · "+r.unit);
    if(r.date===today&&was&&r.best>was){
      const best=maxima(after).get(r.name+" · "+r.unit)!;
      return r.name+" · "+was+" → "+best+" "+r.unit;
    }
  }
  return "";
}
