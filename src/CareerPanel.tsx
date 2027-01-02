import {useMemo,useState} from "react";
import {Award,BookOpen} from "lucide-react";
import {Bar,useApp} from "./ui";
import {day} from "./model";
import {personal} from "./Results";
import {book,career,medals,tiers,title} from "./competition";
import type {Extras,Member} from "./score";

export function CareerPanel({board,me,prefs,change}:{board:Member[];me:string;prefs:Extras;change:(next:Extras)=>void}){
  const {s}=useApp();
  const today=day();
  const self=useMemo(()=>career(personal(s),today),[s,today]);
  const rank=title(self);
  const [all,period]=useState(false),[mode,choose]=useState<"best"|"volume">("best");
  const [q,search]=useState("");
  const list=useMemo(()=>book(board,all,mode,today),[board,all,mode,today]);
  const matches=list.filter(r=>r.key.toLowerCase().includes(q.trim().toLowerCase()));
  const leaders=board.flatMap(m=>m.extras?.career?[{nick:m.nick,c:m.extras.career,...title(m.extras.career)}]:[])
    .sort((a,b)=>b.xp-a.xp||a.nick.localeCompare(b.nick,"ru"));
  return <div className="teamGrid">
    <section className="stack" id="career">
      <h2><Award/> Карьера</h2>
      <div className="rankCard careerCard">
        <div className="rankBadge" key={rank.name}>{rank.index+1}</div>
        <div className="grow">
          <small>ЗВАНИЕ ЗА ВСЁ ВРЕМЯ</small>
          <div className="row"><strong>{rank.name}</strong><b>{rank.xp.toLocaleString("ru")} XP</b></div>
          <Bar n={rank.xp} max={rank.next?.[0]??rank.xp}/>
          <small>{rank.next?"До звания «"+rank.next[1]+"» ещё "+(rank.next[0]-rank.xp)+" XP":"Высшее звание PRIME"}</small>
        </div>
      </div>
      <div className="row"><b>Серия · {self.chain} дн.</b><small>Рекорд · {self.best} дн.</small></div>
      <div className="streakMedals">{medals.map(n=><div key={n} className={self.best>=n?"won":""}>
        <b>{self.best>=n?"✓ ":""}{n}</b><small>дн.</small></div>)}</div>
      <small>Награды остаются за лучшую серию. День отдыха не отнимает XP.</small>
      <details><summary>Как растёт звание</summary>
        <p>За активный день +20 XP, за подход +2 XP до 15 подходов в день. Учитываем весь дневник, в том числе упражнения вне плана. При правке записей пересчитываем опыт. Недельные очки считаются отдельно.</p>
        {tiers.map(([n,t],i)=><div className="row" key={n}><span>{i<=rank.index?"✓ ":""}{t}</span><b>{n} XP</b></div>)}
      </details>
      <label className="inline"><input type="checkbox" checked={!!prefs.shareCareer}
        onChange={e=>change({...prefs,shareCareer:e.target.checked})}/>Делиться карьерой и рекордами</label>
      <small>Клуб увидит число активных дней и зачётных подходов, серии и лучшие результаты по упражнениям за всю историю, включая свои названия. Без дат старых занятий и рабочих весов. Отключение убирает их после синхронизации.</small>
      {self.records.length>300&&<small>Публикуются первые 300 упражнений из дневника.</small>}
      {leaders.map(l=><div className="line" key={l.nick}>
        <b>#{leaders.findIndex(a=>a.xp===l.xp)+1}</b>
        <div className="grow">{l.nick}{l.nick===me?" · ты":""}<small>{l.name} · серия {l.c.chain} дн.</small></div>
        <b>{l.xp} XP</b></div>)}
    </section>
    <section id="records" className="stack">
      <h2><BookOpen/> Книга рекордов</h2>
      <div className="wrap">
        <button aria-pressed={!all} onClick={()=>period(false)}>Эта неделя</button>
        <button aria-pressed={all} onClick={()=>period(true)}>Вся история</button>
      </div>
      <select aria-label="Вид рекорда" value={mode} onChange={e=>choose(e.target.value==="volume"?"volume":"best")}>
        <option value="best">Лучший подход</option><option value="volume">Максимум за день</option>
      </select>
      <input type="search" aria-label="Найти рекорд" placeholder="Поиск упражнения" value={q} onChange={e=>search(e.target.value)}/>
      <small>{all?"Здесь только те, кто делится карьерой.":"По отметкам участников с понедельника."} При равенстве рекорд общий. Нажми на упражнение для сравнения.</small>
      {!matches.length&&<p>{q?"По запросу ничего нет":all?"Ещё никто не поделился рекордами.":"Пока нет подходов на этой неделе."}</p>}
      <div className="recordList">{matches.map(r=>{
        const mine=r.sorted.find(([n])=>n===me)?.[1];
        return <details key={r.key}>
          <summary>{r.key}<strong>{r.top.toLocaleString("ru")}</strong><small>{r.winners.join(" · ")}</small></summary>
          {mine!==undefined&&<b>{mine===r.top?"Рекорд у тебя":"До нового рекорда ещё "+(r.top-mine+1)}</b>}
          {r.sorted.map(([nick,n])=><div key={nick}><div className="row"><span>{nick}{nick===me?" · ты":""}</span><b>{n}</b></div><Bar n={n} max={r.top}/></div>)}
        </details>;
      })}</div>
    </section>
  </div>;
}
