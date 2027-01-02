import {useState} from "react";
import {Footprints} from "lucide-react";
import {day,showDate} from "./model";
import {appleSteps} from "./pulse";
import {monday,type Extras,type Member,type StepDay} from "./score";

const hex=(bytes:Uint8Array)=>Array.from(bytes,n=>n.toString(16).padStart(2,"0")).join("");
export function Steps({board,me,prefs,change}:{board:Member[];me:string;prefs:Extras;change:(next:Extras)=>void}){
  const [week,period]=useState(false),[amount,input]=useState(""),[key,show]=useState("");
  const [status,info]=useState(""),[loading,wait]=useState(false);
  const [xml,preview]=useState(new Map<string,Map<string,number>>()),[source,choose]=useState("");
  const today=day(),start=monday(today);
  const leaders=board.map(m=>{
    const entries=(m.extras?.steps??[]).filter(s=>s.date>=(week?start:today)&&s.date<=today);
    return {nick:m.nick,entries,count:entries.reduce((a,s)=>a+s.count,0),last:entries.slice().sort((a,b)=>b.updated-a.updated)[0]};
  }).sort((a,b)=>Number(!!b.last)-Number(!!a.last)||b.count-a.count);
  function publish(values:StepDay[]){
    const dates=new Map((prefs.steps??[]).filter(s=>s.date>=start&&s.date<=today).map(s=>[s.date,s]));
    for(const s of values)dates.set(s.date,s);
    change({...prefs,steps:[...dates.values()]});input("");preview(new Map());info("Итог появится после синхронизации.");
  }
  async function connect(){
    const secret=hex(crypto.getRandomValues(new Uint8Array(36)));
    const proof=hex(new Uint8Array(await crypto.subtle.digest("SHA-256",new TextEncoder().encode(secret))));
    change({...prefs,stepProof:proof,steps:undefined});show(secret);
    info("Дождись обновления клуба, затем скопируй ключ в приложение. Не передавай его другим.");
  }
  return <section id="steps" className="stepsPanel stack">
    <div className="row"><h2><Footprints/> Шаги</h2><b>{leaders.filter(m=>m.last).length} из {leaders.length}</b></div>
    <div className="wrap">
      <button aria-pressed={!week} onClick={()=>period(false)}>За сегодня</button>
      <button aria-pressed={week} onClick={()=>period(true)}>С понедельника</button>
    </div>
    {leaders.map(m=><div key={m.nick} className="stepPerson">
      <div className="row"><b>{m.nick}{m.nick===me?" · ты":""}</b><strong>{m.last?m.count.toLocaleString("ru"):"—"}</strong></div>
      {m.last?<><div className="stepLine"><i style={{width:(100*m.count/Math.max(1,leaders[0].count))+"%"}}/></div>
        <small>{m.last.source} · {showDate(m.last.date)} · {new Date(m.last.updated).toLocaleTimeString("ru",{hour:"2-digit",minute:"2-digit"})}{week?" · дней "+m.entries.length:""}</small></>:<small>Нет данных</small>}
    </div>)}
    <details><summary>{prefs.stepProof?"Устройство · ключ создан":"Подключить шаги"}</summary>
      <div className="stack">
        <small>Клуб увидит дневные суммы, даты, источник и время обновления. Повторный импорт заменит итог дня. Шаги не добавляют очки за подходы.</small>
        <b>Android 14+ · Health Connect</b>
        <small>Проверь, что у Health Connect есть шаги за сегодня. Вставь ключ в «PRIME Шаги». При открытии и каждые 5 минут на экране модуль передаст итог. Для работы в фоне нажми «Включить фоновую отправку» и выдай дополнительное разрешение. Ориентир — 30 минут. Android может задерживать задачу. Если фон недоступен, открывай модуль вручную.</small>
        <a href="https://github.com/imbavovok98/PRIME/actions/runs/53295538242/artifacts/18464083375" target="_blank" rel="noreferrer">Тестовый APK 3.3 в ZIP · нужен доступ к GitHub</a>
        <button onClick={()=>{if(!(prefs.steps?.length||prefs.stepProof)||confirm("Заменить текущий источник и его итоги новым ключом?"))void connect().catch(()=>info("Не удалось создать ключ"))}}>{prefs.stepProof?"Заменить ключ":"Разрешить передачу и создать ключ"}</button>
        {key&&<><input aria-label="Личный ключ шагов" value={key} readOnly onFocus={e=>e.target.select()}/>
          <button onClick={()=>navigator.clipboard.writeText(key).then(()=>info("Ключ скопирован")).catch(()=>info("Выдели ключ и скопируй вручную"))}>Скопировать ключ шагов</button>
          <button onClick={()=>show("")}>Скрыть ключ</button></>}
        {!prefs.stepProof&&<>
          <b>iPhone · «Здоровье»</b>
          <small>Экспортируй данные, распакуй ZIP и выбери XML. Читаем локально только шаги с понедельника. Выбери один источник. Суммы могут отличаться от сводки «Здоровья».</small>
          <input type="file" accept=".xml" aria-label="XML с шагами" disabled={loading} onChange={async e=>{
            const file=e.target.files?.[0];e.target.value="";if(!file)return;
            wait(true);info("Читаем XML…");preview(new Map());
            try{const items=await appleSteps(file,start,today);choose([...items.keys()][0]??"");preview(items);info(items.size?"":"Нет записей за неделю")}
            catch{info("Не удалось прочитать файл")}finally{wait(false)}
          }}/>
          {xml.size>0&&<>
            <select aria-label="Источник шагов" value={source} onChange={e=>choose(e.target.value)}>{[...xml.keys()].map(k=><option key={k}>{k}</option>)}</select>
            {[...xml.get(source)??[]].map(([d,n])=><small key={d}>{showDate(d)} · {n}</small>)}
            <button disabled={[...xml.get(source)?.values()??[]].some(n=>n>250000)} onClick={()=>publish([...xml.get(source)??[]].map(([date,count])=>({date,count,updated:Date.now(),source:"Apple XML"})))}>Поделиться итогами из XML</button>
          </>}
          <details><summary>Записать вручную</summary>
            <form className="stack" onSubmit={e=>{e.preventDefault();publish([{date:today,count:Number(amount),updated:Date.now(),source:"Вручную"}])}}>
              <label>Шагов сегодня<input type="number" inputMode="numeric" min="0" max="250000" required value={amount} onChange={e=>input(e.target.value)}/></label>
              <button>Поделиться за сегодня</button>
            </form>
          </details>
        </>}
        {(prefs.stepProof||prefs.steps?.length)?<button onClick={()=>{
          if(!confirm("Скрыть суммы и отозвать ключ после синхронизации?"))return;
          change({...prefs,steps:undefined,stepProof:undefined});show("");info("Дождись обновления клуба.");
        }}>Отключить и убрать шаги</button>:null}
        <small aria-live="polite">{status}</small>
      </div>
    </details>
  </section>
}
