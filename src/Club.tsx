import { useState,useEffect } from "react";
import { Trophy, ChevronRight } from "lucide-react";
import { Modal,useApp } from "./ui";
import { day,showDate,shift,read } from "./model";
import { activities } from "./library";
import { Quick } from "./Quick";
import { ranking,monday,snapshot,type Member } from "./score";

type Login={nick:string;code:string;token:string};
const key="prime.club.v1";
function login():Login|null{
  try{return JSON.parse(localStorage.getItem(key)||"null")}catch{return null}
}
export function unlink(){try{localStorage.removeItem(key);window.dispatchEvent(new Event("clubreset"))}catch{return}}

async function call<T>(action:string,body:unknown,token=""):Promise<T>{
  const r=await fetch("/club/"+action,{method:"POST",cache:"no-store",redirect:"error",
    headers:{"Content-Type":"application/json",Authorization:token},
    body:JSON.stringify(body),signal:AbortSignal.timeout(10000)});
  if(r.status===401)throw Error("Срок доступа истёк. Войдите по коду заново.");
  if(r.status===409)throw Error("Имя занято или в клубе уже 16 человек.");
  if(!r.ok||!r.headers.get("content-type")?.includes("application/json"))
    throw Error(action==="join" && body && "code" in Object(body)
      ?"Проверьте код и адрес клуба.":"Сервер клуба недоступен. Откройте PRIME по общему адресу клуба.");
  return r.json();
}

