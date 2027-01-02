import {useState} from "react";
import {Trophy} from "lucide-react";
import {day,showDate} from "./model";
import {monthKey,seasonRanks,type Member,type Extras} from "./score";

export function Championship({board,me,prefs,change}:{board:Member[];me:string;prefs:Extras;change:(e:Extras)=>void}){
  const [choice,select]=useState("");
  const today=day(),current=monthKey(today);
  const months=[...new Set([current,...board.flatMap(m=>m.extras?.seasons?.map(t=>t.month)??[])])]
    .filter(m=>m<=current&&m>=monthKey(today,-12)).sort().reverse();
  const month=months.includes(choice)?choice:current;
  const rows=seasonRanks(board,month),active=rows.filter(m=>m.days>0);
  const champions=active.filter(m=>m.place===1);
  const closed=month!==current;
  const format=(m:string)=>new Date(m+"-01T12:00:00").toLocaleDateString("ru",{month:"long",year:"numeric"});
  return <section id="championship" className="championship stack">
    <div className="row"><h2><Trophy/> Сезон месяца</h2>
      <select aria-label="Месяц сезона" value={month} onChange={e=>select(e.target.value)}>
        {months.map(m=><option key={m} value={m}>{format(m)}</option>)}
      </select>
    </div>
    <label className="inline"><input type="checkbox" checked={!!prefs.entered} onChange={e=>{
      if(!e.target.checked&&!confirm("Убрать свои результаты всех сезонов из клуба? При возвращении зачёт начнётся заново."))return;
      change({...prefs,entered:e.target.checked?today:undefined});
    }}/>Участвовать в сезонах</label>
    <small>{prefs.entered?"В зачёте с "+showDate(prefs.entered)+". ":""}Клуб видит суммы активных дней и подходов с даты подключения за текущий и 12 прошлых месяцев. При равенстве дней решают подходы. При полном равенстве место общее.</small>
    {active.length>=2?<div className="seasonLead"><small>{closed?"ЧЕМПИОНЫ МЕСЯЦА":"ЛИДЕРЫ СЕЙЧАС"}</small>
      <strong>{champions.map(m=>m.nick).join(" · ")}</strong>
      <small>{closed?"Золото сезона":"Итог после окончания месяца"} · {champions[0].days} дн. · {champions[0].sets} подх.</small>
    </div>:<small>Для наград нужны отметки хотя бы у двух участников сезона.</small>}
    {rows.map(m=><div key={m.nick} className="line"><b>{!m.place?"—":closed&&active.length>=2&&m.place<=3?["🥇","🥈","🥉"][m.place-1]:"#"+m.place}</b>
      <span className="grow">{m.nick}{m.nick===me?" · ты":""}</span><b>{m.days} дн. · {m.sets} подх.</b>
    </div>)}
    {!rows.length&&<small>Открой сезон первым. Отметки из плана и вне тренировки попадут сюда автоматически.</small>}
    <small>Награды рассчитываются по последним данным действующих участников. Исправление записей или выход из зачёта меняют итог.</small>
  </section>;
}
