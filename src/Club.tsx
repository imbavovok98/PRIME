import {CareerPanel} from "./CareerPanel";
import {career,recordAlerts} from "./competition";
import {Championship} from "./Championship";
import {monthlyTotals} from "./score";
import {Season,Missions,Thread,Chase} from "./Season";
import {Steps} from "./Steps";
import {mergeWins,type Win} from "./score";
import {Management} from "./Management";
import {Arena} from "./Arena";
import {League} from "./League";
import {activityStats,races,type Extras} from "./score";
import {Board,personal} from "./Results";
import { useState,useEffect,useRef,useCallback } from "react";
import { Trophy, ChevronRight } from "lucide-react";
import { useApp } from "./ui";
import { day,showDate,shift,read,formatSets } from "./model";
import { unitOf } from "./library";
import { Quick } from "./Quick";
import { ranking,monday,snapshot,type Member } from "./score";

type Login={nick:string;code:string;token:string;prefs?:Extras;alerts?:boolean};
const key="prime.club.v1",archive="prime.victories.v1";
function getWins(code?:string):Win[]{
  try{
    const stored=JSON.parse(localStorage.getItem(archive)||"null");
    return stored&&stored.code===code&&Array.isArray(stored.rows)?stored.rows:[];
  }catch{return []}
}
function login():Login|null{
  try{return JSON.parse(localStorage.getItem(key)||"null")}catch{return null}
}
export function unlink(){try{localStorage.removeItem(archive);localStorage.removeItem(key);window.dispatchEvent(new Event("clubreset"))}catch{return}}

async function call<T>(action:string,body:unknown,token=""):Promise<T>{
  const r=await fetch((import.meta.env.BASE_URL==="/prime/"?"/api/prime-club/":"/club/")+action,{method:"POST",cache:"no-store",redirect:"error",
    headers:{"Content-Type":"application/json",Authorization:token},
    body:JSON.stringify(body),signal:AbortSignal.timeout(10000)});
  if(r.status===401)throw Error("Срок доступа истёк. Войдите по коду заново.");
  if(r.status===409)throw Error("Имя занято или в клубе уже 16 человек.");
  if(!r.ok||!r.headers.get("content-type")?.includes("application/json"))
    throw Error(action==="join" && body && "code" in Object(body)
      ?"Проверьте код и адрес клуба.":"Сервер клуба недоступен. Откройте PRIME по общему адресу клуба.");
  return r.json();
}

