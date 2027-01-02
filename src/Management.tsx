import {useState,useEffect} from "react";
type Roster={
  founder:boolean;me:string;captain?:string;
  members:{nick:string;id:string;votes:number}[]
};
export function Management({request,vote,choose,revision,removed}:{
  request:(cmd:unknown)=>Promise<Roster>;vote?:string;choose:(id?:string)=>void;revision:string;removed:(nick:string)=>void
}){
  const [open,toggle]=useState(false),[list,show]=useState<Roster>(),[busy,wait]=useState(false),[error,fail]=useState("");
  useEffect(()=>{
    if(!open||busy)return;
    let stale=false;
    const load=()=>request({manage:"list"}).then(r=>{if(!stale){show(r);fail("")}}).catch(()=>{if(!stale)fail("Не удалось обновить состав")});
    void load();
    const timer=setInterval(()=>{if(!document.hidden)void load()},15000);
    return ()=>{stale=true;clearInterval(timer)};
  },[open,busy,request,revision]);
  const captain=list?.members.find(m=>m.id===list.captain);
  return <details id="management" onToggle={e=>toggle(e.currentTarget.open)}>
    <summary>Управление командой</summary>
    {error&&<p role="alert">{error}</p>}
    {list&&<div className="stack">
      <b>{captain?"Капитан · "+captain.nick:"Выберите капитана"}</b>
      {!list.founder&&<small>Создатель не определён. Капитан получает права, пока его поддерживают все участники. После вступления новичку тоже нужно проголосовать.</small>}
      {list.members.map(m=><div className="row" key={m.id}>
        <span className="grow">{m.nick}{m.id===list.me?" · ты":""}{!list.founder&&<small>Голосов · {m.votes}/{list.members.length}</small>}</span>
        {!list.founder&&<button aria-pressed={vote===m.id} disabled={busy} onClick={()=>choose(vote===m.id?undefined:m.id)}>{vote===m.id?"Отозвать":"Выбрать"}</button>}
        {list.captain===list.me&&m.id!==list.me&&<button disabled={busy} aria-label={"Исключить "+m.nick} onClick={async()=>{
          if(!confirm("Исключить "+m.nick+" и убрать его записи из клуба? Личный дневник сохранится. Участник сможет вернуться по коду."))return;
          wait(true);
          try{show(await request({manage:"remove",id:m.id}));removed(m.nick)}
          catch{fail("Исключение не подтверждено. Проверь состав и права капитана.")}
          finally{wait(false)}
        }}>Исключить</button>}
      </div>)}
    </div>}
  </details>;
}