export function Club({showToday}:{showToday:boolean}){
  const {s}=useApp();
  const [user,setUser]=useState(login),[members,setMembers]=useState<Member[]>([]),
    [visible,show]=useState(false),[busy,wait]=useState(false),[error,fail]=useState(""),
    [nick,name]=useState(""),[code,invite]=useState(""),[status,info]=useState("");
  const today=day(),start=monday(today);
  useEffect(()=>{
    function refresh(){setUser(login());setMembers([])}
    window.addEventListener("storage",refresh);
    window.addEventListener("clubreset",refresh);
    return ()=>{ window.removeEventListener("storage",refresh); window.removeEventListener("clubreset",refresh) };
  },[]);
  useEffect(()=>{
    if(!user)return;
    let stopped=false,running=false,sent="";
    const token=user.token;
    async function sync(){
      if(stopped||running||document.hidden||login()?.token!==token)return;
      running=true;
      try{
        const version=Date.now();
        const current=await read();
        if(stopped||!current||current.revision!==s.revision)return;
        const rows=snapshot(current);
        const data=JSON.stringify(rows);
        const result=await call<Member[]>("sync",data===sent?null:{rows,version},token);
        if(stopped)return;
        sent=data;
        setMembers(result);
        info("Обновлено в "+new Date().toLocaleTimeString("ru"));
      }catch(e){
        if(!stopped)info(e instanceof Error&&e.message.startsWith("Срок")?e.message:"Нет связи · повторим автоматически");
      }finally{running=false}
    }
    void sync();
    const timer=setInterval(sync,visible?5000:20000);
    window.addEventListener("online",sync);
    document.addEventListener("visibilitychange",sync);
    return ()=>{
      stopped=true;clearInterval(timer);
      window.removeEventListener("online",sync);
      document.removeEventListener("visibilitychange",sync);
    };
  },[user,s.revision,today,visible]);
  const board=ranking(members,today);
  const mine=board.find(m=>m.nick===user?.nick);
  const place=(points:number)=>board.findIndex(m=>m.points===points)+1;
  const feed=board.flatMap(m=>m.rows.map(r=>({...r,nick:m.nick}))).sort((a,b)=>b.at-a.at);
  function reset(){
    unlink();setUser(null);setMembers([]);invite("");info("");fail("");
  }
  async function act(job:()=>Promise<void>){
    wait(true);fail("");
    try{await job()}catch(e){fail(e instanceof Error&&/[а-я]/i.test(e.message)?e.message:"Нет связи с сервером клуба. Попробуйте ещё раз.")}finally{wait(false)}
  }
  return <>
    <Quick shared={!!user} showToday={showToday} confirmed={mine?.rows} status={status}/>
    <button className="clubLink" onClick={()=>show(true)} aria-label="Клуб">
      <Trophy/> Клуб <span>{mine?"№ "+place(mine.points)+" · "+mine.points+" очк.":"Соревнование недели"}</span><ChevronRight/>
    </button>
    {visible&&<Modal close={()=>show(false)}>
      <h2>Клуб</h2>
      <p>{showDate(start)} — {showDate(shift(start,6))} · За день с подходами или отдельными упражнениями +1. За полностью выполненный и сохранённый план ещё +10 один раз в день, максимум трижды за неделю. При равенстве делим место.</p>
      {!user?<form className="stack" onSubmit={e=>{
        e.preventDefault();
        void act(async()=>{
          const next=await call<Login>("join",{nick:nick.trim(),...(code.trim()?{code:code.trim().toLowerCase()}:{})});
          localStorage.setItem(key,JSON.stringify(next));setUser(next);
        });
      }}>
        <label>Имя в клубе<input required maxLength={22} value={nick} onChange={e=>name(e.target.value)}/></label>
        <label>Код приглашения<input placeholder="Оставь пустым для нового клуба" value={code} onChange={e=>invite(e.target.value)}/></label>
        <p>Откройте один адрес PRIME с сервером клуба. Каждый входит под своим именем. Участники с кодом увидят имя, упражнения, время, подходы и повторы с понедельника. Вес, замеры и питание останутся на телефоне.</p>
        <button disabled={busy||!nick.trim()||!!code.trim()&&!/^[a-f0-9]{24}$/i.test(code.trim())} className="primary">{code.trim()?"Вступить и делиться":"Создать клуб и делиться"}</button>
      </form>:<>
        <small aria-live="polite">{status||"Синхронизация…"}</small>
        <details><summary>Пригласить товарища</summary>
          <p>Передай адрес этой страницы и код только своим</p>
          <code>{user.code}</code>
          <button onClick={()=>act(()=>navigator.clipboard.writeText(user.code))}>Скопировать код</button>
        </details>
        {board.map(m=><div className="line" key={m.nick}>
          <b>#{place(m.points)}</b>
          <div className="grow">{m.nick}{user.nick===m.nick?" · ты":""}
          <small>{m.rows.some(r=>r.date===today&&r.complete)?"План выполнен":m.rows.some(r=>r.date===today)?"Есть подходы":"Сегодня без отметок"}</small><small>За неделю · дней {m.days} · подходов {m.sets}</small></div>
          <b>{m.points} / 37</b>
        </div>)}
        <h3>Лента недели</h3>
        {!feed.length&&<p>Здесь появятся первые отмеченные подходы.</p>}
        {feed.map((r,i)=><div className="notice" key={i}>
          <b>{r.nick} · {r.date===today?"Сегодня":showDate(r.date)} · {new Date(r.at).toLocaleTimeString("ru",{hour:"2-digit",minute:"2-digit"})}</b>
          <small>{r.quick?"Вне плана":r.complete?"План выполнен":"Часть тренировки"}</small>
          {r.blocks.map((b,j)=><div key={j}>{b.name} · {r.quick&&b.reps.length>1 ? b.reps.length+" × "+b.reps[0]+" = "+b.reps.reduce((a,n)=>a+n,0) : b.reps.join(" + ")} {activities.find(a=>a.name===b.name)?.unit}</div>)}
        </div>)}
        <button disabled={busy} onClick={()=>act(async()=>{
          if(!confirm("Удалить свои результаты из клуба и выйти?"))return;
          try{await call("leave",null,user.token)}catch(e){if(!(e instanceof Error&&e.message.startsWith("Срок")))throw e}
          reset();
        })}>Выйти из клуба</button>
      </>}
      {error&&<p role="alert">{error}</p>}
    </Modal>}
  </>;
}