export function Club({showToday,visible,show}:{showToday:boolean;visible:boolean;show:(v:boolean)=>void}){
  const {s}=useApp();
  const [user,setUser]=useState(login),[members,setMembers]=useState<Member[]>([]),
    [person,filter]=useState(""),[busy,wait]=useState(false),[error,fail]=useState(""),
    [nick,name]=useState(""),[code,invite]=useState(""),[status,info]=useState("");
  const [history,remember]=useState<Win[]>(()=>getWins(login()?.code));
  const [alertsLog,append]=useState<string[]>([]);
  const previous=useRef<{token:string;members:Member[]}|null>(null);
  const [notice,announce]=useState("");
  function update(prefs:Extras,alerts=user?.alerts){
    if(!user||login()?.token!==user.token)return;
    const next={...user,prefs,alerts};
    try{localStorage.setItem(key,JSON.stringify(next));setUser(next);if(!alerts)announce("");info("Отправляем изменения…")}
    catch{fail("Настройки клуба не сохранены")}
  }
  const today=day(),start=monday(today);
  const adminToken=user?.token;
  const manage=useCallback<Parameters<typeof Management>[0]["request"]>(
    cmd=>call("sync",cmd,adminToken),[adminToken]);
  const checkDevice=useCallback(async(device:string)=>
    (await call<{ready:boolean}>("sync",{device},adminToken)).ready,[adminToken]);
  const [expired,expire]=useState(false);
  useEffect(()=>{expire(false)},[adminToken]);
  useEffect(()=>{
    function refresh(e:Event){
      if(e instanceof StorageEvent&&e.key!==key&&e.key!==null)return;
      const next=login();setUser(next);setMembers([]);remember(getWins(next?.code));append([]);announce("");
    }
    window.addEventListener("storage",refresh);
    window.addEventListener("clubreset",refresh);
    return ()=>{ window.removeEventListener("storage",refresh); window.removeEventListener("clubreset",refresh) };
  },[]);
  useEffect(()=>{
    if(!user)return;
    let stopped=false,running=false,sent="";
    const {token,prefs={},nick:me,alerts}=user;
    const challenge=prefs.challenge?.week===start?prefs.challenge:undefined;
    async function sync(){
      if(stopped||running||document.hidden||login()?.token!==token)return;
      running=true;
      try{
        const version=Date.now();
        const current=await read();
        if(stopped||!current||current.revision!==s.revision)return;
        const rows=snapshot(current);
        const historyRows=prefs.shareCareer||prefs.entered||prefs.totals?personal(current):[];
        const achievements=prefs.shareCareer?career(historyRows,today):undefined;
        const extras:Extras={
          career:achievements?{...achievements,records:achievements.records.slice(0,300)}:undefined,
          challenge,accepted:prefs.accepted,vote:prefs.vote,
          comments:prefs.comments?.filter(c=>c.date>=start&&c.date<=today),
          stepProof:prefs.stepProof,steps:prefs.stepProof?undefined:prefs.steps?.filter(x=>x.date>=start&&x.date<=today),
          reactions:prefs.reactions?.filter(r=>r.at>=Date.parse(start+"T00:00:00")-86400000),
          seasons:prefs.entered?monthlyTotals(historyRows,prefs.entered,today):undefined,
          totals:prefs.totals?activityStats(historyRows,today).totals:undefined
        };
        const payload={rows,...(extras.career||challenge||extras.accepted||extras.seasons||extras.totals||extras.vote||extras.comments?.length||extras.stepProof||extras.steps?.length||extras.reactions?.length?{extras}:{})};
        const data=JSON.stringify(payload);
        const result=await call<Member[]>("sync",data===sent?null:{...payload,version},token);
        if(stopped)return;
        expire(false);
        sent=data;
        const wins=mergeWins(getWins(user!.code),result,today);
        remember(wins);
        try{
          const data=JSON.stringify({code:user!.code,rows:wins});
          if(localStorage.getItem(archive)!==data)localStorage.setItem(archive,data);
        }catch{fail("Архив побед не сохранён на устройстве")}
        const last=previous.current;
        if(alerts&&last?.token===token){
          const updates=recordAlerts(ranking(last.members,today),ranking(result,today),me,today);
          const before=races(last.members,today);
          for(const [metric,results] of races(result,today)){
            const self=results.get(me),prior=before.get(metric);
            if(!self||!prior||prior.get(me)!==self)continue;
            for(const [nick,value] of results){
              if(value>self&&(prior.get(nick)??0)<=self)updates.push(nick+" обошёл тебя · "+metric+" · "+value+" против "+self);
            }
          }
          for(const m of result){
            if(m.nick===me)continue;
            const old=last.members.find(a=>a.nick===m.nick);
            if(m.extras?.reactions?.some(r=>r.to===me&&!old?.extras?.reactions?.some(o=>o.to===me&&o.at===r.at&&o.emoji===r.emoji)))
              updates.push(m.nick+" реагирует на твою отметку");
            if(m.extras?.comments?.some(c=>c.to===me&&!old?.extras?.comments?.some(o=>o.id===c.id)))
              updates.push(m.nick+" оставил комментарий");
            const c=m.extras?.challenge;
            if(c?.to===me&&c.week===start&&c.id!==old?.extras?.challenge?.id)updates.push(m.nick+" вызывает на дуэль");
            if(challenge&&challenge.to===m.nick&&m.extras?.accepted===challenge.id&&old?.extras?.accepted!==challenge.id)
              updates.push(m.nick+" принимает вызов");
            const at=old?.rows[0]?.at??0;
            const row=m.rows[0];
            if(row&&row.at>at)updates.push(m.nick+" · "+row.blocks.map(b=>b.name+" "+b.reps.join("+")+" "+unitOf(b)).join(", "));
          }
          if(updates.length){
            announce(updates[0]+(updates.length>1?" · ещё "+(updates.length-1):""));
            const time=new Date().toLocaleTimeString("ru",{hour:"2-digit",minute:"2-digit"});
            append(items=>[...updates.map(t=>time+" · "+t),...items].slice(0,20));
          }
        }
        previous.current={token,members:result};
        setMembers(result);
        info("Обновлено в "+new Date().toLocaleTimeString("ru"));
      }catch(e){
        if(!stopped&&e instanceof Error&&e.message.startsWith("Срок")){
          expire(true);setMembers([]);announce("");remember([]);append([]);info("Доступ к клубу завершён. Дневник сохранён.");
        }else if(!stopped)info("Нет связи · повторим автоматически");
      }finally{running=false}
    }
    void sync();
    const timer=setInterval(sync,visible?4000:20000);
    window.addEventListener("online",sync);
    document.addEventListener("visibilitychange",sync);
    return ()=>{
      stopped=true;clearInterval(timer);
      window.removeEventListener("online",sync);
      document.removeEventListener("visibilitychange",sync);
    };
  },[user,s.revision,today,start,visible]);
  const board=ranking(members,today);
  const mine=board.find(m=>m.nick===user?.nick);
  const place=(points:number)=>board.findIndex(m=>m.points===points)+1;
  const feed=board.flatMap(m=>m.rows.map(r=>({...r,nick:m.nick}))).sort((a,b)=>b.at-a.at);
  function reset(){
    announce("");previous.current=null;filter("");unlink();setUser(null);setMembers([]);invite("");info("");fail("");
  }
  async function act(job:()=>Promise<void>){
    wait(true);fail("");
    try{await job()}catch(e){fail(e instanceof Error&&/[а-я]/i.test(e.message)?e.message:"Нет связи с сервером клуба. Попробуйте ещё раз.")}finally{wait(false)}
  }
  const banner=user?.alerts&&notice?<button className="clubLink" aria-live="polite" onClick={()=>announce("")}>{notice} · Скрыть</button>:null;
  return <>
    {visible&&user&&!expired&&<div className="teamNav wrap">
      {[["race","Гонка"],["career","Звания"],["records","Рекорды"],["steps","Шаги"],["championship","Сезон"],["missions","Задания"],["season","Сравнение"],["hall","Зал славы"],["duels","Дуэли"],["roster","Состав"],["feed","Лента"],["management","Управление"]].map(([id,label])=>
        <button key={id} onClick={()=>{
          const el=document.getElementById(id);
          if(el instanceof HTMLDetailsElement)el.open=true;
          el?.scrollIntoView({block:"start",behavior:matchMedia("(prefers-reduced-motion: reduce)").matches?"auto":"smooth"});
        }}>{label}</button>)}
    </div>}
    {!visible&&banner}
    <Quick shared={!!user} showToday={showToday&&!visible} confirmed={mine?.rows} status={status}
      arena={visible&&user&&!expired?answer=><Arena board={board} me={user.nick} answer={answer}/>:!visible&&showToday&&user&&!expired?answer=><Chase board={board} me={user.nick} answer={answer}/>:undefined}/>
    {!visible&&<button className="clubLink" onClick={()=>{show(true);window.scrollTo(0,0)}} aria-label="Клуб">
      <Trophy/> Клуб <span>{mine?"№ "+place(mine.points)+" · "+mine.points+" очк.":"Соревнование недели"}</span><ChevronRight/>
    </button>}
    {visible&&<div className="teamPage stack">
      <section className="stack">
      <div className="row"><h2>Клуб</h2><small>PRIME 3.4</small></div>
      <details><summary>Как начисляются очки</summary><p>{showDate(start)} — {showDate(shift(start,6))} · За день с подходами или отдельными упражнениями +1. За полностью выполненный и сохранённый план ещё +10 один раз в день, максимум трижды за неделю. При равенстве делим место.</p></details>
      {expired?<><p>{status}</p><button onClick={reset}>Вернуться ко входу</button></>:!user?<form className="stack" onSubmit={e=>{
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
        <Management key={user.token} request={manage} vote={user.prefs?.vote}
          revision={JSON.stringify(members.map(m=>[m.nick,m.extras?.vote]))}
          choose={vote=>update({...user.prefs,vote})}
          removed={nick=>{setMembers(ms=>ms.filter(m=>m.nick!==nick));filter("");info("Участник исключён")}}/>
        {banner}
        {user.alerts&&<details><summary>Уведомления сеанса · {alertsLog.length}</summary>
          {alertsLog.length?alertsLog.map((x,i)=><p key={i}>{x}</p>):<p>Здесь появятся обгоны, новые рекорды соперников, вызовы и реакции.</p>}
        </details>}
        <label className="inline"><input type="checkbox" checked={!!user.alerts} onChange={e=>update(user.prefs??{},e.target.checked)}/>Уведомления в открытом PRIME</label>
        </>}
      </section>
      {user&&!expired&&<>
        <CareerPanel board={board} me={user.nick} prefs={user.prefs??{}} change={update}/>
        <div className="teamGrid">
          <Steps key={user.token} verify={checkDevice} board={board} me={user.nick} prefs={user.prefs??{}} change={update}/>
          <Missions mine={mine}/>
        </div>
        <Championship board={board} me={user.nick} prefs={user.prefs??{}} change={update}/>
        <Season board={board} me={user.nick} history={history}/>
        <div className="teamGrid"><section className="stack">
        <League board={board} me={user.nick} prefs={user.prefs??{}} change={update}/>
        <Board board={board} me={user.nick}/>
      </section><section className="stack">
        <h3 id="feed">Лента недели</h3>
        <select aria-label="Участник в ленте" value={person} onChange={e=>filter(e.target.value)}>
          <option value="">Все участники</option>
          {board.map(m=><option key={m.nick}>{m.nick}</option>)}
        </select>
        {!feed.some(r=>!person||r.nick===person)&&<p>Пока нет отметок.</p>}
        {feed.filter(r=>!person||r.nick===person).map(r=><div className="notice" key={JSON.stringify([r.nick,r.date,r.anchor??r.at])}>
          <b>{r.nick} · {r.date===today?"Сегодня":showDate(r.date)} · {new Date(r.at).toLocaleTimeString("ru",{hour:"2-digit",minute:"2-digit"})}</b>
          <small>{r.quick?"Вне плана":r.complete?"План выполнен":"Часть тренировки"}</small>
          {r.blocks.map((b,j)=><div key={j}>{b.name} · {r.quick?formatSets(b.reps):b.reps.join(" + ")} {unitOf(b)}</div>)}
          <div className="wrap reactions">
            {(["🔥","💪","👏"] as const).map(emoji=>{
              const same=(x:{to:string;at:number})=>x.to===r.nick&&x.at===r.at;
              const fans=board.filter(m=>m.nick!==r.nick&&m.extras?.reactions?.some(x=>same(x)&&x.emoji===emoji));
              const own=user.prefs?.reactions??[],chosen=own.some(x=>same(x)&&x.emoji===emoji);
              if(user.nick===r.nick&&!fans.length)return null;
              return <button key={emoji} title={fans.map(m=>m.nick).join(", ")} aria-label={"Реакция "+emoji+" · "+r.nick}
                aria-pressed={chosen} disabled={user.nick===r.nick} onClick={()=>{
                  const next=own.filter(x=>!same(x));
                  if(!chosen)next.push({to:r.nick,at:r.at,emoji});
                  update({...user.prefs,reactions:next.slice(-100)});
                }}>{emoji} {fans.length||""}</button>;
            })}
          </div>
          <Thread board={board} me={user.nick} to={r.nick} at={r.anchor??r.at} date={r.date} prefs={user.prefs??{}} change={update}/>
        </div>)}
        <button disabled={busy} onClick={()=>act(async()=>{
          if(!confirm("Удалить свои результаты из клуба и выйти?"))return;
          try{await call("leave",null,user.token)}catch(e){if(!(e instanceof Error&&e.message.startsWith("Срок")))throw e}
          reset();
        })}>Выйти из клуба</button>
      </section></div></>}
      {error&&<p role="alert">{error}</p>}
    </div>}
  </>;
}
