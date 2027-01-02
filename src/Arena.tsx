import {useState} from "react";
import {Trophy} from "lucide-react";
import {activities} from "./library";
import {day,shift,showDate} from "./model";
import {monday,level,races,duelGap,victories,type ranking} from "./score";
import {Bar} from "./ui";

type Board=ReturnType<typeof ranking>;
export function Arena({board,me,answer}:{board:Board;me:string;answer:(name:string)=>void}){
  const [picked,pick]=useState("");
  const today=day(),start=monday(today);
  const scores=races(board,today),wins=victories(board,today);
  const options=[...new Set([...scores.keys(),"Отжимания · повт.","Подтягивания · повт.","Планка на предплечьях · сек"])];
  const key=options.includes(picked)?picked:options.find(k=>duelGap(scores.get(k)??new Map(),me).need>0)??options[0];
  const [name,unit]=key.split(" · ");
  const totals=scores.get(key)??new Map<string,number>();
  const {mine,rival,need}=duelGap(totals,me);
  const max=Math.max(mine,rival?.[1]??0,1);
  const active=board.filter(m=>m.rows.some(r=>r.date===today)).length;
  const self=board.find(m=>m.nick===me);
  const rank=level(self?.days??0,self?.sets??0);
  return <section className="race stack" id="race">
    <div className="rankCard">
      <div className="rankBadge">{rank.number}</div>
      <div className="grow">
        <small>ТВОЁ ЗВАНИЕ · НЕДЕЛЯ</small>
        <div className="row"><strong key={rank.title}>{rank.title}</strong><b>{rank.xp} XP</b></div>
        <Bar n={rank.xp} max={rank.next?.[0]??300}/>
        <small>{rank.next?"До звания «"+rank.next[1]+"» ещё "+(rank.next[0]-rank.xp)+" XP":"Высшее звание недели"}</small>
      </div>
    </div>
    <details><summary>Как получить опыт</summary>
      <small>20 XP за активный день и 2 XP за подход. Лимит за неделю — 15 зачётных подходов на каждый активный день в сумме. По понедельникам новый сезон. Реакции не меняют опыт.</small>
    </details>
    <div className="row"><b><Trophy size={18}/> Гонка дня</b><small>Сегодня в деле · {active}/{board.length}</small></div>
    <select aria-label="Упражнение дня" value={key} onChange={e=>pick(e.target.value)}>
      {options.map(k=><option key={k}>{k}</option>)}
    </select>
    <div className="duo">
      <div><small>Ты</small><strong>{mine}</strong><Bar n={mine} max={max}/></div>
      <div><small>{rival?.[0]??"Соперник"}</small><strong>{rival?.[1]??"—"}</strong><Bar n={rival?.[1]??0} max={max}/></div>
    </div>
    <b>{!rival?(mine?"Ты открыл счёт. Ждём команду!":"Открой счёт первым"):need?
      (mine===rival[1]?"Поровну. ":"")+"До первого места ещё "+need+" "+unit:
      "Ты впереди на "+(mine-rival[1])+" "+unit}</b>
    {activities.some(a=>a.name===name&&a.unit===unit)?
      <button className="primary" onClick={()=>answer(name)}>{rival?"Ответить":"Записать результат"} · {name}</button>:
      <small>Для своего упражнения запиши то же название и единицу через «Отметить упражнение».</small>}
    <small>Сумма за сегодня по местной дате. В полночь начинается новый зачёт. Записывай только выполненное.</small>
    <details><summary>Все результаты дня · {totals.size}</summary>
      {[...totals].sort((a,b)=>b[1]-a[1]).map(([nick,n])=><div className="row" key={nick}><span>{nick}</span><b>{n} {unit}</b></div>)}
    </details>
    <h3 id="roster">Состав · {board.length}</h3>
    <small>Победы с понедельника за прошедшие дни. Нужны двое или больше в одном упражнении и один лидер.</small>
    <div className="roster">
      {board.map(m=>{
        const dates=new Set(m.rows.map(r=>r.date));
        const latest=m.rows[0],badge=level(m.days,m.sets);
        return <details key={m.nick}>
          <summary><span className="monogram">{Array.from(m.nick)[0].toUpperCase()}</span>
            {m.nick}{m.nick===me?" · ты":""}
            <small className="rankName">{badge.title} · {badge.xp} XP</small>
            <small>{dates.has(today)?"Сегодня в деле":"Сегодня без отметок"} · {m.points} очк. · Побед {wins.get(m.nick)?.length??0}</small>
          </summary>
          <div className="seven">{["Пн","Вт","Ср","Чт","Пт","Сб","Вс"].map((d,i)=>
            <span className={dates.has(shift(start,i))?"done":""} key={d}>{d}</span>)}</div>
          <b>{m.days} дн. · {m.sets} подх.</b>
          <small>{m.days>=3?"🏅 Три активных дня":m.days?"Первая отметка недели":"Пока без результатов"}</small>
          {wins.get(m.nick)?.map(win=><small key={win}>🏆 {win}</small>)}
          {latest&&<small>Последнее · {showDate(latest.date)} · {latest.blocks.map(b=>b.name).join(", ")}</small>}
          {[...scores].map(([metric,values])=>values.has(m.nick)?<button key={metric} className="plain" onClick={()=>{pick(metric);document.querySelector(".race")?.scrollIntoView({block:"start"})}}>{metric} · {values.get(m.nick)}</button>:null)}
        </details>;
      })}
    </div>
  </section>;
}
