import {useState} from "react";
import {Trophy} from "lucide-react";
import {day,shift,showDate,id} from "./model";
import {activities,unitOf} from "./library";
import {Bar} from "./ui";
import {dailyRivals,monday,podium,weekSeries,type ranking,type Win,type Extras,type Member} from "./score";

type Board=ReturnType<typeof ranking>;
export function Chase({board,me,answer}:{board:Board;me:string;answer:(n:string)=>void}){
  const [picked,pick]=useState("");
  const list=dailyRivals(board,me),item=list.find(x=>x.key===picked)??list[0];
  if(!item)return null;
  const [name,unit]=item.key.split(" · ");
  return <section className="chase stack">
    <small>СЕГОДНЯ ВПЕРЕДИ · {item.nick}</small>
    {list.length>1?<select aria-label="Соперничество сегодня" value={item.key} onChange={e=>pick(e.target.value)}>
      {list.map(x=><option key={x.key} value={x.key}>{x.key} · {x.nick}</option>)}
    </select>:<b>{name}</b>}
    <div className="row"><strong>{item.mine} : {item.value}</strong><span>До лидерства +{item.need} {unit}</span></div>
    <Bar n={item.mine} max={item.value+1}/>
    {activities.some(a=>a.name===name&&a.unit===unit)&&<button onClick={()=>answer(name)}>Ответить · {name}</button>}
  </section>;
}

export function Missions({mine}:{mine?:Board[number]}){
  const today=day(),rows=mine?.rows??[],current=rows.filter(r=>r.date===today);
  const types=(list:typeof rows)=>new Set(list.flatMap(r=>r.blocks.map(b=>b.name))).size;
  const sets=current.flatMap(r=>r.blocks).reduce((n,b)=>n+b.reps.length,0);
  const days=mine?.days??0;
  const tasks:[string,string,number,number][]=[
    ["Сегодня","Первый подход",sets,1],["Сегодня","Два упражнения",types(current),2],
    ["Неделя","Четыре активных дня",days,4],["Неделя","Пять разных упражнений",types(rows),5]
  ];
  return <section className="stack" id="missions">
    <div className="row"><h2>Задания</h2><b>{tasks.filter(([, ,n,k])=>n>=k).length} из 4</b></div>
    <div className="taskGrid">{tasks.map(([period,label,n,k])=><div className="compare" key={label}>
      <small>{period} · {n>=k?"✓ Готово":n+" / "+k}</small><b>{label}</b><Bar n={Math.min(k,n)} max={k}/>
    </div>)}</div>
    <small>Учитываем отметки из ленты. Новый день начинается в полночь, неделя — в понедельник.</small>
  </section>;
}

export function Season({board,me,history}:{board:Board;me:string;history:Win[]}){
  const [rival,pick]=useState(""),[metric,select]=useState("");
  const [onlyMine,filter]=useState(false);
  const today=day(),start=monday(today);
  const opponents=board.filter(m=>m.nick!==me);
  const other=opponents.find(m=>m.nick===rival)??opponents[0];
  const metrics=[...new Set(board.flatMap(m=>m.rows.flatMap(r=>r.blocks.map(b=>b.name+" · "+unitOf(b)))))].sort();
  const key=metrics.includes(metric)?metric:"";
  const values=weekSeries(board,key,today).map(v=>v?[v.get(me)??0,v.get(other?.nick)??0]:null);
  const max=Math.max(1,...values.flatMap(v=>v??[]));
  const totals=[0,1].map(i=>values.reduce((n,v)=>n+(v?.[i]??0),0));
  const wins=history.filter(w=>w.date<today&&(!onlyMine||w.nick===me)).sort((a,b)=>b.date.localeCompare(a.date));
  return <section className="stack" id="season">
    <h2><Trophy/> Пьедестал недели</h2>
    <div className="podium">{podium(board).map((group,i)=><div key={i} className={"place prize"+i}>
      <strong>{i+1}</strong>
      {group.map(m=><b key={m.nick}>{m.nick}</b>)}
      <small>{group.length?group[0].points+" очк.":"—"}</small>
    </div>)}</div>
    <small>При равенстве очков делим место. На пьедестал попадают участники с отметками.</small>
    <h3>Один на один</h3>
    {other?<><select aria-label="Соперник на графике" value={other.nick} onChange={e=>pick(e.target.value)}>
      {opponents.map(m=><option key={m.nick}>{m.nick}</option>)}</select>
      <select aria-label="Показатель на графике" value={key} onChange={e=>select(e.target.value)}>
        <option value="">Подходы за день</option>{metrics.map(m=><option key={m}>{m}</option>)}
      </select>
      <div className="row chartLegend"><b>Ты · {totals[0]}</b><b>{other.nick} · {totals[1]}</b></div>
      <div className="duelChart">{values.map((v,i)=><div key={i}>
        <div className="bars">{v?.map((n,j)=><i key={j} style={{height:100*n/max+"%"}}/>)}</div>
        <small>{["Пн","Вт","Ср","Чт","Пт","Сб","Вс"][i]}</small>
        <small>{v?v[0]+" / "+v[1]:"—"}</small>
      </div>)}</div>
      <small>{showDate(start)} — {showDate(shift(start,6))} · Первое число твоё, второе — соперника.</small>
    </>:<small>Пригласи ещё одного участника для сравнения.</small>}
    <details id="hall"><summary>Зал славы · {history.filter(w=>w.date<today).length}</summary>
      <p>Победы в гонках за завершённые дни. Архив за 90 дней на этом устройстве по последней синхронизации каждой недели.</p>
      <button aria-pressed={onlyMine} onClick={()=>filter(!onlyMine)}>Только мои</button>
      {!wins.length&&<p>Пока нет побед. Нужны два участника и один лидер в упражнении.</p>}
      {wins.map(w=><div className="line" key={w.date+w.key}><Trophy/><div className="grow">
        <b>{w.nick} · {w.best}</b><small>{showDate(w.date)} · {w.key}</small></div></div>)}
    </details>
  </section>;
}

export function Thread({board,me,to,at,date,prefs,change}:{board:Member[];me:string;to:string;at:number;date:string;prefs:Extras;change:(p:Extras)=>void}){
  const [value,set]=useState("");
  const posts=board.flatMap(m=>(m.extras?.comments??[]).filter(c=>c.to===to&&c.at===at&&c.date===date).map(c=>({...c,author:m.nick}))).sort((a,b)=>a.sent-b.sent);
  const own=(prefs.comments??[]).filter(c=>c.date>=monday(day()));
  return <details className="thread">
    <summary>Комментарии · {posts.length}</summary>
    {posts.map(c=><div className="reply" key={c.author+c.id}>
      <b>{c.author}</b> {c.text}
      {c.author===me&&<button className="link" onClick={()=>change({...prefs,comments:own.filter(x=>x.id!==c.id)})}>Удалить комментарий</button>}
    </div>)}
    <form className="stack" onSubmit={e=>{
      e.preventDefault();
      if(!value.trim()||own.length>=40)return;
      change({...prefs,comments:[...own,{id:id(),date,to,at,text:value.trim(),sent:Date.now()}]});
      set("");
    }}>
      <input maxLength={160} placeholder="Поддержи товарища" aria-label="Текст комментария" value={value} onChange={e=>set(e.target.value)}/>
      <small>Видно всему клубу · {value.length}/160</small>
      <button disabled={!value.trim()||own.length>=40}>{own.length>=40?"Лимит недели · 40":"Отправить"}</button>
    </form>
  </details>;
}
